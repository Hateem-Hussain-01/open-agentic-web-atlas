/* Atlas browser runtime — original implementation of the Open Agentic Web MVP (Profile 0.3).
 * Written from the published specification text, not copied from any reference runtime.
 * What it does:
 *  - loads and validates agent-manifest.json + resolved network .json files
 *  - runs the agent loop in the browser (model calls, tool calls, agent delegation)
 *  - exposes registered site actions as website_* tools, with confirmation before writes
 *  - loads peer networks by URL (manifest lookup, exact-name match) after user consent
 *  - pluggable inference: default router + visitor Bring-Your-Own-Key (BYOK)
 *  - bounded execution: max steps, deadline, delegation depth, fail-closed errors
 *  - observable execution: a trace log (router, origins, calls, consent, errors) that
 *    never contains the visitor's key.
 * Private context (sly_data) is deny-by-default across network boundaries.
 */
(function () {
  "use strict";

  var PROFILE_KEY = "atlas_llm_profile";
  var DEFAULTS = {
    router: "https://openrouter.ai/api/v1",
    model: "google/gemma-4-31b-it:free",
    label: "OpenRouter (free model)"
  };
  var PRESETS = [
    { id: "openrouter", label: "OpenRouter — free model", router: "https://openrouter.ai/api/v1", model: "google/gemma-4-31b-it:free", keyHint: "sk-or-… (get one free at openrouter.ai)" },
    { id: "otari", label: "Mozilla Otari", router: "https://api.otari.ai/api/v1", model: "alibaba/qwen3.8-flash", keyHint: "otk_v1_… (get credits at otari.ai)" },
    { id: "openai", label: "OpenAI", router: "https://api.openai.com/v1", model: "gpt-4.1-mini", keyHint: "sk-… (platform.openai.com)" },
    { id: "custom", label: "Custom OpenAI-compatible router", router: "", model: "", keyHint: "Your router's API key" }
  ];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------------- trace (observable execution, never contains keys) -------- */
  var trace = [];
  function logTrace(kind, text, detail) {
    trace.push({ at: new Date().toISOString(), kind: kind, text: text, detail: detail || null });
    if (window.AtlasUI && window.AtlasUI.renderTrace) window.AtlasUI.renderTrace(trace);
  }
  function getTrace() { return trace; }

  /* ---------------- BYOK profile -------------------------------------------- */
  function loadProfile() {
    try {
      var p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      if (p && p.router && p.model) return p;
    } catch (e) {}
    return null;
  }
  function saveProfile(p) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ router: p.router, model: p.model, key: p.key || "", label: p.label || "" }));
  }
  function clearProfile() { localStorage.removeItem(PROFILE_KEY); }
  function activeInference(manifest) {
    var p = loadProfile();
    if (p) return { router: p.router, model: p.model, key: p.key || "", source: "visitor key (" + (p.label || "custom") + ")" };
    var m = (manifest && manifest.llm_router) || {};
    return { router: m.base_url || DEFAULTS.router, model: DEFAULTS.model, key: "", source: "site default (no key — set one in AI model settings)" };
  }

  /* ---------------- manifest / network loading + validation ----------------- */
  function fetchJSON(url) {
    // Resolve relative URLs against the page URL (Node's fetch needs absolute URLs).
    try { url = new URL(url, window.location.href).toString(); } catch (e) { /* keep as-is */ }
    return fetch(url, { headers: { "Accept": "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status + " fetching " + url);
      return r.json();
    });
  }

  function validateManifest(m) {
    var errs = [];
    if (!m || typeof m !== "object") return ["Manifest is not a JSON object."];
    if (!Array.isArray(m.networks) || !m.networks.length) errs.push("Manifest has no networks array.");
    (m.networks || []).forEach(function (n, i) {
      if (!n.name) errs.push("networks[" + i + "] is missing name.");
      if (!n.front_man) errs.push("networks[" + i + "] is missing front_man.");
      if (!n.hocon) errs.push("networks[" + i + "] is missing hocon (network file path).");
    });
    if (m.peer_policy && m.peer_policy.mode && ["open", "closed"].indexOf(m.peer_policy.mode) === -1)
      errs.push("peer_policy.mode must be 'open' or 'closed'.");
    return errs;
  }

  function validateNetwork(net) {
    var errs = [];
    if (!net || typeof net !== "object") return ["Network is not a JSON object."];
    if (!net.metadata || !net.metadata.description) errs.push("Network metadata.description is missing.");
    if (!Array.isArray(net.tools) || !net.tools.length) errs.push("Network has no tools (agents) array.");
    var names = {};
    (net.tools || []).forEach(function (a) {
      if (!a.name) { errs.push("An agent is missing name."); return; }
      if (names[a.name]) errs.push("Duplicate agent name '" + a.name + "'.");
      names[a.name] = true;
      if (!a.function || !a.function.description) errs.push("Agent '" + a.name + "' is missing function.description.");
      if (a.function && a.function.parameters && a.function.parameters.type !== "object")
        errs.push("Agent '" + a.name + "' parameters must be a JSON Schema object.");
    });
    return errs;
  }

  function expandPlaceholders(text, replacements) {
    if (typeof text !== "string") return text;
    // Single expansion pass, as the reference profile describes.
    return text.replace(/\{([a-zA-Z0-9_]+)\}/g, function (m, key) {
      return replacements.hasOwnProperty(key) ? replacements[key] : m;
    });
  }

  function loadLinks(base) {
    return fetchJSON(base + "/links.json").catch(function () { return { version: 1, networks: {} }; });
  }

  /* Resolve a peer reference from an agent's tools list:
   *  - "https://..." absolute peer-network URL
   *  - symbolic name, resolved through links.json
   *  - "./name" relative path against the site base
   * Returns { url } or { error }.
   */
  function resolvePeerRef(ref, siteBase, links, networkName) {
    if (/^https?:\/\//i.test(ref)) return { url: ref };
    var map = (links && links.networks && links.networks[networkName]) || {};
    if (map[ref]) return { url: map[ref] };
    if (ref.indexOf("./") === 0 || ref.indexOf("/") === 0) {
      return { url: new URL(ref, siteBase + "/").toString() };
    }
    return { error: "Unresolved peer reference '" + ref + "' (not a URL, not in links.json, not a relative path)." };
  }

  /* Load a peer network by URL. The last path segment is the network name; the
   * preceding path is the site base, where agent-manifest.json lives. Exact match
   * required, otherwise fail (never pick another network). */
  function loadPeerNetwork(peerUrl) {
    var u;
    try { u = new URL(peerUrl); } catch (e) { return Promise.reject(new Error("Bad peer URL: " + peerUrl)); }
    var parts = u.pathname.split("/").filter(function (s) { return s.length > 0; });
    var networkName = parts[parts.length - 1];
    var basePath = parts.slice(0, -1).join("/");
    var siteBase = u.origin + (basePath ? "/" + basePath : "");
    logTrace("peer", "Fetching manifest from " + siteBase + " for network '" + networkName + "'");
    return fetchJSON(siteBase + "/agent-manifest.json").then(function (manifest) {
      var errs = validateManifest(manifest);
      if (errs.length) throw new Error("Peer manifest invalid: " + errs.join(" "));
      var entry = null;
      (manifest.networks || []).forEach(function (n) { if (n.name === networkName) entry = n; });
      if (!entry) throw new Error("Peer site " + siteBase + " publishes no network named '" + networkName + "' (exact match required).");
      var hoconUrl = new URL(entry.hocon, siteBase + "/").toString();
      return fetchJSON(hoconUrl).then(function (net) {
        var nerrs = validateNetwork(net);
        if (nerrs.length) throw new Error("Peer network invalid: " + nerrs.join(" "));
        return { manifest: manifest, network: net, entry: entry, siteBase: siteBase, name: networkName };
      });
    });
  }

  /* ---------------- LLM client (OpenAI-compatible chat completions) ---------- */
  function sseParse(text) {
    // Minimal SSE parser: returns { content, toolCalls, done } for one chunk buffer.
    var out = { content: "", toolCalls: [], done: false };
    var lines = text.split("\n");
    lines.forEach(function (line) {
      if (line.indexOf("data:") !== 0) return;
      var payload = line.slice(5).trim();
      if (payload === "[DONE]") { out.done = true; return; }
      try {
        var j = JSON.parse(payload);
        var choice = (j.choices || [])[0];
        if (!choice) return;
        var delta = choice.delta || {};
        if (delta.content) out.content += delta.content;
        (delta.tool_calls || []).forEach(function (tc) {
          var idx = tc.index || 0;
          out.toolCalls[idx] = out.toolCalls[idx] || { id: tc.id || "", name: "", args: "" };
          if (tc.id) out.toolCalls[idx].id = tc.id;
          if (tc.function) {
            if (tc.function.name) out.toolCalls[idx].name += tc.function.name;
            if (tc.function.arguments) out.toolCalls[idx].args += tc.function.arguments;
          }
        });
        if (choice.finish_reason) out.done = true;
      } catch (e) { /* ignore malformed SSE lines */ }
    });
    return out;
  }

  function chatCompletions(inf, messages, tools, onToken) {
    var url = inf.router.replace(/\/$/, "") + "/chat/completions";
    var body = {
      model: inf.model,
      messages: messages,
      stream: true,
      temperature: 0.3
    };
    if (tools && tools.length) body.tools = tools.map(function (t) {
      return { type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } };
    });
    var headers = { "Content-Type": "application/json" };
    if (inf.key) headers["Authorization"] = "Bearer " + inf.key;
    if (/anthropic\.com/i.test(inf.router)) headers["anthropic-dangerous-direct-browser-access"] = "true";
    return fetch(url, { method: "POST", headers: headers, body: JSON.stringify(body) }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) {
          var msg = "LLM HTTP " + r.status + " from " + inf.router;
          try { var j = JSON.parse(t); if (j.error && j.error.message) msg += ": " + j.error.message; } catch (e) { if (t) msg += ": " + t.slice(0, 200); }
          if (r.status === 401) msg += " — check your API key in AI model settings.";
          if (r.status === 404) msg += " — check the model name and router URL.";
          throw new Error(msg);
        });
      }
      if (!r.body || !window.ReadableStream) {
        return r.json().then(function (j) {
          var choice = (j.choices || [])[0] || {};
          var msg = choice.message || {};
          return { content: msg.content || "", toolCalls: (msg.tool_calls || []).map(function (tc) {
            return { id: tc.id, name: tc.function.name, args: tc.function.arguments || "{}" };
          }) };
        });
      }
      var reader = r.body.getReader();
      var decoder = new TextDecoder();
      var buffer = "", content = "", toolCalls = [], done = false;
      function pump() {
        return reader.read().then(function (res) {
          if (res.done) return { content: content, toolCalls: toolCalls.filter(Boolean) };
          buffer += decoder.decode(res.value, { stream: true });
          var parsed = sseParse(buffer);
          buffer = "";
          if (parsed.content) { content += parsed.content; if (onToken) onToken(parsed.content); }
          parsed.toolCalls.forEach(function (tc, i) {
            toolCalls[i] = toolCalls[i] || { id: tc.id, name: "", args: "" };
            if (tc.id) toolCalls[i].id = tc.id;
            toolCalls[i].name += tc.name;
            toolCalls[i].args += tc.args;
          });
          if (parsed.done) done = true;
          if (done) return { content: content, toolCalls: toolCalls.filter(Boolean) };
          return pump();
        });
      }
      return pump();
    });
  }

  /* ---------------- consent + confirmation modals --------------------------- */
  function askUser(opts) {
    // opts: { title, body, approveLabel, denyLabel, detail }
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      overlay.className = "atlas-modal-overlay";
      overlay.innerHTML =
        '<div class="atlas-modal" role="dialog" aria-modal="true">' +
        "<h3></h3><p class='atlas-modal-body'></p><pre class='atlas-modal-detail'></pre>" +
        '<div class="atlas-modal-actions"><button class="btn btn-secondary" data-act="deny"></button>' +
        '<button class="btn btn-primary" data-act="approve"></button></div></div>';
      overlay.querySelector("h3").textContent = opts.title;
      overlay.querySelector(".atlas-modal-body").textContent = opts.body;
      var detail = overlay.querySelector(".atlas-modal-detail");
      if (opts.detail) detail.textContent = opts.detail; else detail.style.display = "none";
      overlay.querySelector('[data-act="deny"]').textContent = opts.denyLabel || "Decline";
      overlay.querySelector('[data-act="approve"]').textContent = opts.approveLabel || "Approve";
      overlay.querySelector('[data-act="deny"]').addEventListener("click", function () { document.body.removeChild(overlay); resolve(false); });
      overlay.querySelector('[data-act="approve"]').addEventListener("click", function () { document.body.removeChild(overlay); resolve(true); });
      document.body.appendChild(overlay);
    });
  }

  /* ---------------- the agent loop ------------------------------------------- */
  function runNetwork(opts) {
    // opts: { manifest, network, entry, siteBase, links, request, onToken,
    //         depth, budget, slyData, peerApprovals }
    var net = opts.network;
    var frontName = opts.entry.front_man;
    var replacements = (net.commondefs && net.commondefs.replacement_strings) || {};
    var agents = {};
    net.tools.forEach(function (a) { agents[a.name] = a; });
    var maxSteps = Math.min(net.max_steps || 12, 20);
    var deadline = Date.now() + (opts.budget && opts.budget.ms ? opts.budget.ms : 120000);
    var peerApprovals = opts.peerApprovals || {};

    function agentToolsFor(agent) {
      var tools = [];
      (agent.tools || []).forEach(function (ref) {
        if (typeof ref === "string" && agents[ref]) {
          tools.push({
            kind: "agent", name: "call_" + ref,
            description: "Delegate to the " + ref + " agent: " + ((agents[ref].function || {}).description || ""),
            parameters: { type: "object", properties: { request: { type: "string", description: "The request in plain language." } }, required: ["request"] }
          });
        } else if (typeof ref === "string" && /^https?:\/\//i.test(ref)) {
          tools.push({ kind: "peer", name: "call_peer_" + ref.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 40), ref: ref,
            description: "Ask a partner agent network at " + ref + ". The partner cannot see this chat; keep the request short and free of personal details.",
            parameters: { type: "object", properties: { request: { type: "string", description: "The request in plain language." } }, required: ["request"] } });
        } else if (typeof ref === "string") {
          // symbolic peer name (links.json) or relative path
          var resolved = resolvePeerRef(ref, opts.siteBase, opts.links, netName());
          if (resolved.url) {
            tools.push({ kind: "peer", name: "call_peer_" + ref.replace(/[^a-zA-Z0-9]/g, "_"),
              ref: resolved.url, description: "Ask the '" + ref + "' partner agent network (" + resolved.url + "). The partner cannot see this chat; keep the request short and free of personal details.",
              parameters: { type: "object", properties: { request: { type: "string", description: "The request in plain language." } }, required: ["request"] } });
          } else {
            logTrace("error", "Skipped unresolvable tool reference '" + ref + "': " + resolved.error);
          }
        }
      });
      // Registered site actions become website_* tools for every agent.
      window.ATLAS_ACTIONS.list.forEach(function (a) {
        tools.push({ kind: "site", name: "website_" + a.name, description: a.description + " (Effect: " + a.effect + ".)",
          parameters: a.parameters });
      });
      return tools;
    }
    function netName() { return opts.entry.name; }

    function runAgent(agentName, request, depth) {
      var agent = agents[agentName];
      if (!agent) return Promise.reject(new Error("Unknown agent '" + agentName + "'."));
      var system = expandPlaceholders(agent.instructions || "", replacements);
      var messages = [
        { role: "system", content: system },
        { role: "user", content: request }
      ];
      var tools = agentToolsFor(agent);
      var steps = 0;
      logTrace("agent", "Agent '" + agentName + "' started" + (depth ? " (delegation depth " + depth + ")" : ""));

      function step() {
        if (Date.now() > deadline) return Promise.reject(new Error("Execution budget exceeded (120s). Stopped — fail closed, nothing was claimed as done."));
        if (steps >= maxSteps) return Promise.reject(new Error("Step budget exceeded (" + maxSteps + " model/tool rounds). Stopped — fail closed."));
        steps++;
        var inf = activeInference(opts.manifest);
        if (!inf.key) {
          return Promise.reject(new Error("No API key set. Open 'AI model settings' and paste a key (OpenRouter offers a free model), or use the guided demo which needs no key."));
        }
        logTrace("llm", "Model call to " + inf.router + " (model " + inf.model + ", " + inf.source + ")");
        return chatCompletions(inf, messages, tools, opts.onToken).then(function (res) {
          var assistantMsg = { role: "assistant", content: res.content || "" };
          if (res.toolCalls && res.toolCalls.length) {
            assistantMsg.tool_calls = res.toolCalls.map(function (tc) {
              return { id: tc.id, type: "function", function: { name: tc.name, arguments: tc.args } };
            });
          }
          messages.push(assistantMsg);
          if (!res.toolCalls || !res.toolCalls.length) {
            logTrace("agent", "Agent '" + agentName + "' finished.");
            return res.content || "";
          }
          // Dispatch tool calls sequentially.
          var chain = Promise.resolve();
          res.toolCalls.forEach(function (tc) {
            chain = chain.then(function () { return dispatchTool(tc, depth).then(function (resultText) {
              messages.push({ role: "tool", tool_call_id: tc.id, content: resultText });
            }); });
          });
          return chain.then(step);
        });
      }

      function dispatchTool(tc, depth) {
        var name = tc.name || "";
        var args = {};
        try { args = JSON.parse(tc.args || "{}"); } catch (e) { return Promise.resolve("Error from tool: arguments were not valid JSON."); }
        var tool = null;
        for (var i = 0; i < tools.length; i++) if (tools[i].name === name) tool = tools[i];
        if (!tool) return Promise.resolve("Error from tool: no such tool '" + name + "'.");
        if (tool.kind === "agent") {
          if (depth >= 3) return Promise.resolve("Error from tool: delegation depth limit reached (3).");
          var sub = tool.name.replace(/^call_/, "");
          logTrace("delegate", "Delegating to agent '" + sub + "' with: " + String(args.request || "").slice(0, 140));
          return runAgent(sub, args.request || "", depth + 1)
            .then(function (r) { return JSON.stringify({ status: "succeeded", result: r }); })
            .catch(function (e) { return JSON.stringify({ status: "failed", reason: e.message }); });
        }
        if (tool.kind === "site") {
          var actionName = name.replace(/^website_/, "");
          var action = null;
          window.ATLAS_ACTIONS.list.forEach(function (a) { if (a.name === actionName) action = a; });
          logTrace("tool", "Site action '" + actionName + "' (" + (action ? action.effect : "?") + ") with " + JSON.stringify(args).slice(0, 200));
          if (action && action.effect === "write") {
            return askUser({
              title: "Confirm: save to this browser?",
              body: "The agent wants to run a write action. Nothing is sent to a server — this only saves in your browser.",
              detail: actionName + "(" + JSON.stringify(args, null, 2) + ")",
              approveLabel: "Save it", denyLabel: "Don't save"
            }).then(function (ok) {
              if (!ok) { logTrace("consent", "User declined write action '" + actionName + "'."); return JSON.stringify({ status: "cancelled", reason: "The visitor declined." }); }
              return window.ATLAS_ACTIONS.call(actionName, args).then(function (r) {
                logTrace("tool", "Write action '" + actionName + "' " + (r.ok ? "succeeded" : "failed: " + (r.reason || "")));
                return JSON.stringify({ status: r.ok ? "succeeded" : "failed", result: r });
              });
            });
          }
          return window.ATLAS_ACTIONS.call(actionName, args).then(function (r) {
            if (!r.ok) logTrace("tool", "Site action '" + actionName + "' refused: " + (r.reason || ""));
            return JSON.stringify({ status: r.ok ? "succeeded" : "failed", result: r });
          });
        }
        if (tool.kind === "peer") {
          return callPeer(tool.ref, args.request || "", depth);
        }
        return Promise.resolve("Error from tool: unsupported tool kind.");
      }

      function callPeer(peerUrl, request, depth) {
        if (depth >= 3) return Promise.resolve(JSON.stringify({ status: "failed", reason: "Delegation depth limit reached." }));
        var origin;
        try { origin = new URL(peerUrl).origin; } catch (e) { return Promise.resolve(JSON.stringify({ status: "failed", reason: "Bad peer URL." })); }
        var manifest = opts.manifest;
        var allowed = (manifest.allowed_peers || []);
        var policy = (manifest.peer_policy && manifest.peer_policy.mode) || "closed";
        var sameOrigin = origin === window.location.origin;
        var needApproval = !peerApprovals[origin];
        var policyBlocks = policy === "closed" && !sameOrigin && allowed.indexOf(origin) === -1;
        var consentText = "The planner wants to ask a partner agent network at " + origin +
          " this: \"" + String(request).slice(0, 140) + "\". The partner runs in your browser on your key, sees only this request (not this chat), and never receives your API key.";
        if (policyBlocks) {
          consentText += " This origin is not in the site's allowed_peers list, so this needs your explicit approval.";
        }
        var consent = needApproval ? askUser({
          title: "Allow contact with a partner site?",
          body: consentText,
          detail: "Peer network URL: " + peerUrl + "\nYour key is sent only to your LLM router, never to this origin.",
          approveLabel: "Allow this origin", denyLabel: "Don't contact"
        }) : Promise.resolve(true);
        return consent.then(function (ok) {
          if (!ok) {
            logTrace("consent", "User declined contact with " + origin + ".");
            return JSON.stringify({ status: "cancelled", reason: "The user declined to contact " + origin + "." });
          }
          peerApprovals[origin] = true;
          logTrace("consent", "User approved contact with " + origin + ".");
          logTrace("peer", "Loading peer network " + peerUrl + " (key stays with the router; peer never receives it).");
          return loadPeerNetwork(peerUrl).then(function (peer) {
            // Private context is deny-by-default: nothing from opts.slyData is forwarded.
            logTrace("peer", "Peer network '" + peer.name + "' loaded from " + peer.siteBase + ". Private context forwarded: none.");
            return runNetwork({
              manifest: peer.manifest, network: peer.network, entry: peer.entry,
              siteBase: peer.siteBase, links: {}, request: request,
              onToken: null, depth: depth + 1, budget: { ms: Math.max(10000, deadline - Date.now()) },
              slyData: {}, peerApprovals: peerApprovals
            }).then(function (answer) {
              return JSON.stringify({ status: "succeeded", result: answer, peer: peer.siteBase });
            });
          }).catch(function (e) {
            logTrace("error", "Peer call failed: " + e.message);
            return JSON.stringify({ status: "failed", reason: e.message });
          });
        });
      }

      return step();
    }

    return runAgent(frontName, opts.request, opts.depth || 0);
  }

  /* ---------------- public API ---------------------------------------------- */
  window.AtlasRuntime = {
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    loadProfile: loadProfile,
    saveProfile: saveProfile,
    clearProfile: clearProfile,
    activeInference: activeInference,
    validateManifest: validateManifest,
    validateNetwork: validateNetwork,
    fetchJSON: fetchJSON,
    loadPeerNetwork: loadPeerNetwork,
    runNetwork: runNetwork,
    getTrace: getTrace,
    logTrace: logTrace,
    loadLinks: loadLinks,
    /* Boot: fetch this site's manifest + front network, validate, return bundle. */
    boot: function (base) {
      if (!base) {
        /* Default to the directory this page is served from, so the site works
           both at a domain root and under a project subpath (GitHub Pages). */
        base = window.location.pathname.replace(/\/[^/]*$/, "");
      }
      base = base.replace(/\/$/, "");
      return fetchJSON(base + "/agent-manifest.json").then(function (manifest) {
        var merrs = validateManifest(manifest);
        if (merrs.length) throw new Error("Manifest invalid: " + merrs.join(" "));
        var entry = manifest.networks[0];
        var hoconUrl = new URL(entry.hocon, window.location.origin + base + "/").toString();
        return fetchJSON(hoconUrl).then(function (net) {
          var nerrs = validateNetwork(net);
          if (nerrs.length) throw new Error("Network invalid: " + nerrs.join(" "));
          return loadLinks(base).then(function (links) {
            return { manifest: manifest, network: net, entry: entry, links: links, siteBase: window.location.origin + base };
          });
        });
      });
    }
  };
})();
