import React from "react";
import { Link } from "react-router-dom";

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
      <p>Weekly win odds set the tiers. The shortest-odds 25% are A, the middle 50% are B, and the longest-odds 25% are C. Tiers lock once released.</p>
    </RuleSection>

    <RuleSection id="locks" title="Locks and lineup changes">
      <ul>
        <li>Your eight-golfer roster and captain lock when the tournament starts.</li>
        <li>Your saved starters carry forward. In each round, a golfer locks into their spot at their own tee time. Both golfers must be unlocked for a same-tier swap.</li>
        <li>For a confirmed pre-start withdrawal, affected managers are notified by email and can replace that golfer with a same-tier golfer. After first tee, changes are limited to the eight golfers on your roster.</li>
        <li>Other league members can see your saved roster and captain after the tournament starts.</li>
      </ul>
    </RuleSection>

    <RuleSection id="scoring" title="Scoring and captain">
      <h3>Round points</h3>
      <p>The lowest completed score in the entire field sets the baseline each round. Every golfer tied at that score is worth 20 points. Subtract two points for each stroke above the low, down to zero. Only your starters with a completed round score round points.</p>
      <p className="rules-example"><strong>When the low is 60</strong><br />A starter shooting 60 scores 20. A 63 scores 14. A 73 scores 0.</p>
      <p>Completed rounds still count after a cut, withdrawal, or disqualification. An unfinished round earns zero. Playoff holes settle the official finish and earn no separate round points.</p>
      <h3>Finish bonuses</h3>
      <p><strong>1st:</strong> 20 points · <strong>2nd and ties:</strong> 10 · <strong>3rd and ties:</strong> 5</p>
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
        <li>Segment standings drop one lowest tournament score per manager, even if several scores tie for lowest. Overall standings count every tournament score across all three segments.</li>
        <li>Ties in segment and overall standings share a rank.</li>
        <li>The schedule uses selected PGA TOUR events, including the FedExCup Playoffs. The Zurich Classic and Ryder Cup are excluded. All events use the same scoring.</li>
      </ul>
    </RuleSection>

    {leagueExtras && <RuleSection id="league-notes" title="League traditions and buy-in">
      {league.has_history && <p>A <strong>Turkey</strong> is three consecutive tournament wins. A <strong>Carp</strong> is a full season without a tournament win.</p>}
      {league.buy_in_cents != null && <p>The buy-in is <strong>{new Intl.NumberFormat("en-US",
        {style:"currency",currency:"USD",maximumFractionDigits:2}).format(league.buy_in_cents / 100).replace(/\.00$/, "")}</strong> per manager.
        See <Link to={`/leagues/${league.id}/finance`}>Finance</Link> for tournament dollar values.</p>}
    </RuleSection>}
  </>;
}

export default function RulesPage() {
  return <main className="ltg-page league-page">
    <header className="ltg-banner">
      <Link to="/">The Lumber Yard</Link>
      <h1>Rules</h1>
      <nav aria-label="Site navigation"><Link to="/leagues">My leagues</Link></nav>
    </header>
    <GameRules />
  </main>;
}
