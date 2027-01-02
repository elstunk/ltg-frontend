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

## Follow-up with the development database

The separate backend PR elstunk/ltg-backend#1 adds field-only research.
The Neon development database contains ESPN's completed 2026 Masters, PGA
Championship, U.S. Open and The Open. The frontend displays a searchable
field without invented research stats. The lineup page blocks field-only data.
The live API and production database binding have not changed.

Build with VITE_API_URL set to the development API origin. Start Vite preview
on 127.0.0.1 port 4174 and run python tests/major_fields.py. This read-only
test expects the four imported events, verifies field counts, searches the
Masters and checks the lineup restriction at 320 and 1280 pixels. The cloud
test used the Fastify route modules with a temporary Neon HTTPS query adapter.
Standard pg connectivity was checked separately against local Postgres.

## Schedule and research follow-up

The development Fastify server now supports Neon HTTPS directly. The homepage
shows live events, then nearest upcoming events, then completed results.
An upcoming ESPN event without a field shows a pending message. Historical
scores are reported round strokes. The integration test checks the 2026
Masters first round for McIlroy. PREVIEW_URL can override each test server.

### Rules evidence

The current LineupBuilder stores a single player per visible tier and checks
that every visible tier has a selection. A through D appear in examples and
display ordering. The older backend routes/lineup.js accepts a tiebreaker
but data/mock.js assigns a placeholder total. Neither establishes the approved
tier count, tier assignment, scoring, tie resolution, lock times, treatment
of cuts or withdrawals, or league defaults. Keep field-only events read-only
until the original rule decisions are available.

## Handoff update · 2026-12-30

Use backend PR 2 on caddy/agent-handoff, which incorporates backend PR 1.
See backend RULES.md for the evidence ledger and unresolved product decisions.
The historical release blockers above describe earlier revisions.

The active router now exposes /auth/login and /auth/verify. Verification sends
a token once by POST, clears it from the URL and checks /api/me on home.
Logout calls the revocation endpoint. Legacy dormant auth pages are not routes.
Never display a participant email on a public board, even with an older API.

Fully tiered responses support draft selection, stale pick removal and clearing.
The server must explicitly enable submission. No current contest does so.
The browser requires an affirmative response and entry ID before removing a
submitted draft. Earlier A–D examples and U fallback do not define game rules.

Run npm ci --ignore-scripts --no-audit --no-fund and npm run build. Serve dist
with npm run preview. Set PREVIEW_URL for a non-default port. Run
python tests/account_drafts.py and python tests/selection.py against that
preview. Both intercept API requests. For tests/major_fields.py rebuild with
VITE_API_URL pointing at a development backend with the imported fields.
This passed against Fastify with Neon HTTP on mobile and desktop. Real email,
production connections, live contest submission and score computation remain
untested. Restore the prior frontend and backend revisions together to roll back.
Preserve local drafts and database rows.

## Owner roster update

Tiers are locked once released. Backend RULES.md is authoritative for the new
2/4/2 roster and 1/2/1 starters. The previous single-pick draft is imported
as a partial roster. Enrolled team drafts are scoped by team and tournament.
Only explicitly provisioned teams can save through backend PR 2. No odds,
tee times, alerts or scores are synthesized. Refresh after round changes.
Run tests/account_drafts.py for the mobile eight-golfer draft flow.

## Captain and scoring

The roster requires a captain before submission. The captain locks with the roster.
Backend RULES.md defines scoring. Boards marked scoring=ltg display exact points,
daily contributions and finish bonuses with captain weighting already applied.
Legacy snapshots retain golf notation. Shared fantasy ranks are provisional.

## Season decisions · 2026-12-30

The owner confirmed three segments of 7–10 tournaments, independent cumulative segment standings with one lowest tournament dropped, cumulative overall standings and midseason joins. Show each golfer’s uses and remaining availability in the lineup builder. A golfer can start in three tournaments per manager per segment. Repeated starts in one tournament or captain designation never add another use. Starter withdrawals count, bench-only withdrawals do not. Usage resets by segment, never by a score drop. See backend RULES.md for exact decisions, assumptions and annual schedule status.

## Season screens

/season lists published seasons with overall and three segment views.
Only finalized tournaments are included. The lineup builder shows saved
starts, including reservations, and disables starting a golfer used in three
other events in this segment. Bench-only selection remains possible.
Late entry requires sign-in and a scheduled, published tournament before
first tee. The current schedule is intentionally empty pending KY's choices.
Test via tests/account_drafts.py using a local Vite preview and fixtures.

Tournament ties use higher captain points including weighted finish bonuses.
Show captain_points as part of total. Retain shared ranks if both match.

### Joining from a mobile draft

Joining used to reload the builder under a new team key and lose the visible picks.
A successful join now loads the team in place so the draft persists under that key.
An existing saved roster or a locked team still takes precedence. Bench and Starting
buttons now have contrasting fills and a minimum height of 44px.

Run with both draft branches, installed dependencies, Python Playwright, Chromium and
a migrated disposable ltg_handoff on a private PostgreSQL socket under /tmp.
Set LTG_TEST_SOCKET to its directory, LTG_TEST_USER to its local role and LTG_BACKEND
to the absolute backend checkout path. Export all three. From the frontend run

    VITE_API_URL=http://127.0.0.1:3318 npm run build -- --outDir dist/mobile
    npm run preview -- --host 127.0.0.1 --port 4218 --strictPort --outDir dist/mobile

In another terminal with those variables, run python tests/mobile_tournament.py.
Set PREVIEW_URL if using a different loopback port. The 320px Chromium test
uses a fake sign-in sender, a second league member, synthetic fields and two
final results. It checks draft preservation, joining, roster and captain saves,
withdrawals, tee locks, round carryover and the fourth-event start restriction.
It also checks that opponents are hidden before first tee, the private league
shows the posted scores, Friday Cut Check links back to the league's event,
and the Segment and Season tabs differ by the dropped score. The fixture rolls
back its PostgreSQL transaction. It needs no live email or golf feed.

### Mobile lineup and standings

The tournament leaderboard uses rows that wrap round scores and bonus details under
the team total. The lineup builder keeps the roster and starter counts visible when
scrolling. The lineup, tournament standings and season standings share a forest-green
header inspired by The Lumber Yard. This is a design direction for owner review.
The roster, scoring and season rules still come from backend RULES.md.

The browser checks in tests/account_drafts.py verify the leaderboard fits at 320,
390 and 1280 pixels, including per-round and captain totals. tests/mobile_tournament.py
covers the full lineup and scoring flow with disposable fixtures. Revert the
frontend design commit to roll back this presentation without a database change.

### Original Lumber Yard concept art

The owner shared a style board and three illustrated concepts in the design chat.
Use the board's green `#00873E`, gold `#F4A900`, and olive `#68754C` alongside the
ram artwork's dark forest and cream. Gold marks captain selections and captain
points. Use cream scorecards, serif display titles, and readable sans-serif labels.
The home page shares the same header treatment.

The ram golfer and wordmark are the lead reference for future artwork. The reference
images are visible in chat. The original image files are not in the repository.
Keep the roster comparison mockup as a design reference when revisiting that
feature. The example names, totals, and labels are concept copy.

### Return to the tournament after sign-in

The lineup's sign-in link carries the event ID. The backend adds a valid numeric
ID to the email-link fragment and successful verification returns the browser to
the lineup. Sign-ins without a destination now open the league. A
stale session rejected by the team endpoint returns the lineup to the sign-in state.

The disposable mobile test now starts at the tournament list with a stale session,
picks a golfer, follows the fake sign-in link and checks that the draft survives.
It publishes two final results and checks 92.5 overall versus 67.5 after the
segment drop. Reverting either sign-in change falls back to opening the homepage.

### Golfer alerts and bench swaps

The lineup shows confirmed cuts and withdrawals for rostered golfers. When an
affected starter can be changed, the alert lists eligible same-tier bench
golfers and offers a one-tap draft swap. Submit Lineup saves the swap. The
roster and captain are preserved. A pre-start withdrawal still calls for a
roster replacement. The builder checks periodically for a new team or field
revision and prompts for a refresh before a stale lineup can be submitted.

The disposable mobile fixture checks pre-start withdrawal guidance, a confirmed
cut without a next-round tee time, a locked bench option, and a post-start
withdrawal. It saves both swaps and verifies that processing player status
preserves the captain's published score.

## Private league pages

### Statistics and page treatments

Use the shared StatStrip for related figures. The directory counts listed
tournaments by status. Research summarizes the current field, reported tee
times and completed golf rounds, with sortable or searchable golfer rows.
The tournament leaderboard uses ranked fantasy entries and published stroke
maps for field lows. The latter are separate from fantasy round points.
League and season figures follow the selected event, segment or season.
Team statistics use the filtered, finalized entries and show points, starts,
captain contributions and finish bonuses. History and Finance continue to use
recorded workbook values or commissioner settings.

Secondary buttons are compact with a mouse and keep larger touch targets.
League settings, Rules and sign-in retain their existing controls and purpose.
Read DESIGN-REFERENCES.md before extending the layout.

The signed-in homepage shows the manager's league standings, the commissioner
announcement and the next event. Create and join leagues under My leagues.
On the league homepage, Tournament uses the private post-tee roster results
and shows posted round points, finish bonus and the tournament ranking.
Compare opens the selected event and opponent. Segment shows the selected
segment with its dropped event. Season shows overall points across all events.
Tab and event selections are reflected in the URL.
League home links to overall and segment standings, its tournament schedule,
team pages and the member-restricted commissioner settings. Team golfer history
can be filtered by season and segment and expanded to individual events.

The layout uses Yahoo's archived golf league as the reference for standings
and team navigation. ESPN's dedicated League Manager Tools informed the
commissioner page. The public PGA TOUR Fantasy site showed an offseason
screen during review.

Run `python tests/leagues.py` against the same local preview for mobile league
coverage using a fixture API. The accompanying backend draft PR adds the
private league API and database migration.

## Lineup indicators and golfer history

Lineup cards show starter or bench, captain, tee lock, segment uses and any
eligible same-tier swap for an affected starter. The manager submits the swap.
Signed-in managers can expand Team history from any golfer card to see their own
finalized tournaments, including round points, finish bonus and the included
captain boost. League team history uses the same breakdown for its selected
tournaments. The mobile tournament test covers the badges and history for two
finalized synthetic events using the companion backend and a fake email sender.

## Fantasy design references

- **DraftKings** separates Lineups, Contests and Leagues in its navigation.
  Its public golf rules make lineup constraints and point sources easy to
  look up. Keep the weekly lineup and season league as distinct destinations
  in LTG, with the tier and start counts visible during edits. Show a
  contribution breakdown wherever a manager reviews a final score.
  [Leagues](https://www.draftkings.com/leagues)
  [Golf rules](https://www.draftkings.com/help/rules/golf/classic)
- **NBA.com** gives season summaries and individual games separate views,
  with filters for season, situation and stat category. Use that structure
  for LTG golfer history. Keep season and segment filters, then make each
  tournament a direct link to its leaderboard. A future golfer comparison
  can put points per start beside total points and show the number of starts.
  [Player stats](https://www.nba.com/stats/players/traditional)
  [Game logs](https://www.nba.com/stats/players/boxscores)
- **FanDuel Research** separates player news, lineup status and projections.
  Its NBA lineup reports pair changes with the affected replacement.
  A future LTG alert should show the confirmed status, update time, eligible
  same-tier bench golfers and the next relevant tee lock together. Keep
  projections distinct from confirmed results if LTG ever adds them.
  [Lineup reports](https://www.fanduel.com/research/nba/player-news/lineups)
  [Golf projections](https://www.fanduel.com/research/pga/fantasy/daily-golf-projections)

The signed-in DraftKings league workspace and FanDuel private contest
workflows were unavailable in the public review. For LTG league creation,
the existing commissioner flow remains the reference. Keep league name and
team name first, with tournament selection and invitations on the next screen.

## Mobile review for Lumber History and Finance

The mobile web layout also provides a starting point for the app. The review
rechecked [NBA.com player stats](https://www.nba.com/stats/players/traditional)
for filtering and ranking, [DraftKings golf rules](https://www.draftkings.com/help/rules/golf/classic)
for labeling prize structures separately from results, and
[FanDuel lineup reports](https://www.fanduel.com/research/nba/player-news/lineups)
for making status and supporting context visible together.

The resulting changes are sortable career cards with an active-team filter,
direct links to linked team records, distinct Hall of Fame streak statuses,
segment-filtered draft values with subtotals and an unset count, source amounts
beside draft money values, and touch-sized commissioner dollar controls.
The browser test covers the 320px navigation, records, filters and dollar edits.

## Manager rules reference

The lineup links to `/rules`. League navigation links to
`/leagues/:leagueId/rules` with the same game reference plus the league's
traditions and configured buy-in when available. Follow the owner-confirmed
sections of backend RULES.md when updating this reference. The page documents
existing behavior independently of scoring or roster validation.

The private league home lists active workbook teams that have not joined.
Their archive pages include career statistics and recorded wins or awards.
The Lumber History page also lists 2026 season honors and tournament winners,
with segment filtering. Use the workbook's recorded dates, winners and
amounts. These results are separate from the live event and season views.

## Practice replay and team scorecard

The league home links to the member-only practice replay when the dedicated
fixture is available. The practice builder and regular lineup builder share
a team scorecard with starters and bench arranged by tier. It shows the captain,
open slots and golfer availability. Regular lineup cards retain tee times,
uses left, alerts and links to golfer history. The new design takes its lineup
structure from Yahoo's archived active-foursome help and PGA TOUR Fantasy's
public roster assets. The layout uses the existing Lumber Yard cream,
green and gold palette.

The browser rehearsal test builds a roster, chooses a captain, changes a
starter for round two, reveals four rounds against 11 sample lineups, reloads
saved progress and starts over. The optional LTG_TEST_PRACTICE file supplies
historical tournament results for the disposable test.

### Slot-based roster editing

The practice opening round uses a single guided popup. Pick two A golfers,
four B golfers, then two C golfers. Each tier fills its starter slots first
and automatically advances when full. Review supports same-tier swaps, touch
controls and one captain selection. Saving stores the lineup without revealing
scores. Play round 1 uses the saved lineup; changes after first reveal follow
the normal round rules. The regular event builder retains its slot picker.

The Lumber Yard scorecard exposes open starter and bench slots as tier-scoped
pickers. Managers can search eligible golfers, filter by whether a golfer is
already rostered, and sort by name or available event data. The captain
control selects one rostered golfer. Stats display on hover and have a button
for touch and keyboard users. The replay shows earned points as rounds are
revealed. The save or play bar stays visible and requires eight legal roster
picks, four legal starters and a captain.

The picker details view keeps the search, sort and filters intact when
returning to the field. It loads finalized team history for signed-in
managers or shows the rounds already revealed in a replay. The profile
uses the Lumber Yard scorecard style with layout ideas from the screenshots
of Splash Sports provided by the owner. The DraftKings mobile screenshot
informed the at-a-glance stat line beside each golfer's name. Show earned
replay points or an available roster stat in that spot.

### Roster comparisons

Practice standings link directly to any sample team's matchup. The league
has a Compare rosters page for scheduled league tournaments. The same
two-column view groups golfers by tier, labels starters and captains, and
lets managers focus on shared or different picks. It shows posted golfer
points and team totals when available. League opponents' picks remain
hidden until first tee.
Both comparison columns use fixed starter rows above fixed bench rows for
each tier. Starter rows use a green tint and a text label. Filtering picks
keeps the row positions aligned.

Practice standings show R1 through R4, finish bonus and total without opening
individual rows. Unrevealed rounds and bonuses show a dash. Hover on a total
to see the round score breakdown and the captain points already included.
Opening a team row shows its eight golfers, with a row each for their round
points, finish bonus and total. In Compare rosters, hover or tap a golfer’s
points to see strokes, fantasy points and the golfer’s starter or bench
assignment for each posted round. A bench round can show strokes with zero
points. Missing strokes and rounds that are still pending show a dash.
The uploaded PGA Fantasy screenshots informed the starter previews in practice
standings, larger matchup totals, and round selection in the golfer scorecard
dialog. The dialog reads the published round totals from LTG. The design uses
Lumber Yard colors and tier markers and does not depend on third-party photos
or hole-by-hole fantasy scoring.
After round one, the roster scorecard doubles as the next-round starter editor.
Starting an eligible bench golfer swaps them into the same tier, and Tier B
lets the manager choose which starter to replace. Play round saves the lineup.
With a mouse, drag an eligible bench golfer’s name onto a starter in the same
tier. The starter rows that accept the drop are outlined while dragging.
After the last round, the same scorecard shows the final assignment without
edit controls. Its total opens the golfer's round detail, including prior
lineup roles.

The slot picker uses a row layout with A, B and C tabs. It shows starts used
or reserved and ten stat columns, with a dedicated Select action. On
phones, the name and action stay visible while the stats scroll. Hovering
shows a quick preview. Clicking the name opens the complete golfer profile.
On wider screens, a read-only lineup summary sits beside the picker.

### Golf news and league community

The home and league pages link to up to three cached ESPN golf headlines
and the official PGA TOUR and LPGA accounts on X. The member-only message
board shows team names and timestamps, accepts plain text, and loads older
posts in pages. Managers can upload and preview a team logo, then save it
from My Team. The app resizes photos to a 96-by-96 PNG and shows the saved
logo in the team heading.
Tournament, segment and season standings show team logos or initials. The
roster comparison displays the same identity in each team header. Practice
shows the manager’s uploaded logo and initials for sample opponents.
