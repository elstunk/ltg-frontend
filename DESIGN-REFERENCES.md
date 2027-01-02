# Lumber Yard design references

The owner shared these PGA TOUR Fantasy screenshots in the LTG project chat
and called out their clean look. The originals are in the chat. This index
records what to carry forward into the web app and future mobile app.

## Screenshot index

| Reference | What to carry forward |
| --- | --- |
| Alex Smalley golfer detail at Muirfield Village | Give a golfer a dedicated scorecard with a clear close action, round selection and a compact breakdown. In LTG, use actual strokes, fantasy points and the saved starter or bench role. |
| Older red My Teams league screen | Put rank, team and score on the first line. Show the four starters together and place the roster action alongside them. |
| Blue My Teams roster with Matsuyama, Hahn, Ghim and Howell | Distinguish starters and bench at a glance. Keep lineup actions close to the affected golfer. |
| Blue league overview with TRN, SEG and SEA | Give Tournament, Segment and Season separate, readable views. Retain LTG's approved rules for each view. |
| Tournament leaderboard with highlighted own team | Give the manager's team a consistent highlight. Make the roster or compare action easy to find on each relevant row. |
| Season Compare with Mayakoba, Houston and RSM | Lead with side-by-side totals and use aligned event rows. Round figures can sit under each total where data is available. |
| Tournament leaderboard with lower-ranked teams, shared twice | Keep the same compact starter strip and compare action at every rank. Surface team search when the league list gets long. |
| Rocket Classic mobile compare sheet | Keep paired rows aligned, display both totals and make it clear when the other team has no revealed picks. |
| Blue roster with Morikawa, Cantlay, Homa and Zalatoris | Put points and actionable golfer status where they can be scanned together. Show a lock or unavailable state only when backed by actual data. |
| Older Sentry roster and leaderboard view | Put the event and round score strip above the roster. Use clear navigation between roster and standings. |
| League lineup with fog suspension notice | Give event status notices a dedicated place above affected results when an authoritative status is available. |
| Newer Sentry home with empty slots | Show the event first, then a round strip and obvious add-player actions for vacant slots. |
| American Express in-progress home | Favor a compact event card with round scores and total, then show the captain and golfer status inline. |
| Rankings with the manager's team highlighted | Keep both scoring scopes visible in the column labels and preserve tie labels. |
| Farmers Insurance Open dark view | Keep the same information hierarchy in low-light themes. Use distinct markers for captain and verified cuts without relying on color alone. |
| Desktop Sentry scorecard during a suspension | Keep the event status and team round totals at the top. Use one compact line per golfer on wider screens, with starter or bench placement, captain, starts used or reserved, round points and total easy to scan. Show delay or withdrawal badges from confirmed data. |
| Desktop Player Pool with starts, form, ownership and odds | Keep player name and selection visible while browsing sortable stats. Make starts used and remaining availability readable at a glance, with a text equivalent for touch and screen readers. Show odds, ownership, projections and form only when the corresponding data is available. |
| PGA Fantasy lineup-limit, swaps and scoring rules screenshot | Use the section order as a writing reference for lineup timing, segment usage, swaps, captain and scoring. The PGA reference describes automatic swaps, hole-by-hole points, a double captain and FedExCup bonuses. The owner-confirmed [LTG rules](https://github.com/elstunk/ltg-backend/blob/caddy/agent-handoff/RULES.md) govern LTG. |
| Desktop overall standings with Segment, Tournament and Search | Keep each scope explicit. Put team search near the scope controls, keep rank and team aligned on the left, and align total points on the right. A search result should retain its original rank in the selected scope. |

## Lumber Yard application

Use cream scorecards, forest-green headers and gold for captain and own-team
emphasis. Use a serif display heading and tabular figures for scores.
Put round scores and totals up front, then use disclosure for detail. Keep
the row-based roster with fixed starter and bench positions in each tier.
Use same-tier drag-and-drop and keep the Start controls accessible by touch
and keyboard. Let practice scores and statuses follow the revealed fixture.

The screenshot layouts guide hierarchy and interaction. LTG uses its own
branding and authorized data. The references do not define LTG scoring,
bonus categories, league size, roster size or tee locks.

## Web design reading · January 2027

| Article | Application to the Lumber Yard |
| --- | --- |
| [Testing Font Scaling For Accessibility With Figma Variables](https://www.smashingmagazine.com/2026/03/testing-font-scaling-accessibility-figma-variables/) · Mar 24, 2026 | Let golfer names wrap in quick picks and check standings with larger text. |
| [Rethinking Data Visualisation](https://www.smashingmagazine.com/2026/08/rethinking-data-visualisation-ux-approach-dashboards/) · Aug 26, 2026 | Put the points gap beside the manager's score and link to the matchup that explains it. |
| [Stop Treating CSS Container Queries Like Traditional Media Queries](https://www.smashingmagazine.com/2026/09/stop-treating-css-container-queries-traditional-media-queries/) · Sep 16, 2026 | Stack the scorecard based on the space in the scores panel, which can be narrower than the browser window. |
| [Accordion Icons: Which Work Best?](https://www.smashingmagazine.com/2026/10/accordion-icons-which-work-best/) · Oct 23, 2026 | Use a caret and a single clickable heading for the field summary. |
| [Modern CSS Might Make Your Front-End More Complex](https://www.smashingmagazine.com/2026/11/modern-css-might-make-your-front-end-more-complex/) · Nov 3, 2026 | Give the scorecard container ownership of card layout. Preserve the flexible baseline layout outside the query. |
| [Modern Web Guidance 1.0](https://developer.chrome.com/blog/modern-web-guidance-v1) · Nov 10, 2026 | Use the native details, summary and button elements for disclosure and toggle behavior. |
| [Building A Personal Cross-Browser Testing Checklist](https://www.smashingmagazine.com/2026/12/building-personal-cross-browser-testing-checklist/) · Dec 1, 2026 | Turn layout and interaction expectations into repeatable viewport checks. |
| [Moving Beyond Flat Design To Interactive Experiences](https://www.smashingmagazine.com/2026/12/moving-beyond-flat-design-interactive-experiences/) · Dec 11, 2026 | Reserve the dark filled treatment for the selected stats mode so it communicates a real state change. |
| [Debugging Mobile Applications On Real Devices](https://www.smashingmagazine.com/2026/12/debugging-mobile-applications-real-devices/) · Dec 15, 2026 | Treat narrow-viewport checks as browser regressions. Real-device behavior requires a device check. |
| [Manual Vs. Automated Accessibility Testing](https://www.smashingmagazine.com/2026/12/manual-vs-automated-accessibility-testing/) · Dec 29, 2026 | Verify keyboard activation and focus return alongside the automated layout checks. |
