# Deploy Atlas

Atlas is a static site: no build step, no environment variables, no server.

## Live deployment — GitHub Pages (current)

**Live URL: https://hateem-hussain-01.github.io/open-agentic-web-atlas/**

Deployed from this repository by `.github/workflows/pages.yml` (GitHub Actions,
Pages `build_type: workflow`) on every push to `main` and on manual
`workflow_dispatch`. The workflow publishes the static site files only (tests and
docs are excluded) and serves them with `Access-Control-Allow-Origin: *`, so other
agentic sites can fetch `agent-manifest.json`, `links.json` and the network files
cross-origin. `links.json` already points at the absolute peer URL
`https://hateem-hussain-01.github.io/open-agentic-web-atlas/scholarship_finder`.

## Alternative — Vercel dashboard

1. Push this folder to GitHub as the repository root (see "Publish to GitHub" below).
2. In the [Vercel dashboard](https://vercel.com/dashboard), click **Add New → Project**,
   import `Hateem-Hussain-01/open-agentic-web-atlas`.
3. Framework preset: **Other**. Build command: leave empty. Output directory: leave as `.` (root).
4. Click **Deploy**.
5. Note the URL, e.g. `https://open-agentic-web-atlas.vercel.app`.

## Option B — Vercel CLI

```bash
npm i -g vercel
vercel --prod
```

## After deploy — 3 checks (do these before submitting to Devpost)

1. **Manifest loads with CORS:** open `https://<your-url>/agent-manifest.json` in a browser —
   it must return JSON. `vercel.json` in this repo already sends
   `Access-Control-Allow-Origin: *` on the manifest, links, network files and `.well-known/`,
   so other agentic sites can fetch them cross-origin.
2. **Peer link is absolute:** edit `links.json` and replace `"./scholarship_finder"` with the absolute
   URL of the deployed peer network, e.g. `"https://open-agentic-web-atlas.vercel.app/scholarship_finder"`,
   then redeploy. (The relative form works on the same origin, but the absolute form is what
   other sites and the spec's link map expect.)
3. **Guided demo works with no key:** open the site, switch to the **Guided demo** tab, send
   "Compare the UK, Canada and Germany for a Master's in Computer Science" — a full comparison
   table must appear. Then open **AI model settings**, save an OpenRouter key, and repeat the
   same question in AI mode.

## Publish to GitHub

From the repository root (this folder):

```bash
git init
git add .
git commit -m "Atlas: open agentic study-abroad planner (Devpost Open Agentic Web Challenge)"
git branch -M main
git remote add origin https://github.com/Hateem-Hussain-01/open-agentic-web-atlas.git
git push -u origin main
```

(Or use the workspace GitHub PAT workflow — see the parent folder's STATUS.md.)

**Never commit an API key.** The repo contains no keys; keys live only in the visitor's browser.

## Notes

- The default router is OpenRouter (`https://openrouter.ai/api/v1`, free model
  `google/gemma-4-31b-it:free`). Visitors bring their own key; the site owner pays nothing.
- The PKR conversion calls the free exchangerate-api.com endpoint (`api.exchangerate-api.com/v4/latest`, no key) at
  runtime. If it is unreachable, budgets show the original currency only.
- Custom domain (optional): add it in Vercel → Domains, then update `links.json` and the
  `.well-known/agent-card.json` provider URL to match.
