import React, { useState } from "react";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits:2 });
const tiers = ["A","B","C"];
const seats = { A:1, B:2, C:1 };
const points = value => value == null ? "—" : number.format(value);

function GolferPoints({ golfer }) {
  const scores = [1,2,3,4].map(round => [`Round ${round}`,golfer.daily?.[round-1]]);
  scores.push(["Finish bonus",golfer.bonus],["Total",golfer.points]);
  return <details className="compare-points">
    <summary aria-label={`${points(golfer.points)} points for ${golfer.name}. Show score breakdown`}>
      {points(golfer.points)} pts
      <span className="compare-points-hover" aria-hidden="true">
        {scores.map(([label,value]) => <span key={label}><span>{label}</span><strong>{points(value)}</strong></span>)}
      </span>
    </summary>
    <dl className="compare-points-details">
      {scores.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{points(value)}</dd></div>)}
    </dl>
  </details>;
}

function GolferSlot({ golfer, role, shared }) {
  return <div className="compare-golfer">
    <div><strong>{golfer?.name ?? "—"}</strong>
      <small>{role}{golfer?.captain && " · Captain"}{golfer && shared.has(golfer.id) && " · Shared pick"}</small>
    </div>
    {golfer?.points != null && <GolferPoints key={golfer.id} golfer={golfer} />}
  </div>;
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
          {Array.from({length:seats[tier]*2},(_,index) => {
            const starter = index < seats[tier];
            const role = starter ? "Starter" : "Bench";
            const slot = index % seats[tier];
            return <tr key={index} data-role={role}>{[left,right].map(team => {
              const golfer = team.roster.filter(g => g.tier === tier && Boolean(g.starter) === starter)[slot];
              return <td key={team.id}><GolferSlot role={role} shared={shared}
                golfer={golfer && included(golfer) ? golfer : null} /></td>;
            })}</tr>;
          })}
        </tbody>)}
      </table>
    </div>
  </section>;
}
