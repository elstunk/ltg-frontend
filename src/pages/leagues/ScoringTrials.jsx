import React from "react";

const points = new Intl.NumberFormat(undefined, {maximumFractionDigits:2}).format;

export default function ScoringTrials({ data }) {
  const names = new Map(data.teams.map(team => [team.id,team.name]));
  return <details className="notebook-fold">
    <summary>Scoring trials</summary>
    <p>Try two ways of scoring the same lineups. Official standings use the current rules.</p>
    <div className="score-trial-boards">
      {[
        ["Eight-stroke taper","After eight strokes back, each additional stroke costs one point.",data.trials.taper],
        ["Eagle bonus","Each eagle or better earns two extra points for a starter.",data.trials.eagle]
      ].map(([title,description,rows]) => <section key={title}>
        <h3>{title}</h3>
        <p>{description}</p>
        {rows ? <table className="rules-table">
          <caption>{title} standings</caption>
          <thead><tr><th scope="col">Rank</th><th scope="col">Team</th><th scope="col">Points</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.entry_id}>
            <td>{row.rank}</td><td>{names.get(row.entry_id)}</td><td>{points(row.total)}</td>
          </tr>)}</tbody>
        </table> : <p>Waiting for verified hole-by-hole data for the scored rounds.</p>}
      </section>)}
    </div>
  </details>;
}
