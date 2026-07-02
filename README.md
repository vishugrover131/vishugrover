# Creative Brief Generator

Describe your idea in a few words, add an optional detail or two, and get back a complete,
professional creative brief you can hand to a designer or agency — powered by Claude.

## How it works

- The frontend (`index.html`, `styles.css`, `script.js`) is a static page with a single
  required idea field and a few optional details (project name, deliverable type, audience,
  deadline, tone).
- Submitting the form calls `POST /api/generate-brief`, a serverless function
  (`api/generate-brief.js`) that sends your idea to Claude using a forced tool call, guaranteeing
  a consistently structured brief (title, background, objective, target audience, key message,
  tone & style, deliverables, mandatories, timeline, budget, success metrics, notes).
- The generated brief is rendered as a readable document, with a "Copy to clipboard" button
  that copies a formatted Markdown version.

## Getting an Anthropic API key

Create a key at the Anthropic Console (https://console.anthropic.com/) under **API Keys**.

## Running locally

```bash
cp .env.example .env
# edit .env and set ANTHROPIC_API_KEY=sk-ant-...
export $(cat .env | xargs)
npm run dev
```

Then open http://localhost:3000.

The local dev server (`dev-server.js`) serves the static files and routes
`POST /api/generate-brief` to the same handler used in production — no Vercel CLI required.

## Deploying to Vercel

1. Push this repo to GitHub and import it into Vercel (or run `vercel` from this directory).
2. In the Vercel project settings, add an environment variable `ANTHROPIC_API_KEY` with your key.
3. Vercel automatically detects `api/generate-brief.js` as a serverless function and serves
   `index.html`, `styles.css`, and `script.js` as static assets — no build step needed.

Once deployed, you can smoke-test the API directly:

```bash
curl -X POST https://<your-deployment>/api/generate-brief \
  -H 'content-type: application/json' \
  -d '{"idea": "Instagram launch campaign for a new vegan bakery"}'
```
