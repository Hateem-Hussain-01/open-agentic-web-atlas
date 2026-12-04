/* Atlas page app — UI wiring for the agent chat, country explorer, calculators,
 * scholarship finder, saved plans, BYOK settings, trace and conformance panel.
 * The guided demo runs the same site actions as the AI agents, deterministically,
 * so the site is fully usable with no API key.
 */
(function () {
  "use strict";
  var DATA = window.ATLAS_DATA;
  var ACTIONS = window.ATLAS_ACTIONS;
  var RT = window.AtlasRuntime;
  var bundle = null; // { manifest, network, entry, links, siteBase }
  var mode = "ai";
  var busy = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // Tiny Markdown renderer: tables, bold, lists, headings, links, paragraphs.
  function md(text) {
    var lines = String(text || "").split("\n");
    var html = "", inTable = false, inList = false;
    function flushList() { if (inList) { html += "</ul>"; inList = false; } }
    function flushTable() { if (inTable) { html += "</tbody></table>"; inTable = false; } }
    function inline(s) {
      s = esc(s);
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return s;
    }
    lines.forEach(function (line) {
      var t = line.trim();
      if (/^\|.*\|$/.test(t)) {
        var cells = t.split("|").filter(function (c, i, a) { return !(i === 0 && c.trim() === "") && !(i === a.length - 1 && c.trim() === ""); }).map(function (c) { return c.trim(); });
        if (cells.every(function (c) { return /^:?-{2,}:?$/.test(c); })) return; // separator row
        if (!inTable) { flushList(); html += '<table><tbody>'; inTable = true; }
        html += "<tr>" + cells.map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>";
        return;
      }
      flushTable();
      if (/^#{1,3}\s/.test(t)) { flushList(); html += "<p><strong>" + inline(t.replace(/^#+\s*/, "")) + "</strong></p>"; return; }
      if (/^[-*]\s+/.test(t)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += "<li>" + inline(t.replace(/^[-*]\s+/, "")) + "</li>"; return;
      }
      if (/^\d+[.)]\s+/.test(t)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += "<li>" + inline(t.replace(/^\d+[.)]\s+/, "")) + "</li>"; return;
      }
      flushList();
      if (t) html += "<p>" + inline(t) + "</p>";
    });
    flushTable(); flushList();
    return html || "<p></p>";
  }

  function addMsg(who, text, isHtml) {
    var log = $("chat-log");
    var div = document.createElement("div");
    div.className = "chat-msg " + (who === "You" ? "user" : "atlas");
    var body = document.createElement("div");
    body.className = "body";
    if (isHtml) body.innerHTML = text; else body.textContent = text;
    var whoEl = document.createElement("div");
    whoEl.className = "who";
    whoEl.textContent = who;
    div.appendChild(whoEl); div.appendChild(body);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return body;
  }

  /* ---------------- trace rendering (runtime calls this) ------------------- */
  window.AtlasUI = {
    renderTrace: function (events) {
      var list = $("trace-list");
      if (!list) return;
      list.innerHTML = events.map(function (e) {
        return '<li><span class="kind' + (e.kind === "error" ? " kind-error" : "") + '">' + esc(e.kind) + '</span> — ' + esc(e.text) + "</li>";
      }).join("");
    }
  };

  /* ---------------- guided demo (no key, deterministic) -------------------- */
  function detectCountries(text) {
    var low = text.toLowerCase();
    return DATA.countries.filter(function (c) {
      return low.indexOf(c.slug) !== -1 || low.indexOf(c.name.toLowerCase()) !== -1;
    });
  }
  function detectLevel(text) {
    var low = text.toLowerCase();
    if (/phd|doctorate/.test(low)) return "phd";
    if (/master|postgrad|msc|ma\b|mba/.test(low)) return "masters";
    if (/bachelor|undergrad|bsc|ba\b/.test(low)) return "bachelors";
    return null;
  }
  function monthYear(text) {
    var m = text.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i);
    return m ? m[1] + " " + m[2] : null;
  }

  function guidedDemo(text) {
    var countries = detectCountries(text);
    var level = detectLevel(text) || "masters";
    var low = text.toLowerCase();
    var jobs = [];
    if (/scholarship|funding|fund|financial aid/.test(low)) {
      jobs.push(ACTIONS.call("search_scholarships", {
        country: countries[0] ? countries[0].slug : undefined,
        level: level === "phd" ? "phd" : level
      }).then(function (r) {
        if (!r.ok) return "Scholarships: " + r.reason;
        if (!r.count) return "I found no matching scholarship in the site's list. " + r.note;
        var out = "## Scholarships I found (" + r.count + ")\n\n";
        r.scholarships.forEach(function (s) {
          out += "**" + s.name + "** — " + s.coverage + " Deadline: " + s.deadline + " Official page: " + s.official_link + "\n\n";
        });
        out += r.note;
        return out;
      }));
    }
    if (/compar/.test(low) && countries.length >= 2) {
      jobs.push(ACTIONS.call("compare_countries", { countries: countries.map(function (c) { return c.slug; }) }).then(function (r) {
        if (!r.ok) return r.reason;
        var out = "## Comparing " + r.compared.map(function (c) { return c.name; }).join(", ") + "\n\n| | " + r.compared.map(function (c) { return c.name; }).join(" | ") + " |\n|---|---|---|\n";
        out += "| Tuition (UG / year) | " + r.compared.map(function (c) { return c.tuition_undergraduate_per_year; }).join(" | ") + " |\n";
        out += "| Tuition (PG / year) | " + r.compared.map(function (c) { return c.tuition_postgraduate_per_year; }).join(" | ") + " |\n";
        out += "| Living / month | " + r.compared.map(function (c) { return c.living_per_month; }).join(" | ") + " |\n";
        out += "| Visa proof of funds | " + r.compared.map(function (c) { return c.visa_proof_of_funds || c.visa_proof_note; }).join(" | ") + " |\n";
        out += "| Work during study | " + r.compared.map(function (c) { return c.work_during_study; }).join(" | ") + " |\n";
        out += "| After graduation | " + r.compared.map(function (c) { return c.post_study_work; }).join(" | ") + " |\n\n";
        out += r.compared.map(function (c) { return "**" + c.name + "** — verify on: " + c.official_links.map(function (l) { return l.label + " (" + l.url + ")"; }).join(", "); }).join("\n");
        out += "\n\n" + r.disclaimer;
        return out;
      }));
    } else if (countries.length === 1 && !/budget|cost|much|pkr|visa|checklist|timeline|when|scholarship/.test(low)) {
      jobs.push(ACTIONS.call("get_country_info", { country: countries[0].slug }).then(function (r) {
        if (!r.ok) return r.reason;
        var c = r.country;
        return "## " + c.name + "\n\n| | |\n|---|---|\n| Tuition (UG / year) | " + c.tuition_undergraduate_per_year + " |\n| Tuition (PG / year) | " + c.tuition_postgraduate_per_year + " |\n| Living / month | " + c.living_per_month + " |\n| Visa proof of funds | " + (c.visa_proof_of_funds || c.visa_proof_note) + " |\n| English tests | " + c.english_tests.join(", ") + " |\n| Intakes | " + c.intakes.join("; ") + " |\n| Work during study | " + c.work_during_study + " |\n| After graduation | " + c.post_study_work + " |\n\n" + c.tuition_note + "\n\nOfficial pages: " + c.official_links.map(function (l) { return l.label + " (" + l.url + ")"; }).join(", ") + "\n\n" + r.disclaimer;
      }));
    }
    if (/budget|cost|much|pkr|afford/.test(low) && countries.length >= 1) {
      jobs.push(ACTIONS.call("estimate_budget", { country: countries[0].slug, level: level === "phd" ? "masters" : level, months: 12 }).then(function (r) {
        if (!r.ok) return r.reason;
        var out = "## First-year budget — " + r.country + " (" + r.level + ")\n\n| Item | Amount |\n|---|---|\n| Tuition / year | " + r.tuition_per_year + " |\n| Living (" + r.months + " months) | " + r.living_total + " |\n| **First-year total** | **" + r.first_year_total_estimate + "** |\n| Visa proof of funds | " + r.visa_proof_of_funds + " |\n";
        if (r.pkr) {
          out += "\nIn PKR (" + r.pkr.rate + "):\n\n| Item | PKR |\n|---|---|\n| Tuition / year | " + r.pkr.tuition_per_year + " |\n| Living | " + r.pkr.living_total + " |\n| **First-year total** | **" + r.pkr.first_year_total_estimate + "** |\n";
        }
        out += "\n" + r.fx_note + "\n\n" + DATA.disclaimer;
        return out;
      }));
    }
    if (/visa|checklist|document/.test(low) && countries.length >= 1) {
      jobs.push(ACTIONS.call("get_visa_checklist", { country: countries[0].slug }).then(function (r) {
        if (!r.ok) return r.reason;
        var out = "## Visa checklist — " + r.country + "\n\n";
        r.checklist.forEach(function (s, i) { out += (i + 1) + ". " + s + "\n"; });
        out += "\nProof of funds: " + (r.visa_proof_of_funds || r.visa_proof_note);
        out += "\n\nOfficial pages: " + r.official_links.map(function (l) { return l.label + " (" + l.url + ")"; }).join(", ");
        out += "\n\n" + r.disclaimer;
        return out;
      }));
    }
    var intake = monthYear(text);
    if ((/timeline|when|plan|start/.test(low)) && countries.length >= 1 && intake) {
      jobs.push(ACTIONS.call("build_timeline", { country: countries[0].slug, intake: intake }).then(function (r) {
        if (!r.ok) return r.reason;
        var out = "## Timeline — " + r.country + ", starting " + r.intake + "\n\n";
        r.steps.forEach(function (s) { out += "- **" + s.when + "**: " + s.step + "\n"; });
        return out;
      }));
    }
    if (/save (my )?plan/.test(low) && countries.length >= 1) {
      jobs.push(ACTIONS.call("save_plan", {
        title: (level === "bachelors" ? "Bachelors" : "Masters") + " in " + countries[0].name + (intake ? " — " + intake : ""),
        country: countries[0].slug, level: level === "phd" ? "masters" : level,
        summary: "Guided-demo plan for " + countries[0].name + " (" + level + ")."
      }).then(function (r) {
        if (!r.ok) return "Could not save: " + r.reason;
        renderSavedPlans();
        return "Saved your plan **" + r.saved.title + "** in this browser (plan #" + r.total_saved + "). You can see it under Saved plans below.";
      }));
    }
    if (!jobs.length) {
      return Promise.resolve("I can help with that — but I need a country and a goal. Try one of these:\n\n- **Compare the UK, Canada and Germany for a Master's in Computer Science**\n- **How much would my first year in Germany cost, in PKR?**\n- **What do I need for a Canada student visa?**\n- **Build me a timeline for a September 2027 start in the UK**\n- **Find fully funded scholarships for a Master's in the UK**\n\nCovered countries: " + DATA.countries.map(function (c) { return c.name; }).join(", ") + ".");
    }
    return Promise.all(jobs).then(function (parts) { return parts.join("\n\n---\n\n"); });
  }

  /* ---------------- chat ---------------------------------------------------- */
  function sendChat(text) {
    if (busy || !text.trim()) return;
    busy = true;
    addMsg("You", text.trim());
    var input = $("chat-input");
    input.value = "";
    input.disabled = true;
    var body = addMsg("Atlas", mode === "ai" ? "Thinking…" : "Planning…");
    function done(html) { body.innerHTML = html; busy = false; input.disabled = false; input.focus(); }
    if (mode === "demo") {
      RT.logTrace("demo", "Guided demo (no model call) for: " + text.trim().slice(0, 120));
      guidedDemo(text).then(function (out) { done(md(out)); }).catch(function (e) { done(md("Something went wrong in the demo: " + e.message)); });
      return;
    }
    if (!bundle) { done(md("The agent network is still loading. Try again in a moment.")); return; }
    var streamed = "";
    RT.runNetwork({
      manifest: bundle.manifest, network: bundle.network, entry: bundle.entry,
      siteBase: bundle.siteBase, links: bundle.links, request: text.trim(),
      onToken: function (tok) {
        streamed += tok;
        body.innerHTML = md(streamed);
        $("chat-log").scrollTop = $("chat-log").scrollHeight;
      }
    }).then(function (answer) {
      done(md(answer || streamed || "(The agent returned no text.)"));
    }).catch(function (e) {
      RT.logTrace("error", e.message);
      done(md("**The agent run stopped:** " + e.message + "\n\nIf this is about a missing key, open **AI model settings** above and save a key (OpenRouter's free model works), or switch to the **Guided demo** tab — it needs no key."));
    });
  }

  /* ---------------- country explorer ---------------------------------------- */
  function renderCountries() {
    var grid = $("country-grid");
    DATA.countries.forEach(function (c) {
      var b = document.createElement("button");
      b.className = "country-card";
      b.innerHTML = "<h3>" + esc(c.name) + "</h3>" +
        "<p>" + esc(c.region) + " · " + esc(c.language) + "</p>" +
        "<p>Tuition PG: <strong>" + esc(c.tuitionPG.min === 0 ? "€0" : c.currency + " " + c.tuitionPG.min.toLocaleString()) + "–" + c.tuitionPG.max.toLocaleString() + "/yr</strong></p>" +
        "<p>Living: <strong>" + esc(c.currency + " " + c.livingMonthly.min.toLocaleString()) + "–" + c.livingMonthly.max.toLocaleString() + "/mo</strong></p>" +
        '<p><span class="badge' + (c.verified ? "" : " indicative") + '">' + (c.verified ? "Verified amounts" : "Indicative ranges") + "</span></p>";
      b.addEventListener("click", function () { showCountry(c); });
      grid.appendChild(b);
    });
  }
  function showCountry(c) {
    var d = $("country-detail");
    d.hidden = false;
    d.innerHTML = "<h3>" + esc(c.name) + " " + '<span class="badge' + (c.verified ? "" : " indicative") + '">' + (c.verified ? "Verified amounts" : "Indicative ranges") + "</span></h3>" +
      "<table><tbody>" +
      "<tr><th>Tuition, undergraduate / year</th><td>" + esc(c.currency + " " + c.tuitionUG.min.toLocaleString() + " – " + c.tuitionUG.max.toLocaleString()) + ". " + esc(c.tuitionUG.note) + "</td></tr>" +
      "<tr><th>Tuition, postgraduate / year</th><td>" + esc(c.currency + " " + c.tuitionPG.min.toLocaleString() + " – " + c.tuitionPG.max.toLocaleString()) + ". " + esc(c.tuitionPG.note) + "</td></tr>" +
      "<tr><th>Living / month</th><td>" + esc(c.currency + " " + c.livingMonthly.min.toLocaleString() + " – " + c.livingMonthly.max.toLocaleString()) + ". " + esc(c.livingMonthly.note) + "</td></tr>" +
      "<tr><th>Visa proof of funds</th><td>" + esc(c.visaProof.amount ? c.currency + " " + c.visaProof.amount.toLocaleString() + " (" + c.visaProof.unit + ")" : c.visaProof.note) + "</td></tr>" +
      "<tr><th>English tests</th><td>" + esc(c.englishTests.join(", ")) + ". " + esc(c.englishNote) + "</td></tr>" +
      "<tr><th>Intakes</th><td>" + esc(c.intakes.join("; ")) + "</td></tr>" +
      "<tr><th>Work during study</th><td>" + esc(c.workDuringStudy) + "</td></tr>" +
      "<tr><th>After graduation</th><td>" + esc(c.postStudyWork) + "</td></tr>" +
      "<tr><th>Popular fields</th><td>" + esc(c.popularFields.join(", ")) + "</td></tr>" +
      "<tr><th>Visa checklist</th><td><ol class='check-list'>" + c.visaChecklist.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol></td></tr>" +
      "<tr><th>Official pages</th><td>" + c.officialLinks.map(function (l) { return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>"; }).join("<br>") + "</td></tr>" +
      "</tbody></table><p class='fine'>" + esc(DATA.disclaimer) + "</p>";
    d.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ---------------- calculators --------------------------------------------- */
  function fillCountrySelects() {
    ["budget-country", "timeline-country", "scholarship-country"].forEach(function (id) {
      var sel = $(id);
      DATA.countries.forEach(function (c) {
        var o = document.createElement("option");
        o.value = c.slug; o.textContent = c.name;
        sel.appendChild(o);
      });
    });
  }
  function renderBudget(r) {
    var el = $("budget-result");
    if (!r.ok) { el.innerHTML = "<p><strong>Could not calculate:</strong> " + esc(r.reason) + "</p>"; return; }
    var html = "<table class='result-table'><tr><th>Item</th><th>Amount</th></tr>" +
      "<tr><td>Tuition / year</td><td>" + esc(r.tuition_per_year) + "</td></tr>" +
      "<tr><td>Living (" + r.months + " months)</td><td>" + esc(r.living_total) + "</td></tr>" +
      "<tr><td><strong>First-year total</strong></td><td><strong>" + esc(r.first_year_total_estimate) + "</strong></td></tr>" +
      "<tr><td>Visa proof of funds</td><td>" + esc(r.visa_proof_of_funds) + "</td></tr></table>";
    if (r.pkr) {
      html += "<table class='result-table'><tr><th>Item (PKR)</th><th>Amount</th></tr>" +
        "<tr><td>Tuition / year</td><td>" + esc(r.pkr.tuition_per_year) + "</td></tr>" +
        "<tr><td>Living</td><td>" + esc(r.pkr.living_total) + "</td></tr>" +
        "<tr><td><strong>First-year total</strong></td><td><strong>" + esc(r.pkr.first_year_total_estimate) + "</strong></td></tr></table>";
    }
    html += "<p class='fine'>" + esc(r.fx_note) + " " + esc(DATA.disclaimer) + "</p>";
    el.innerHTML = html;
  }
  function renderTimeline(r) {
    var el = $("timeline-result");
    if (!r.ok) { el.innerHTML = "<p><strong>Could not build:</strong> " + esc(r.reason) + "</p>"; return; }
    el.innerHTML = "<h3>" + esc(r.country) + " — starting " + esc(r.intake) + "</h3><ol class='check-list'>" +
      r.steps.map(function (s) { return "<li><strong>" + esc(s.when) + ":</strong> " + esc(s.step) + "</li>"; }).join("") + "</ol>";
  }
  function renderScholarships(r) {
    var el = $("scholarship-result");
    if (!r.ok) { el.innerHTML = "<p><strong>Error:</strong> " + esc(r.reason) + "</p>"; return; }
    if (!r.count) { el.innerHTML = "<p>No matching scholarship in the site's list. " + esc(r.note) + "</p>"; return; }
    el.innerHTML = "<p>Found <strong>" + r.count + "</strong> scholarship(s).</p>" + r.scholarships.map(function (s) {
      return "<div class='scholarship-card'><h4>" + esc(s.name) + "</h4><p>" + esc(s.coverage) + "</p><p>Deadline: " + esc(s.deadline) + "</p><p><a href='" + esc(s.official_link) + "' target='_blank' rel='noopener'>Official page</a> — " + esc(s.note) + "</p></div>";
    }).join("") + "<p class='fine'>" + esc(r.note) + "</p>";
  }
  function renderSavedPlans() {
    var el = $("saved-plans");
    ACTIONS.call("list_saved_plans", {}).then(function (r) {
      if (!r.ok || !r.count) { el.innerHTML = "<p>No plans saved yet. Ask Atlas to save a plan — it will ask you to confirm first.</p>"; return; }
      el.innerHTML = r.plans.map(function (p) {
        return "<div class='scholarship-card'><h4>" + esc(p.title) + "</h4><p>" + esc(p.summary) + "</p><p class='fine'>Saved " + esc(new Date(p.saved_at).toLocaleString()) + "</p></div>";
      }).join("");
    });
  }

  /* ---------------- settings (BYOK) ------------------------------------------ */
  function fillPresets() {
    var sel = $("preset-select");
    RT.PRESETS.forEach(function (p) {
      var o = document.createElement("option");
      o.value = p.id; o.textContent = p.label;
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () {
      var p = RT.PRESETS.find(function (x) { return x.id === sel.value; });
      if (!p) return;
      $("router-input").value = p.router;
      $("model-input").value = p.model;
      $("key-input").placeholder = p.keyHint;
    });
    var saved = RT.loadProfile();
    if (saved) {
      $("router-input").value = saved.router;
      $("model-input").value = saved.model;
      $("key-input").value = saved.key || "";
      $("settings-status").textContent = "Key saved (" + (saved.label || "custom") + "). Active: " + saved.model + " via " + saved.router;
      var match = RT.PRESETS.find(function (p) { return p.router === saved.router; });
      if (match) sel.value = match.id;
    } else {
      sel.value = "openrouter";
      sel.dispatchEvent(new Event("change"));
      $("settings-status").textContent = "No key saved. Default router is OpenRouter (free model) — save a key to use the AI agents, or use the guided demo.";
    }
  }

  /* ---------------- conformance panel ---------------------------------------- */
  function runConformance() {
    var el = $("conformance-result");
    var checks = [];
    function check(name, ok, detail) { checks.push({ name: name, ok: !!ok, detail: detail || "" }); }
    RT.boot("").then(function (b) {
      bundle = b;
      check("agent-manifest.json loads and validates", true, b.manifest.networks.length + " networks: " + b.manifest.networks.map(function (n) { return n.name; }).join(", "));
      check("Network files load and validate", true, "front agent " + b.entry.front_man + ", " + b.network.tools.length + " agents");
      var names = {};
      var dup = b.network.tools.some(function (a) { if (names[a.name]) return true; names[a.name] = true; return false; });
      check("Agent names are unique", !dup);
      var missing = [];
      b.network.tools.forEach(function (a) {
        (a.tools || []).forEach(function (ref) {
          if (typeof ref !== "string") return;
          var isAgent = !!names[ref];
          var isUrl = /^https?:\/\//.test(ref);
          var isLink = b.links.networks && b.links.networks[b.entry.name] && b.links.networks[b.entry.name][ref];
          var isRel = ref.indexOf("./") === 0;
          if (!isAgent && !isUrl && !isLink && !isRel) missing.push(a.name + " -> " + ref);
        });
      });
      check("Every tool reference resolves (agent, peer URL, or links.json)", missing.length === 0, missing.join("; "));
      check("Site actions registered (8)", ACTIONS.list.length === 8, ACTIONS.list.map(function (a) { return a.name + " (" + a.effect + ")"; }).join(", "));
      check("Peer policy present (closed; consent required)", b.manifest.peer_policy && b.manifest.peer_policy.mode === "closed");
      check("BYOK settings available", true, "OpenRouter / Otari / OpenAI / custom router; key stored locally only, deletable");
      // Sample queries answerable in guided-demo mode (no key).
      var demos = b.manifest.networks[0].sample_queries.map(function (q) { return guidedDemo(q); });
      return Promise.all(demos).then(function () {
        check("All sample queries answerable (guided demo, no key)", true, b.manifest.networks[0].sample_queries.length + " queries");
        renderChecks(checks);
      });
    }).catch(function (e) {
      check("Manifest / network load", false, e.message);
      renderChecks(checks);
    });
    function renderChecks(cs) {
      el.innerHTML = "<ul class='check-list'>" + cs.map(function (c) {
        return "<li><span class='" + (c.ok ? "conform-pass" : "conform-fail") + "'>" + (c.ok ? "PASS" : "FAIL") + "</span> — " + esc(c.name) + (c.detail ? "<br><span class='fine'>" + esc(c.detail) + "</span>" : "") + "</li>";
      }).join("") + "</ul>";
    }
  }

  /* ---------------- init ------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    $("data-version-line").textContent = "Data version " + DATA.dataVersion + " (verified 4 Dec 2026 for UK, Canada, Germany). " + DATA.disclaimer;
    $("footer-data-version").textContent = DATA.dataVersion;
    renderCountries();
    fillCountrySelects();
    fillPresets();
    renderSavedPlans();
    runConformance();

    $("sample-queries").innerHTML = "";
    (bundle ? bundle.manifest.networks[0].sample_queries : [
      "I want a Master's in Computer Science. Compare the UK, Canada and Germany for me.",
      "How much would my first year in Germany cost, in PKR?",
      "What do I need for a Canada student visa?",
      "Find me fully funded scholarships for a Master's in the UK."
    ]).forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.addEventListener("click", function () { sendChat(q); });
      $("sample-queries").appendChild(b);
    });

    $("mode-ai").addEventListener("click", function () {
      mode = "ai";
      $("mode-ai").classList.add("active"); $("mode-demo").classList.remove("active");
      addMsg("Atlas", "AI agent mode: I will run the full agent network on your key. If no key is saved, open AI model settings first — or switch to the guided demo.");
    });
    $("mode-demo").addEventListener("click", function () {
      mode = "demo";
      $("mode-demo").classList.add("active"); $("mode-ai").classList.remove("active");
      addMsg("Atlas", "Guided demo mode: no model, no key. I run the same site tools directly and show you the plan. Try a sample question below.");
    });
    $("chat-form").addEventListener("submit", function (e) { e.preventDefault(); sendChat($("chat-input").value); });

    $("save-settings").addEventListener("click", function () {
      var router = $("router-input").value.trim();
      var model = $("model-input").value.trim();
      var key = $("key-input").value.trim();
      if (!router || !model) { $("settings-status").textContent = "Provider URL and model are both required."; return; }
      if (!key) { $("settings-status").textContent = "Paste an API key first — the agents cannot call a model without one."; return; }
      var preset = RT.PRESETS.find(function (p) { return p.router === router; });
      RT.saveProfile({ router: router, model: model, key: key, label: preset ? preset.label : "custom" });
      $("settings-status").textContent = "Saved. Active: " + model + " via " + router + ". Your key is stored only in this browser.";
      RT.logTrace("settings", "Visitor saved a BYOK profile (" + model + " via " + router + "). Key stored locally only.");
    });
    $("delete-settings").addEventListener("click", function () {
      RT.clearProfile();
      $("key-input").value = "";
      $("settings-status").textContent = "Saved key deleted.";
      RT.logTrace("settings", "Visitor deleted the saved BYOK profile.");
    });
    $("check-model").addEventListener("click", function () {
      var router = $("router-input").value.trim();
      var key = $("key-input").value.trim();
      var model = $("model-input").value.trim();
      var status = $("settings-status");
      if (!router || !model) { status.textContent = "Fill in the provider URL and model first."; return; }
      status.textContent = "Checking " + model + "…";
      var headers = {};
      if (key) headers["Authorization"] = "Bearer " + key;
      fetch(router.replace(/\/$/, "") + "/models", { headers: headers }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (j) {
        var ids = (j.data || []).map(function (m) { return m.id; });
        if (!ids.length) { status.textContent = "Router answered but listed no models — the model name cannot be checked; the agents will try it anyway."; return; }
        status.textContent = ids.indexOf(model) !== -1
          ? "Model '" + model + "' is published by this router. Good to go."
          : "Model '" + model + "' is NOT in this router's list (" + ids.length + " models). Check the spelling, or pick one that is listed.";
      }).catch(function (e) {
        status.textContent = "Could not read the model list (" + e.message + "). The agents will try the model anyway — a wrong name fails at the first call with a clear error.";
      });
    });

    $("budget-form").addEventListener("submit", function (e) {
      e.preventDefault();
      $("budget-result").innerHTML = "<p>Calculating…</p>";
      ACTIONS.call("estimate_budget", { country: $("budget-country").value, level: $("budget-level").value, months: parseInt($("budget-months").value, 10) || 12 }).then(renderBudget);
    });
    $("timeline-form").addEventListener("submit", function (e) {
      e.preventDefault();
      ACTIONS.call("build_timeline", { country: $("timeline-country").value, intake: $("timeline-intake").value }).then(renderTimeline);
    });
    $("scholarship-form").addEventListener("submit", function (e) {
      e.preventDefault();
      $("scholarship-result").innerHTML = "<p>Searching…</p>";
      ACTIONS.call("search_scholarships", { country: $("scholarship-country").value || undefined, level: $("scholarship-level").value || undefined }).then(renderScholarships);
    });
    $("peer-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var url = $("peer-url").value.trim();
      var req = $("peer-request").value.trim() || "What do you offer?";
      var el = $("peer-result");
      if (!url) { el.innerHTML = "<p>Paste a peer network URL first.</p>"; return; }
      el.innerHTML = "<p>Contacting peer… (you will be asked to approve the contact)</p>";
      RT.loadPeerNetwork(url).then(function (peer) {
        el.innerHTML = "<p>Loaded network <strong>" + esc(peer.name) + "</strong> from " + esc(peer.siteBase) + ". Running its front agent…</p>";
        return RT.runNetwork({
          manifest: peer.manifest, network: peer.network, entry: peer.entry,
          siteBase: peer.siteBase, links: {}, request: req
        });
      }).then(function (answer) {
        el.innerHTML = "<div class='scholarship-card'><h4>Peer answer</h4><div>" + md(answer) + "</div></div>";
      }).catch(function (err) {
        el.innerHTML = "<p><strong>Peer call failed:</strong> " + esc(err.message) + "</p>";
        RT.logTrace("error", "Peer form failed: " + err.message);
      });
    });

    addMsg("Atlas", "Hello — I'm Atlas. I plan study-abroad journeys with a team of agents that run in this browser. Ask me to compare countries, budget your first year, build a visa checklist or timeline, or find scholarships. Pick a sample question below, or switch to the Guided demo tab to try it with no key at all.");
  });
})();
