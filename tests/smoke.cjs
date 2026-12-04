// Smoke test for Atlas: site actions + runtime boot + peer loading.
// Runs in Node with minimal browser shims. No spec-repo code involved.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const DIR = process.argv[2];
const PORT = 8931;

// --- shims ---
const store = {};
const sandbox = {
  console,
  window: {},
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  },
  document: { createElement: () => { throw new Error("no DOM in smoke test"); }, body: {} },
  fetch: globalThis.fetch,
  URL,
  TextDecoder,
  ReadableStream,
};
sandbox.window = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);

function load(file) {
  vm.runInContext(fs.readFileSync(path.join(DIR, file), "utf8"), sandbox, { filename: file });
}
load("data.js");
load("js/site-actions.js");
load("runtime/runtime.js");

const A = sandbox.window.ATLAS_ACTIONS;
const RT = sandbox.window.AtlasRuntime;
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? " — " + detail : ""));
  if (!ok) failures++;
}

(async () => {
  // 1. Site actions (FX fetch will fail offline in sandbox? network is available; tolerate failure)
  const info = await A.call("get_country_info", { country: "canada" });
  check("get_country_info canada ok", info.ok && info.country.visa_proof_of_funds === "CAD 23,448 (per year, single applicant)",
    info.country && info.country.visa_proof_of_funds);
  const de = await A.call("get_country_info", { country: "germany" });
  check("get_country_info germany blocked account", de.ok && de.country.visa_proof_of_funds === "EUR 11,904 (per year)",
    de.country && de.country.visa_proof_of_funds);
  const uk = await A.call("get_country_info", { country: "uk" });
  check("get_country_info uk living", uk.ok && uk.country.living_per_month === "GBP 1,203 - GBP 1,570",
    uk.country && uk.country.living_per_month);
  const bad = await A.call("get_country_info", { country: "france" });
  check("unknown country fails closed with reason", !bad.ok && /No data/.test(bad.reason), bad.reason);
  const cmp = await A.call("compare_countries", { countries: ["uk", "germany"] });
  check("compare_countries 2 countries", cmp.ok && cmp.compared.length === 2);
  const bud = await A.call("estimate_budget", { country: "germany", level: "masters", months: 12 });
  check("estimate_budget germany masters", bud.ok && bud.first_year_total_estimate === "EUR 11,904 - EUR 17,400",
    bud.first_year_total_estimate);
  check("estimate_budget PKR present or graceful fallback", bud.pkr !== undefined || /unavailable/.test(bud.fx_note),
    bud.pkr ? bud.pkr.rate : bud.fx_note);
  const tl = await A.call("build_timeline", { country: "uk", intake: "September 2027" });
  check("build_timeline 10 steps ending Sep 2027", tl.ok && tl.steps.length === 10 && tl.steps[9].when === "September 2027",
    tl.ok ? tl.steps.length + " steps" : tl.reason);
  const badTl = await A.call("build_timeline", { country: "uk", intake: "soon" });
  check("build_timeline bad intake fails closed", !badTl.ok);
  const sch = await A.call("search_scholarships", { country: "uk", level: "masters" });
  check("search_scholarships uk masters finds Chevening", sch.ok && sch.scholarships.some((s) => s.name === "Chevening Scholarship"),
    sch.count + " found");
  const schNone = await A.call("search_scholarships", { country: "netherlands", level: "phd" });
  check("search_scholarships netherlands phd = 0, honest", schNone.ok && schNone.count === 0);
  const miss = await A.call("estimate_budget", { country: "uk" });
  check("missing required arg fails closed", !miss.ok && /Missing required/.test(miss.reason), miss.reason);

  // 2. Runtime boot + peer loading over HTTP (needs a static server on PORT)
  sandbox.window.location = { origin: "http://127.0.0.1:" + PORT, href: "http://127.0.0.1:" + PORT + "/" };
  const bundle = await RT.boot("");
  check("runtime boot loads manifest+network", bundle.manifest.networks.length === 2 && bundle.entry.front_man === "atlas_planner");
  check("runtime boot validates network (4 agents)", bundle.network.tools.length === 4);
  const peer = await RT.loadPeerNetwork("http://127.0.0.1:" + PORT + "/scholarship_finder");
  check("peer load exact-name match (scholarship_finder)", peer.name === "scholarship_finder" && peer.network.tools[0].name === "scholarship_scout");
  try {
    await RT.loadPeerNetwork("http://127.0.0.1:" + PORT + "/no_such_network");
    check("peer load unknown name fails (never picks another)", false, "should have thrown");
  } catch (e) {
    check("peer load unknown name fails (never picks another)", /no network named/.test(e.message), e.message);
  }
  // Manifest validation rejects bad input
  const errs = RT.validateManifest({ networks: [{ name: "x" }] });
  check("validateManifest rejects missing front_man/hocon", errs.length >= 2, errs.join("; "));
  const nerrs = RT.validateNetwork({ metadata: {}, tools: [{ name: "a" }, { name: "a" }] });
  check("validateNetwork rejects duplicates + missing description", nerrs.length >= 2, nerrs.join("; "));
  // BYOK profile round-trip (key never leaves localStorage shim)
  RT.saveProfile({ router: "https://openrouter.ai/api/v1", model: "google/gemma-4-31b-it:free", key: "sk-or-test", label: "OpenRouter" });
  const prof = RT.loadProfile();
  check("BYOK profile save/load", prof && prof.key === "sk-or-test");
  RT.clearProfile();
  check("BYOK profile delete", RT.loadProfile() === null);
  // No-key run fails closed with a clear setup error (no LLM call attempted)
  try {
    await RT.runNetwork({ manifest: bundle.manifest, network: bundle.network, entry: bundle.entry, siteBase: bundle.siteBase, links: bundle.links, request: "hello" });
    check("no-key run fails closed", false, "should have thrown");
  } catch (e) {
    check("no-key run fails closed", /No API key set/.test(e.message), e.message);
  }

  console.log(failures === 0 ? "\nAll smoke checks passed." : `\n${failures} smoke check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error("SMOKE ERROR", e); process.exit(2); });
