import React from "react";
import { Link } from "react-router-dom";
import PageHeader from "./PageHeader.jsx";
import StatStrip from "./StatStrip.jsx";

const topics = [
  ["teams", "Rosters and tiers"],
  ["locks", "Locks and lineup changes"],
  ["scoring", "Scoring and captain"],
  ["usage", "Golfer availability"],
  ["standings", "Schedule and standings"]
];

function RuleSection({ id, title, children }) {
  return <section id={id} className="league-panel rules-section" aria-labelledby={id + "-title"}>
    <h2 id={id + "-title"}>{title}</h2>
    <div className="league-panel-body">{children}</div>
  </section>;
}

export function GameRules({ league }) {
  const leagueExtras = league && (league.has_history || league.buy_in_cents != null);
  const sections = leagueExtras ? [...topics, ["league-notes", "League traditions and buy-in"]] : topics;
  return <>
    <StatStrip label="Rules at a glance" stats={[
      ["Roster",8,"2 A · 4 B · 2 C"],["Starters",4,"1 A · 2 B · 1 C"],["Captain","1.25×","All earned points"],
      ["Uses per golfer",3,"Per segment"]
    ]} />
    <nav className="rules-topics" aria-label="Rules contents">
      {sections.map(([id, title]) => <a key={id} href={"#" + id}>{title}</a>)}
    </nav>

    <RuleSection id="teams" title="Rosters and tiers">
      <p>Pick eight golfers for the tournament and start four per round. The other four are on your bench.</p>
      <table className="rules-table">
        <thead><tr><th scope="col">Tier</th><th scope="col">Roster</th><th scope="col">Start</th><th scope="col">Bench</th></tr></thead>
        <tbody>
          <tr><th scope="row">A</th><td>2</td><td>1</td><td>1</td></tr>
          <tr><th scope="row">B</th><td>4</td><td>2</td><td>2</td></tr>
          <tr><th scope="row">C</th><td>2</td><td>1</td><td>1</td></tr>
        </tbody>
      </table>
      <p>Weekly win odds set the tiers. The shortest-odds 25% are A, the middle 50% are B, and the longest-odds 25% are C. We round the A and C counts to the nearest whole golfer and put the rest in B. Tiers lock once released.</p>
    </RuleSection>

    <RuleSection id="locks" title="Locks and lineup changes">
      <ul>
        <li>Your eight-golfer roster and captain lock when the tournament starts.</li>
        <li>Your saved starters carry forward. In each round, a golfer locks into their spot at their own tee time. For a same-tier swap, the incoming golfer must be available and unlocked. The outgoing golfer must also be unlocked. You can replace a starter who was cut or withdrew in an earlier round and has no tee time for the current round.</li>
        <li>If a golfer withdraws before the tournament, you can replace them with another golfer from the same tier. Check your lineup for withdrawal alerts. Once the tournament starts, you can swap starters and bench golfers within your eight-golfer roster.</li>
        <li>Turn on cut protection when you save your lineup to replace cut starters automatically with eligible same-tier bench golfers. The swap happens when the next round opens and counts toward the replacement’s segment limit.</li>
        <li>Other league members can see your saved roster and captain after the tournament starts.</li>
      </ul>
    </RuleSection>

    <RuleSection id="scoring" title="Scoring and captain">
      <h3>Round points</h3>
      <p>The lowest completed score in the entire field sets the baseline each round. Every golfer tied at that score is worth 20 points. Subtract two points for each stroke above the low, down to zero. Only your starters with a completed round score round points.</p>
      <p className="rules-example"><strong>When the low is 60</strong><br />A starter shooting 60 scores 20. A 63 scores 14. A 73 scores 0.</p>
      <p>Completed rounds still count after a cut, withdrawal, or disqualification. An unfinished round earns zero. Playoff holes settle the official finish and earn no separate round points.</p>
      {league && <p>Open Scoring trials on the tournament standings to compare an eight-stroke taper and a +2 eagle bonus. Trial standings are separate from official results.</p>}
      <h3>Finish bonuses</h3>
      <p><strong>1st</strong> earns 20 points. <strong>2nd</strong> earns 10. <strong>3rd</strong> earns 5. Tied golfers receive the bonus for their official finishing place.</p>
      <p>A golfer must start at least once to earn a finish bonus for your team. A prior starter can earn it from the bench on Sunday.</p>
      <h3>Captain and tournament ties</h3>
      <p>One rostered golfer is your captain. Multiply all points they earn, including their finish bonus, by 1.25. Fractional points count.</p>
      <p>If teams tie on tournament points, the team with more total captain points wins the tiebreaker. If those are equal too, the teams share the finish.</p>
    </RuleSection>

    <RuleSection id="usage" title="Golfer availability">
      <p>You can start the same golfer in up to three tournaments per segment. Starting at least one round uses one tournament. You can keep starting that golfer in later rounds of the same event. The limit resets at the next segment.</p>
      <ul>
        <li>Leaving a golfer on the bench all tournament costs no use. Naming a captain adds no use by itself.</li>
        <li>A withdrawal counts as a use if the golfer was in a starting spot when they withdrew or had already started a round.</li>
        <li>Dropping a tournament score from segment standings does not restore a use.</li>
      </ul>
    </RuleSection>

    <RuleSection id="standings" title="Schedule and standings">
      <ul>
        <li>The season is split into three segments. Each segment has its own winner.</li>
        <li>Standings use finalized tournament scores. Each segment drops one lowest score per manager. If you have one finalized score in a segment, it is the score currently dropped. Overall standings count all your finalized scores across the three segments.</li>
        <li>You can join midseason. Only tournaments you entered count toward your standings.</li>
        <li>Ties in segment and overall standings share a rank.</li>
        <li>The schedule uses selected PGA TOUR events, including the FedExCup Playoffs. The Zurich Classic and Ryder Cup are excluded. All events use the same scoring.</li>
      </ul>
    </RuleSection>

    {leagueExtras && <RuleSection id="league-notes" title="League traditions and buy-in">
      {league.has_history && <>
        <p>A <strong>Turkey</strong> is three consecutive tournament wins. A <strong>Carp</strong> is a completed season you played from the start without a tournament win. The <strong>Salmon Hall of Fame</strong> tracks the longest winless streaks.</p>
        <p>The <strong>Power ranking</strong> summarizes recent tournament wins. It gives more weight to recent wins and higher payouts, with 100 as the league benchmark. Tournament and season standings use fantasy points.</p>
      </>}
      {league.buy_in_cents != null && <p>The buy-in is <strong>{new Intl.NumberFormat("en-US",
        {style:"currency",currency:"USD",maximumFractionDigits:2}).format(league.buy_in_cents / 100).replace(/\.00$/, "")}</strong> per manager.
        See <Link to={`/leagues/${league.id}/finance`}>Finance</Link> for tournament dollar values.</p>}
    </RuleSection>}
  </>;
}

export default function RulesPage() {
  return <main className="ltg-page league-page">
    <PageHeader title="Rules" navigationLabel="Site navigation" navigation={<Link to="/leagues">League</Link>} />
    <GameRules />
  </main>;
}
