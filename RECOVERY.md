# Tournament selection recovery

## Architecture

Vite serves index.html and src/main.jsx. React Router mounts the inline home page and the capitalized ResearchPage, LineupBuilder and Leaderboard modules. The app directory, backup files, duplicate home and research pages, and local server routes are outside this entry graph. Keep fixes on the active path. Vercel rewrites cover direct visits to client routes.

The frontend reads VITE_API_URL or defaults to the Render service. Fastify in elstunk/ltg-backend at 910d2bb registers src/routes under /api. The health check does not query Postgres.

## Behavior

- Accept raw tournament arrays and tournaments wrappers. Use IDs before slugs, preserve zero, deduplicate and reject wholly invalid lists. Slug lookup requires backend support. Empty lists, failures and a 60-second timeout are distinct. Retry never substitutes demo records.
- Keep manual entry and keyboard-accessible cards. Scope page state to the selected ID. Restore drafts before saving. Keep wide result tables independently scrollable.
- On research 404 only, request the tournament by ID. Show metadata and explain missing players. No lineup can be submitted from this state.
- Accept entry arrays, leaderboard wrappers and a single data snapshot with either shape. Rows without entry IDs and ambiguous snapshots cannot establish standings. No scores or ranks are calculated here.

## Reproduce

Run npm ci and npm run build. Start npm run preview -- --host 127.0.0.1 on port 4173. With Python Playwright 1.45+ and Chromium installed, run python tests/selection.py in another terminal. Set CHROMIUM to override /usr/bin/chromium. Tests intercept API calls and check browser errors, retry, navigation, response shapes and page overflow at 320, 390 and 1280 CSS pixels.

## Release blockers

GET /api/tournaments returned HTTP 500. Render logged “Connection terminated unexpectedly” during the query. No managed Postgres instance appeared in the connected workspace. Confirm the intended database provider and service binding privately, then verify connectivity and the tournaments table including start_date. An empty resource listing does not prove data loss. Do not reseed or replace the database as a diagnostic.

The inspected server has no registered research, lineup submission or magic-link handlers. Confirm deployed routes and the leaderboard snapshot schema before enabling end-to-end acceptance. Verify a real tournament and player field, draft isolation and standings on staging. Test authentication and submission only with approved test data. Keep the PR in draft pending these checks.
