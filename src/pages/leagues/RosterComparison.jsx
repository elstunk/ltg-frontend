import React, { useState } from "react";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits:2 });
const tiers = ["A","B","C"];
const points = value => value == null ? "—" : number.format(value);

function RosterList({ golfers, shared }) {
  return golfers.length ? <ul className="compare-golfers">{golfers.map(golfer => <li key={golfer.id}>
    <div><strong>{golfer.name}</strong>
      <small>{[golfer.starter === true ? "Starter" : golfer.starter === false ? "Bench" : "",
        golfer.captain ? "Captain" : "", shared.has(golfer.id) ? "Shared pick" : ""].filter(Boolean).join(" · ")}</small>
    </div>
    {golfer.points != null && <span>{points(golfer.points)} pts</span>}
  </li>)}</ul> : <span className="ltg-muted">—</span>;
}

export default function RosterComparison({ teams, ownTeamId, opponentId, note, setOpponentId, headingRef, panelId }) {
  const [leftId,setLeftId] = useState("");
  const [filter,setFilter] = useState("all");
  if (teams.length < 2) return <section className="league-panel">
    <h2>Compare rosters</h2><div className="league-panel-body"><p>Two submitted rosters are needed to compare.</p></div>
  </section>;

  const left = teams.find(team => String(team.id) === leftId) ?? teams.find(team => team.id === ownTeamId) ?? teams[0];
  const rivals = teams.filter(team => team.id !== left.id);
  const right = rivals.find(team => String(team.id) === String(opponentId)) ?? rivals[0];
  const shared = new Set(left.roster.filter(golfer => right.roster.some(pick => pick.id === golfer.id)).map(golfer => golfer.id));
  const included = golfer => filter === "all" || shared.has(golfer.id) === (filter === "shared");
  const options = team => <option key={team.id} value={team.id}>{team.name}{team.id === ownTeamId ? " (your team)" : ""}</option>;
  return <section className="league-panel roster-compare" id={panelId}>
    <h2 ref={headingRef} tabIndex={-1}>Compare rosters</h2>
    <div className="league-panel-body">
      {note && <p className="ltg-muted">{note}</p>}
      <div className="compare-controls">
        <label>First team<select aria-label="First team" value={left.id} onChange={event => setLeftId(event.target.value)}>
          {teams.map(options)}
        </select></label>
        <label>Second team<select aria-label="Second team" value={right.id} onChange={event => setOpponentId(event.target.value)}>
          {rivals.map(options)}
        </select></label>
      </div>
      <div className="compare-summary">
        <p><strong>{shared.size}</strong> {shared.size === 1 ? "shared pick" : "shared picks"}</p>
        <label>Show<select aria-label="Show" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All golfers</option><option value="different">Different picks</option>
          <option value="shared">Shared picks</option>
        </select></label>
      </div>
      <table className="compare-table">
        <thead><tr>{[left,right].map(team => <th key={team.id} scope="col">
          {team.name}{team.total != null && <small>{points(team.total)} total pts</small>}
        </th>)}</tr></thead>
        {tiers.map(tier => <tbody key={tier}>
          <tr><th scope="rowgroup" colSpan={2}>Tier {tier}</th></tr>
          <tr>{[left,right].map(team => <td key={team.id}><RosterList shared={shared}
            golfers={team.roster.filter(golfer => golfer.tier === tier && included(golfer))} /></td>)}</tr>
        </tbody>)}
      </table>
    </div>
  </section>;
}
