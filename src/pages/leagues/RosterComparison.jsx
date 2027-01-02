import React, { useId, useRef, useState } from "react";
import { TeamBadge } from "./LeagueCommunity.jsx";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits:2 });
const tiers = ["A","B","C"];
const seats = { A:1, B:2, C:1 };
const points = value => value == null ? "—" : number.format(value);

function RoundBreakdown({ golfer, selected }) {
  return <>
    <span className="compare-round-grid" role="table" aria-label={`Round scores for ${golfer.name}`}>
      <span role="row">{["Round","Lineup","Strokes","Pts"].map(label =>
        <strong role="columnheader" key={label}>{label}</strong>)}</span>
      {[0,1,2,3].map(index => {
        const round = golfer.rounds?.[index];
        return <span role="row" data-active-round={index === selected} key={index}>
          <span role="rowheader">{index+1}</span>
          <span role="cell" data-starter={round?.started}>{round ? (round.started ? "Starter" : "Bench") : "—"}</span>
          <span role="cell">{points(round?.strokes)}</span>
          <strong role="cell">{points(golfer.daily?.[index])}</strong>
        </span>;
      })}
    </span>
    <span className="compare-points-total"><span>Finish bonus</span><strong>{golfer.bonus == null ? "—" : `${points(golfer.bonus)} pts`}</strong></span>
    <span className="compare-points-total"><span>Total</span><strong>{points(golfer.points)} pts</strong></span>
  </>;
}

export function GolferPoints({ golfer, showUnit = true }) {
  const dialog = useRef(null);
  const title = useId();
  const [selected,setSelected] = useState(0);
  const round = golfer.rounds?.[selected];
  return <div className="compare-points">
    <button type="button" className="golfer-points-trigger" aria-haspopup="dialog"
      aria-label={`${points(golfer.points)} points for ${golfer.name}. Show score breakdown`}
      onClick={() => {
        setSelected(Math.max(0,(golfer.daily?.length ?? 0)-1));
        dialog.current.showModal();
      }}>
      {points(golfer.points)}{showUnit && " pts"}
    </button>
    <span className="compare-points-hover" aria-hidden="true">
      <RoundBreakdown golfer={golfer} />
    </span>
    <dialog ref={dialog} className="golfer-scorecard" aria-labelledby={title}>
      <header>
        <div><h3 id={title}>{golfer.name}</h3><p>Golfer scorecard</p></div>
        <button type="button" onClick={() => dialog.current.close()}>Close</button>
      </header>
      <div className="golfer-scorecard-body">
        <div className="golfer-round-select" role="group" aria-label="Select a round">
          {[0,1,2,3].map(index => <button type="button" key={index}
            aria-label={`Round ${index+1}`} aria-pressed={index === selected}
            onClick={() => setSelected(index)}>R{index+1}</button>)}
        </div>
        <dl className="golfer-scorecard-figures">
          <div><dt>Strokes</dt><dd>{points(round?.strokes)}</dd></div>
          <div><dt>Round points</dt><dd>{points(golfer.daily?.[selected])}</dd></div>
          <div><dt>Lineup</dt><dd>{round ? (round.started ? "Starter" : "Bench") : "—"}</dd></div>
        </dl>
        <div className="compare-points-details"><RoundBreakdown golfer={golfer} selected={selected} /></div>
      </div>
    </dialog>
  </div>;
}

function GolferSlot({ golfer, role, shared }) {
  return <div className="compare-golfer">
    <div><strong>{golfer?.name ?? "—"}</strong>
      <small>{role}{golfer?.captain && " · Captain"}{golfer && shared.has(golfer.id) && " · Shared pick"}</small>
    </div>
    {golfer?.points != null && <GolferPoints key={golfer.id} golfer={golfer} />}
  </div>;
}

export default function RosterComparison({ teams, ownTeamId, opponentId, note, setOpponentId, headingRef, panelId, logos, rivalry,
  firstTeam = "", roundFocus, showHeading = true, onViewChange }) {
  const [leftId,setLeftId] = useState(firstTeam);
  const [filter,setFilter] = useState("all");
  const [scoreFocus,setScoreFocus] = useState([1,2,3,4].includes(roundFocus) ? roundFocus-1 : "total");
  function chooseRound(next) {
    setScoreFocus(next);
    onViewChange?.("round",next==="total" ? null : next+1);
  }
  if (teams.length < 2) return <section className="league-panel">
    {showHeading && <h2>Compare rosters</h2>}<div className="league-panel-body"><p>Two submitted rosters are needed to compare.</p></div>
  </section>;

  const left = teams.find(team => String(team.id) === leftId) ?? teams.find(team => team.id === ownTeamId) ?? teams[0];
  const rivals = teams.filter(team => team.id !== left.id);
  const right = rivals.find(team => String(team.id) === String(opponentId)) ?? rivals[0];
  const shared = new Set(left.roster.filter(golfer => right.roster.some(pick => pick.id === golfer.id)).map(golfer => golfer.id));
  const included = golfer => filter === "all" || shared.has(golfer.id) === (filter === "shared");
  const options = (choices, selectedId) => choices.map(team =>
    <option key={team.id} value={team.id}>{team.name}{team.id===ownTeamId && team.id!==selectedId ? " (your team)" : ""}</option>);
  const rounds = [0,1,2,3].filter(index =>
    [left,right].some(team => Number.isFinite(team.daily?.[index])));
  const focusedRound = rounds.includes(scoreFocus) ? scoreFocus : null;
  const score = team => focusedRound===null ? team.total : team.daily?.[focusedRound];
  const margin = [left,right].every(team => Number.isFinite(score(team))) ? score(left)-score(right) : null;
  const leadLabel = team => {
    if (!Number.isFinite(margin) || margin===0) return null;
    const ahead = (team.id===left.id) === (margin>0);
    const gap = Math.abs(margin);
    return <span className="compare-edge" data-ahead={ahead}>
      {points(gap)} {gap===1 ? "pt" : "pts"} {ahead ? "ahead" : "back"}
    </span>;
  };
  return <section className="league-panel roster-compare" id={panelId} aria-label={showHeading ? undefined : "Roster matchup"}>
    {showHeading && <h2 ref={headingRef} tabIndex={-1}>Compare rosters</h2>}
    <div className="league-panel-body">
      {note && <p className="ltg-muted compare-context">{note}</p>}
      <div className="compare-controls">
        <label><span className="compare-team-label">First team{left.id===ownTeamId && <small>Your team</small>}</span>
          <select aria-label="First team" value={left.id} onChange={event => {
            setLeftId(event.target.value);
            onViewChange?.("first",event.target.value);
          }}>
            {options(teams,left.id)}
          </select>
        </label>
        <label><span className="compare-team-label">Second team{right.id===ownTeamId && <small>Your team</small>}</span>
          <select aria-label="Second team" value={right.id} onChange={event => setOpponentId(event.target.value)}>
            {options(rivals,right.id)}
          </select>
        </label>
      </div>
      {rounds.length > 0 && <div className="compare-focus" role="group" aria-label="Score comparison period">
        <button type="button" aria-pressed={focusedRound===null} onClick={() => chooseRound("total")}>Total</button>
        {rounds.map(index => <button type="button" key={index} aria-label={`Compare Round ${index+1}`}
          aria-pressed={focusedRound===index} onClick={() => chooseRound(index)}>R{index+1}</button>)}
      </div>}
      {(margin!=null || focusedRound!==null) && <p className="compare-margin" role="status">
        {focusedRound!==null && <span>Round {focusedRound+1} · </span>}
        {margin==null ? "Waiting for both round scores." : margin===0 ? "Tied on points" :
          <><strong>{margin>0 ? left.name : right.name}</strong> leads by {points(Math.abs(margin))} {Math.abs(margin)===1 ? "pt" : "pts"}</>}
      </p>}
      <div className="compare-summary">
        <p><strong>{shared.size}</strong> {shared.size === 1 ? "shared pick" : "shared picks"}</p>
        <label>Show<select aria-label="Show" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All golfers</option><option value="different">Different picks</option>
          <option value="shared">Shared picks</option>
        </select></label>
      </div>
      <table className="compare-table">
        <thead><tr>{[left,right].map(team => <th key={team.id} scope="col" data-own={team.id === ownTeamId}>
          <span className="team-badge-name"><TeamBadge name={team.name} logo={logos?.[team.id]} /><span>{team.name}</span></span>
          {team.total != null && <small><strong>{points(team.total)}</strong> total pts</small>}
          {leadLabel(team)}
          {team.daily?.length > 0 && <span className="compare-team-rounds">
            {[0,1,2,3].map(index => <span key={index} data-focus={index===focusedRound}>R{index+1}<b>{points(team.daily[index])}</b></span>)}
          </span>}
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
      {rivalry?.(left,right)}
    </div>
  </section>;
}
