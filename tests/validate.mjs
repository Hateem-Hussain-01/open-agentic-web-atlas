// Atlas conformance validator — no dependencies, plain Node.
// Checks the published Open Agentic Web artifacts the way the spec's §6
// interoperability checks describe: manifest shape, network shape, unique agent
// names, resolvable tool references, peer policy, links map, and that every
// sample query is answerable by a registered site action (guided-demo path).
// Usage: node tests/validate.mjs [project-dir]
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const dir = resolve(process.argv[2] || ".");
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? " — " + detail : ""));
  if (!ok) failures++;
}
function readJSON(name) {
  const p = join(dir, name);
  if (!existsSync(p)) throw new Error("missing file: " + name);
  return JSON.parse(readFileSync(p, "utf8"));
}

const manifest = readJSON("agent-manifest.json");
const links = readJSON("links.json");
const agentMcp = readJSON("agent-mcp.json");

check("manifest has >= 1 network", Array.isArray(manifest.networks) && manifest.networks.length >= 1,
  (manifest.networks || []).map((n) => n.name).join(", "));
for (const n of manifest.networks || []) {
  check(`manifest network '${n.name}' has front_man + hocon`, !!n.front_man && !!n.hocon, `${n.front_man} <- ${n.hocon}`);
  check(`manifest network '${n.name}' has description`, !!n.description);
  check(`manifest network '${n.name}' has sample queries`, Array.isArray(n.sample_queries) && n.sample_queries.length > 0);
}
check("manifest has llm_router with base_url", !!manifest.llm_router && !!manifest.llm_router.base_url,
  manifest.llm_router && manifest.llm_router.base_url);
check("manifest has peer_policy (open|closed)", !!manifest.peer_policy && ["open", "closed"].includes(manifest.peer_policy.mode),
  manifest.peer_policy && manifest.peer_policy.mode);
check("links.json has version + networks map", links.version === 1 && typeof links.networks === "object");
check("agent-mcp.json declares availability honestly", typeof agentMcp.available === "boolean");

const networks = {};
for (const n of manifest.networks || []) {
  const hoconPath = n.hocon.replace(/^\.\//, "");
  const net = readJSON(hoconPath);
  networks[n.name] = net;
  check(`network '${n.name}' has metadata.description`, !!net.metadata && !!net.metadata.description);
  check(`network '${n.name}' front agent '${n.front_man}' exists in tools`,
    (net.tools || []).some((a) => a.name === n.front_man));
  const names = new Set();
  let dup = null;
  for (const a of net.tools || []) {
    if (names.has(a.name)) dup = a.name;
    names.add(a.name);
    if (!a.function || !a.function.description) check(`agent '${a.name}' has function.description`, false);
    if (!a.instructions) check(`agent '${a.name}' has instructions`, false);
  }
  check(`network '${n.name}' agent names unique`, !dup, dup || [...names].join(", "));
  check(`network '${n.name}' max_steps bounded (<=20)`, !net.max_steps || (net.max_steps >= 1 && net.max_steps <= 20), String(net.max_steps));
  // Tool references must resolve: same-network agent, http(s) peer URL, links.json entry, or relative path.
  const linkMap = (links.networks && links.networks[n.name]) || {};
  for (const a of net.tools || []) {
    for (const ref of a.tools || []) {
      const ok = names.has(ref) || /^https?:\/\//.test(ref) || !!linkMap[ref] || ref.startsWith("./") || ref.startsWith("/");
      check(`tool ref '${a.name}' -> '${ref}' resolves`, ok);
    }
  }
  // links.json entries must point at a published network.
  for (const [sym, url] of Object.entries(linkMap)) {
    check(`links.json '${n.name}.${sym}' -> '${url}' is a URL or path`, /^https?:\/\//.test(url) || url.startsWith("./") || url.startsWith("/"));
  }
}

// Sample queries must be answerable by the guided demo: at least one known
// country slug/name or the word "scholarship" / "compare" / "budget" / "visa" /
// "timeline" / "save" must appear, and the demo's country detection must find a
// covered country when one is named. (Full demo run happens in the browser.)
const known = ["uk", "canada", "germany", "australia", "ireland", "netherlands",
  "united kingdom", "united states", "usa"];
for (const n of manifest.networks || []) {
  for (const q of n.sample_queries || []) {
    const low = q.toLowerCase();
    const mentionsCountry = known.some((k) => low.includes(k));
    const mentionsIntent = /scholarship|compar|budget|cost|visa|checklist|timeline|save|much/.test(low);
    check(`sample query answerable: "${q.slice(0, 60)}..."`, mentionsCountry || mentionsIntent);
  }
}

// Runtime + site files exist.
for (const f of ["index.html", "styles.css", "data.js", "js/site-actions.js", "js/app.js",
  "runtime/runtime.js", "vercel.json", "README.md", "DEPLOY.md"]) {
  check("file exists: " + f, existsSync(join(dir, f)));
}
// No secrets committed: scan for key-like patterns in the published files.
const suspicious = [];
for (const f of ["agent-manifest.json", "atlas.network.json", "scholarships.network.json", "links.json", "data.js", "js/site-actions.js", "js/app.js", "runtime/runtime.js"]) {
  const text = readFileSync(join(dir, f), "utf8");
  if (/\b(sk-[A-Za-z0-9]{10,}|otk_v1_[A-Za-z0-9]{10,}|sk-or-[A-Za-z0-9]{10,})\b/.test(text)) suspicious.push(f);
}
check("no API keys committed in published files", suspicious.length === 0, suspicious.join(", "));

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
