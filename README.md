# Atlas — Open Agentic Study Abroad Planner

A public **open agentic website** for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Cognizant, Devpost). A multi-agent network plans a real study-abroad journey — compare countries,
budget the first year in local currency and PKR, get a visa checklist and a dated application timeline,
and find scholarships through a partner network — all in the visitor's browser, on the visitor's own LLM key.

Built by Muhammad Hateem Hussain (solo). Open source, Apache-2.0.

## Live demo

**https://hateem-hussain-01.github.io/open-agentic-web-atlas/** — deployed from this
repository via GitHub Pages (GitHub Actions, see [DEPLOY.md](DEPLOY.md)). No build step,
no server, no database.

## What makes it an open agentic website

Per the [MVP spec (Profile 0.3)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md):

| Requirement | Where it lives |
|---|---|
| Public `.json` agent-network file | [`atlas.network.json`](atlas.network.json) (4 agents) and [`scholarships.network.json`](scholarships.network.json) (peer network) |
| Browser runtime | [`runtime/runtime.js`](runtime/runtime.js) — original implementation, written from the spec text |
| Interface for users/agents | [`index.html`](index.html) — chat, country explorer, budget/timeline/scholarship tools, saved plans |
| LLM/key config UI (BYOK) | "AI model settings" panel — OpenRouter / Otari / OpenAI / custom router; key stays in the browser, deletable |
| Agent manifest | [`agent-manifest.json`](agent-manifest.json) |
| Peer-network link map | [`links.json`](links.json) |
| A2A discovery (optional) | [`.well-known/agent-card.json`](.well-known/agent-card.json) |
| MCP facade declaration | [`agent-mcp.json`](agent-mcp.json) (honestly `available: false` — static bundle; grounded data is exposed through site actions) |

## The agent network

- **`atlas_planner`** (front) — understands the goal, delegates, assembles the plan.
- **`country_researcher`** — country facts and comparisons (`website_get_country_info`, `website_compare_countries`).
- **`budget_planner`** — first-year budgets with live PKR conversion (`website_estimate_budget`).
- **`visa_guide`** — visa checklists and dated timelines (`website_get_visa_checklist`, `website_build_timeline`).
- **`scholarship_scout`** — a second published network, `scholarship_finder`, called as a peer after the visitor approves the contact (`website_search_scholarships`).

Eight registered site actions (see [`js/site-actions.js`](js/site-actions.js)) read a versioned on-page
dataset ([`data.js`](data.js), version `2026-12`). Verified official amounts: UK maintenance
£1,570/month London / £1,203 outside; Canada IRCC living-cost minimum CAD $23,448/year (from 1 Sep 2026);
Germany blocked account €11,904/year. Everything else is labelled an indicative 2026 range with an
official-source link. Agents are instructed to say "I don't know" rather than invent a figure.

## Try it with no key

The **Guided demo** tab runs the same site actions deterministically — no model call, no key.
The full AI agent network needs a key: OpenRouter's free model `google/gemma-4-31b-it:free` is the
suggested default (create a free key at openrouter.ai). Otari and OpenAI also work.

## Run locally

```bash
python3 -m http.server 8080
# open http://127.0.0.1:8080/
```

Two-origin peer test (spec §6: load an exact named network from a second origin):

```bash
python3 -m http.server 8080   # terminal 1
python3 -m http.server 8081   # terminal 2, same folder
# On :8080, use "Call another agentic site" with http://127.0.0.1:8081/scholarship_finder
```

## Check conformance

```bash
node tests/validate.mjs .
```

The site also runs the same checks in the browser (see the "Spec conformance" section on the page).

```bash
# Site actions + runtime boot + peer loading + fail-closed checks (needs a static server)
python3 -m http.server 8931 & node tests/smoke.cjs .
# Full agent loop against a mock OpenAI-compatible LLM (delegation + tool call + grounded answer)
python3 -m http.server 8933 & node tests/e2e-mock-llm.cjs .
```

## AI use disclosure

- The site's agent network was designed and written by the entrant; the runtime is original code.
- AI assistance (Muse) was used to write code and documentation from the published spec.
- No AI-generated images, music, or copyrighted assets are used. All content is original or
  public official data with sources linked.
- The demo video features the entrant explaining the project (recorded by the entrant).

## License

Apache License 2.0 — see `LICENSE`.
