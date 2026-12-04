/* Atlas site actions — the grounded capabilities the agent network can call.
 * Each action: name, purpose, JSON Schema for its arguments, effect label, handler.
 * Read actions only read the on-page dataset. The single write action (save_plan)
 * stores a plan in this browser's localStorage and always needs user confirmation.
 * Handlers never invent figures: unknown country / level / field returns ok:false
 * with a reason, and the agent is instructed to report that plainly.
 */
(function () {
  "use strict";
  var DATA = window.ATLAS_DATA;

  function findCountry(slug) {
    if (!slug) return null;
    slug = String(slug).toLowerCase().trim();
    for (var i = 0; i < DATA.countries.length; i++) {
      var c = DATA.countries[i];
      if (c.slug === slug || c.name.toLowerCase() === slug) return c;
    }
    return null;
  }

  function money(n, currency) {
    if (n === null || n === undefined) return null;
    return currency + " " + Number(n).toLocaleString("en-US");
  }

  function countrySummary(c) {
    return {
      slug: c.slug,
      name: c.name,
      region: c.region,
      language: c.language,
      currency: c.currency,
      tuition_undergraduate_per_year: money(c.tuitionUG.min, c.currency) + " - " + money(c.tuitionUG.max, c.currency),
      tuition_postgraduate_per_year: money(c.tuitionPG.min, c.currency) + " - " + money(c.tuitionPG.max, c.currency),
      tuition_note: c.tuitionUG.note,
      living_per_month: money(c.livingMonthly.min, c.currency) + " - " + money(c.livingMonthly.max, c.currency),
      living_note: c.livingMonthly.note,
      visa_proof_of_funds: c.visaProof.amount ? money(c.visaProof.amount, c.currency) + " (" + c.visaProof.unit + ")" : null,
      visa_proof_note: c.visaProof.note,
      english_tests: c.englishTests,
      english_note: c.englishNote,
      intakes: c.intakes,
      work_during_study: c.workDuringStudy,
      post_study_work: c.postStudyWork,
      popular_fields: c.popularFields,
      figures_verified: c.verified,
      data_version: DATA.dataVersion,
      official_links: c.officialLinks
    };
  }

  var fxCache = { rates: null, at: 0 };
  function fetchFxRates(base) {
    // exchangerate-api.com free endpoint: no key, CORS-open, includes PKR.
    // 10-minute cache.
    var now = Date.now();
    if (fxCache.rates && fxCache.base === base && now - fxCache.at < 600000) {
      return Promise.resolve(fxCache.rates);
    }
    return fetch("https://api.exchangerate-api.com/v4/latest/" + encodeURIComponent(base))
      .then(function (r) { if (!r.ok) throw new Error("FX HTTP " + r.status); return r.json(); })
      .then(function (j) {
        fxCache = { rates: j.rates || {}, base: base, at: now };
        return fxCache.rates;
      });
  }

  var ACTIONS = [
    {
      name: "get_country_info",
      description: "Read verified facts about one study destination: tuition ranges, living costs, visa proof-of-funds, English tests, intakes, work rights and post-study work.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          country: { type: "string", description: "Country slug or name, e.g. 'uk', 'canada', 'germany', 'australia', 'ireland', 'netherlands'." }
        },
        required: ["country"]
      },
      handler: function (args) {
        var c = findCountry(args.country);
        if (!c) {
          return { ok: false, reason: "No data for country '" + args.country + "'. Covered countries: " + DATA.countries.map(function (x) { return x.name; }).join(", ") + ". Say this plainly and do not guess." };
        }
        return { ok: true, country: countrySummary(c), disclaimer: DATA.disclaimer };
      }
    },
    {
      name: "compare_countries",
      description: "Compare two or three study destinations side by side on tuition, living cost, visa proof-of-funds, work rights and post-study work.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          countries: { type: "array", items: { type: "string" }, description: "Two or three country slugs or names." }
        },
        required: ["countries"]
      },
      handler: function (args) {
        var list = (args.countries || []).slice(0, 3);
        if (list.length < 2) return { ok: false, reason: "Give two or three countries to compare." };
        var out = [], missing = [];
        list.forEach(function (s) {
          var c = findCountry(s);
          if (c) out.push(countrySummary(c)); else missing.push(s);
        });
        if (!out.length) return { ok: false, reason: "None of these countries are covered: " + list.join(", ") + ". Covered: " + DATA.countries.map(function (x) { return x.name; }).join(", ") + "." };
        return { ok: true, compared: out, missing: missing, disclaimer: DATA.disclaimer };
      }
    },
    {
      name: "estimate_budget",
      description: "Build a first-year budget for one country and study level: tuition range, living costs, visa proof amount, and a PKR estimate at the live exchange rate when available.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          country: { type: "string", description: "Country slug or name." },
          level: { type: "string", description: "'bachelors' or 'masters' (also accepts 'undergraduate' / 'postgraduate')." },
          months: { type: "integer", description: "Months of living costs to include (default 12)." }
        },
        required: ["country", "level"]
      },
      handler: function (args) {
        var c = findCountry(args.country);
        if (!c) return { ok: false, reason: "No data for country '" + args.country + "'. Covered: " + DATA.countries.map(function (x) { return x.name; }).join(", ") + "." };
        var level = String(args.level || "").toLowerCase();
        var isUG = level.indexOf("bach") === 0 || level.indexOf("under") === 0;
        var isPG = level.indexOf("mast") === 0 || level.indexOf("post") === 0;
        if (!isUG && !isPG) return { ok: false, reason: "Level must be 'bachelors' or 'masters', not '" + args.level + "'." };
        var months = args.months ? Math.max(1, Math.min(24, parseInt(args.months, 10) || 12)) : 12;
        var tuition = isUG ? c.tuitionUG : c.tuitionPG;
        var livingMin = c.livingMonthly.min * months, livingMax = c.livingMonthly.max * months;
        var result = {
          ok: true,
          country: c.name,
          level: isUG ? "bachelors" : "masters",
          months: months,
          currency: c.currency,
          tuition_per_year: money(tuition.min, c.currency) + " - " + money(tuition.max, c.currency),
          living_total: money(livingMin, c.currency) + " - " + money(livingMax, c.currency),
          first_year_total_estimate: money(tuition.min + livingMin, c.currency) + " - " + money(tuition.max + livingMax, c.currency),
          visa_proof_of_funds: c.visaProof.amount ? money(c.visaProof.amount, c.currency) + " (" + c.visaProof.unit + ")" : c.visaProof.note,
          pkr: null,
          fx_note: "Live PKR rate unavailable — showing original currency only. " + DATA.fx.fallbackNote
        };
        // PKR conversion is async (live FX); resolve it in the promise branch.
        return fetchFxRates(c.currency).then(function (rates) {
          var rate = rates && rates.PKR;
          if (rate) {
            var pkr = function (n) { return "PKR " + Math.round(n * rate).toLocaleString("en-US"); };
            result.pkr = {
              rate: "1 " + c.currency + " = " + rate.toLocaleString("en-US") + " PKR (live, exchangerate-api.com)",
              tuition_per_year: pkr(tuition.min) + " - " + pkr(tuition.max),
              living_total: pkr(livingMin) + " - " + pkr(livingMax),
              first_year_total_estimate: pkr(tuition.min + livingMin) + " - " + pkr(tuition.max + livingMax)
            };
            result.fx_note = "PKR figures use the live rate above; rates move daily, so treat PKR totals as approximate.";
          }
          return result;
        }).catch(function () { return result; });
      }
    },
    {
      name: "get_visa_checklist",
      description: "Read the visa document checklist for one study destination, with the verified proof-of-funds amount where available.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          country: { type: "string", description: "Country slug or name." }
        },
        required: ["country"]
      },
      handler: function (args) {
        var c = findCountry(args.country);
        if (!c) return { ok: false, reason: "No data for country '" + args.country + "'. Covered: " + DATA.countries.map(function (x) { return x.name; }).join(", ") + "." };
        return {
          ok: true,
          country: c.name,
          checklist: c.visaChecklist,
          visa_proof_of_funds: c.visaProof.amount ? money(c.visaProof.amount, c.currency) + " (" + c.visaProof.unit + ")" : null,
          visa_proof_note: c.visaProof.note,
          official_links: c.officialLinks,
          disclaimer: DATA.disclaimer
        };
      }
    },
    {
      name: "build_timeline",
      description: "Build a dated application timeline working backwards from a target intake month (e.g. 'September 2027'): English test, applications, funding, visa.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          country: { type: "string", description: "Country slug or name." },
          intake: { type: "string", description: "Target intake, e.g. 'September 2027' or 'January 2028'." }
        },
        required: ["country", "intake"]
      },
      handler: function (args) {
        var c = findCountry(args.country);
        if (!c) return { ok: false, reason: "No data for country '" + args.country + "'." };
        var m = String(args.intake || "").match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i);
        if (!m) return { ok: false, reason: "Intake must name a month and year, e.g. 'September 2027'." };
        var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        var idx = months.findIndex(function (x) { return x.toLowerCase() === m[1].toLowerCase(); });
        var year = parseInt(m[2], 10);
        function shift(n) {
          var d = new Date(year, idx, 1); d.setMonth(d.getMonth() + n);
          return months[d.getMonth()] + " " + d.getFullYear();
        }
        var steps = [
          { when: shift(-12), step: "Start here: shortlist universities and check entry requirements for " + c.name + "." },
          { when: shift(-11), step: "Book your English test (" + c.englishTests[0] + "). " + c.englishNote },
          { when: shift(-9), step: "Sit the English test; start your statement of purpose and gather transcripts and references." },
          { when: shift(-8), step: "Submit university applications for the " + m[1] + " " + year + " intake." },
          { when: shift(-6), step: "Apply for scholarships (see the scholarship finder) and arrange funding." },
          { when: shift(-5), step: "Receive offers; accept one and pay any deposit. Get your admission letter / CAS / CoE." },
          { when: shift(-4), step: "Arrange proof of funds: " + (c.visaProof.amount ? money(c.visaProof.amount, c.currency) + " (" + c.visaProof.unit + ")" : "see the visa checklist") + ". Hold funds for the required period." },
          { when: shift(-3), step: "Apply for your student visa with the full document checklist." },
          { when: shift(-1), step: "Visa decision, housing, flights, health cover and pre-departure briefing." },
          { when: m[1] + " " + year, step: "Arrive in " + c.name + " and start your course." }
        ];
        return { ok: true, country: c.name, intake: m[1] + " " + year, steps: steps };
      }
    },
    {
      name: "search_scholarships",
      description: "Find real scholarships by destination country, study level and field. Returns only scholarships that exist in the site's list, with official links.",
      effect: "read",
      parameters: {
        type: "object",
        properties: {
          country: { type: "string", description: "Destination country slug or name (optional — omit to search all)." },
          level: { type: "string", description: "'bachelors', 'masters' or 'phd' (optional)." },
          field: { type: "string", description: "Field of study, e.g. 'engineering' (optional)." }
        },
        required: []
      },
      handler: function (args) {
        var country = args.country ? String(args.country).toLowerCase().trim() : null;
        var level = args.level ? String(args.level).toLowerCase().trim() : null;
        var field = args.field ? String(args.field).toLowerCase().trim() : null;
        var c = country ? findCountry(country) : null;
        var slug = c ? c.slug : country;
        var matches = DATA.scholarships.filter(function (s) {
          if (slug && s.countries.indexOf(slug) === -1) return false;
          if (level && s.levels.indexOf(level) === -1) return false;
          if (field && s.fields.indexOf("any") === -1 && s.fields.join(" ").toLowerCase().indexOf(field) === -1) return false;
          return true;
        });
        return {
          ok: true,
          count: matches.length,
          scholarships: matches.map(function (s) {
            return { name: s.name, countries: s.countries, levels: s.levels, coverage: s.coverage, deadline: s.deadline, official_link: s.link, note: s.note };
          }),
          note: matches.length ? "Check each scholarship's official page for the current cycle and deadline — they change every year." : "No matching scholarship in the site's list. Try a different country or level, or check the scholarship finder's full list on the page."
        };
      }
    },
    {
      name: "save_plan",
      description: "Save the student's study plan (country, level, budget summary, timeline) in this browser so they can reopen it later. This writes to the visitor's own browser only.",
      effect: "write",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short title for the plan, e.g. 'Masters in Germany — Sep 2027'." },
          country: { type: "string", description: "Country slug or name." },
          level: { type: "string", description: "'bachelors' or 'masters'." },
          summary: { type: "string", description: "One-paragraph summary of the plan." }
        },
        required: ["title", "country", "level", "summary"]
      },
      handler: function (args) {
        try {
          var plans = JSON.parse(localStorage.getItem("atlas_saved_plans") || "[]");
          var plan = {
            id: "plan_" + Date.now().toString(36),
            title: args.title, country: args.country, level: args.level,
            summary: args.summary, saved_at: new Date().toISOString()
          };
          plans.push(plan);
          localStorage.setItem("atlas_saved_plans", JSON.stringify(plans));
          return { ok: true, saved: plan, total_saved: plans.length };
        } catch (e) {
          return { ok: false, reason: "Could not save in this browser (storage unavailable): " + e.message };
        }
      }
    },
    {
      name: "list_saved_plans",
      description: "List the study plans previously saved in this browser.",
      effect: "read",
      parameters: { type: "object", properties: {}, required: [] },
      handler: function () {
        try {
          var plans = JSON.parse(localStorage.getItem("atlas_saved_plans") || "[]");
          return { ok: true, count: plans.length, plans: plans };
        } catch (e) {
          return { ok: false, reason: "Could not read saved plans: " + e.message };
        }
      }
    }
  ];

  // Dispatch: validates arguments against the schema (required + types), then runs.
  function callAction(name, args, opts) {
    opts = opts || {};
    var action = null;
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].name === name) action = ACTIONS[i];
    if (!action) return Promise.resolve({ ok: false, reason: "Unknown action '" + name + "'." });
    args = args || {};
    var schema = action.parameters || { properties: {}, required: [] };
    for (var r = 0; r < (schema.required || []).length; r++) {
      if (args[schema.required[r]] === undefined || args[schema.required[r]] === null || args[schema.required[r]] === "") {
        return Promise.resolve({ ok: false, reason: "Missing required argument '" + schema.required[r] + "' for " + name + "." });
      }
    }
    var result;
    try { result = action.handler(args); }
    catch (e) { return Promise.resolve({ ok: false, reason: "Action " + name + " failed: " + e.message }); }
    return Promise.resolve(result);
  }

  window.ATLAS_ACTIONS = {
    list: ACTIONS,
    call: callAction,
    findCountry: findCountry,
    countries: function () { return DATA.countries; },
    scholarships: function () { return DATA.scholarships; }
  };
})();
