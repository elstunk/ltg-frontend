import React from "react";

const tiers = ["A","B","C"];
const slots = { A:1, B:2, C:1 };

export default function TeamScorecard({ roster, heading, note, action }) {
  const group = (tier, starting) => roster.filter(golfer => golfer.tier === tier && golfer.starting === starting);
  function golfersIn(tier, starting) {
    const players = group(tier,starting);
    return <ul className="team-scorecard-slots">
      {players.map(golfer => <li key={golfer.id}>
        {golfer.href ? <a href={golfer.href}>{golfer.name}</a> : <strong>{golfer.name}</strong>}
        {golfer.captain && <small className="team-scorecard-captain">Captain</small>}
        {golfer.status && <small>{golfer.status}</small>}
      </li>)}
      {Array.from({length:Math.max(0, slots[tier]-players.length)},(_,i) =>
        <li className="team-scorecard-empty" key={"open-"+i}>Open</li>)}
    </ul>;
  }

  return <section className="team-scorecard" aria-labelledby="team-scorecard-title">
    <div className="team-scorecard-heading">
      <div><h2 id="team-scorecard-title">Team scorecard</h2><p role="status">{heading}</p></div>
      {action}
    </div>
    {note && <p className="team-scorecard-note">{note}</p>}
    <table>
      <thead><tr><th scope="col">Tier</th><th scope="col">Starters</th><th scope="col">Bench</th></tr></thead>
      <tbody>{tiers.map(tier => <tr key={tier}>
        <th scope="row">{tier}</th>
        <td>{golfersIn(tier,true)}</td><td>{golfersIn(tier,false)}</td>
      </tr>)}</tbody>
    </table>
  </section>;
}
