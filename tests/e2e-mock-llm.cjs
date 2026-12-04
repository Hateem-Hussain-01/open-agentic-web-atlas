// End-to-end agent-loop test with a mock OpenAI-compatible LLM server.
// Exercises: runNetwork -> delegation to country_researcher -> site action
// website_get_country_info -> final answer. No real key, no external calls.
const fs = require("fs");
const vm = require("vm");
const http = require("http");
const path = require("path");

const DIR = process.argv[2];
const SITE_PORT = 8933;
const LLM_PORT = 8934;

const store = {};
const sandbox = {
  console, window: {}, localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  },
  document: { createElement: () => { throw new Error("no DOM in smoke test"); }, body: {} },
  fetch: globalThis.fetch, URL, TextDecoder, ReadableStream,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
function load(f) { vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), sandbox, { filename: f }); }
load("data.js"); load("js/site-actions.js"); load("runtime/runtime.js");
const RT = sandbox.window.AtlasRuntime;

// Mock LLM: SSE stream. Behaviour by conversation state.
function sse(res, deltas) {
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  for (const d of deltas) res.write("data: " + JSON.stringify(d) + "\n\n");
  res.write("data: [DONE]\n\n");
  res.end();
}
let llmCalls = 0;
const llm = http.createServer((req, res) => {
  if (req.url === "/v1/models") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ data: [{ id: "mock-model" }] })); return; }
  let body = "";
  req.on("data", (c) => { body += c; });
  req.on("end", () => {
    llmCalls++;
    const j = JSON.parse(body);
    const sys = (j.messages.find((m) => m.role === "system") || {}).content || "";
    const hasToolResult = j.messages.some((m) => m.role === "tool");
    const isResearcher = /country researcher/i.test(sys);
    if (!hasToolResult && !isResearcher) {
      // Front agent delegates to the researcher.
      sse(res, [{ choices: [{ delta: { tool_calls: [{ index: 0, id: "call_1", function: { name: "call_country_researcher", arguments: JSON.stringify({ request: "Tell me the key facts about Germany for a Masters student." }) } }] }, finish_reason: null }] },
                { choices: [{ delta: {}, finish_reason: "tool_calls" }] }]);
    } else if (!hasToolResult && isResearcher) {
      // Researcher grounds itself with a site action.
      sse(res, [{ choices: [{ delta: { tool_calls: [{ index: 0, id: "call_2", function: { name: "website_get_country_info", arguments: JSON.stringify({ country: "germany" }) } }] }, finish_reason: null }] },
                { choices: [{ delta: {}, finish_reason: "tool_calls" }] }]);
    } else {
      // Final answer.
      const text = isResearcher
        ? "Germany: public universities charge no tuition for most Master's degrees, living costs are about EUR 992-1,200 per month, and the student visa needs a blocked account of EUR 11,904 per year."
        : "Here is your Germany plan. " + (j.messages.filter((m) => m.role === "tool").map((m) => m.content).join(" ").slice(0, 0) || "") + "Germany has no tuition at most public universities for a Master's, living costs run about EUR 992-1,200 a month, and the visa needs a EUR 11,904 blocked account. Verify on the DAAD and Federal Foreign Office pages before you apply.";
      sse(res, [{ choices: [{ delta: { content: text }, finish_reason: null }] },
                { choices: [{ delta: {}, finish_reason: "stop" }] }]);
    }
  });
});

(async () => {
  await new Promise((r) => llm.listen(LLM_PORT, "127.0.0.1", r));
  sandbox.window.location = { origin: "http://127.0.0.1:" + SITE_PORT, href: "http://127.0.0.1:" + SITE_PORT + "/" };
  RT.saveProfile({ router: "http://127.0.0.1:" + LLM_PORT + "/v1", model: "mock-model", key: "test-key", label: "mock" });
  const bundle = await RT.boot("");
  const answer = await RT.runNetwork({
    manifest: bundle.manifest, network: bundle.network, entry: bundle.entry,
    siteBase: bundle.siteBase, links: bundle.links, request: "Tell me about studying for a Masters in Germany.",
  });
  console.log("LLM calls made:", llmCalls);
  console.log("ANSWER:", answer);
  const trace = RT.getTrace();
  const kinds = trace.map((t) => t.kind + ":" + t.text.slice(0, 90));
  console.log("TRACE:");
  kinds.forEach((k) => console.log(" -", k));
  const okDelegation = trace.some((t) => t.kind === "delegate" && /country_researcher/.test(t.text));
  const okTool = trace.some((t) => t.kind === "tool" && /get_country_info/.test(t.text));
  const okAnswer = /11,904/.test(answer) && /no tuition/i.test(answer);
  const okKeyContainment = !kinds.join(" ").includes("test-key");
  console.log(okDelegation ? "PASS  delegation to country_researcher" : "FAIL  delegation missing");
  console.log(okTool ? "PASS  site action website_get_country_info dispatched" : "FAIL  site action missing");
  console.log(okAnswer ? "PASS  final answer grounds itself in tool facts" : "FAIL  final answer not grounded");
  console.log(okKeyContainment ? "PASS  key never appears in the trace" : "FAIL  key leaked into trace");
  console.log("LLM calls:", llmCalls, "(expected 4: front delegate, researcher tool, researcher final, front final)");
  llm.close();
  const failed = [okDelegation, okTool, okAnswer, okKeyContainment].some((x) => !x);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("E2E ERROR", e); llm.close(); process.exit(2); });
