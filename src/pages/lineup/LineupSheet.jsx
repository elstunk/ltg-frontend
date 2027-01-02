import React, { useId, useState } from "react";
import { LineupGolferHistory } from "./GolferEvents.jsx";
import { GolferPoints } from "../leagues/RosterComparison.jsx";

const dragType = "application/x-ltg-lineup-player";

export default function LineupSheet({ groups, limits, roster, starters, captain, captainEditable,
  setCaptain, canRemove, remove, canStart, changeStarter, status, locked, useLabel, finished, hasHistory, scores }) {
  const captainGroup = useId();
  const [dragged, setDragged] = useState(null);
  const [choosing, setChoosing] = useState(null);

  return <div className="lineup-sheet">{groups.map(({ tier, players }) => {
    const byId = new Map(players.map(player => [player.player_id, player]));
    const active = starters.filter(id => byId.has(id));
    const bench = roster.filter(id => byId.has(id) && !starters.includes(id));
    const size = limits[tier] / 2;
    return <section className="lineup-sheet-tier" key={tier}>
      <h3>Tier {tier} <small>{active.length + bench.length}/{limits[tier]} picked · {active.length}/{size} starting</small></h3>
      <ul>
        {[true, false].flatMap(starting => Array.from({ length:size }, (_, index) => {
          const player = byId.get((starting ? active : bench)[index]);
          const id = player?.player_id;
          const score = scores.get(id);
          const incoming = byId.get(dragged);
          const target = starting && incoming && canStart(incoming, player, players);
          const targets = !starting && player ? active.map(value => byId.get(value))
            .filter(other => canStart(player, other, players)) : [];
          const vacancy = !starting && player && canStart(player, null, players);
          const draggable = vacancy || targets.length > 0;
          const role = starting ? "Starter" : "Bench";
          return <li key={role + index} data-role={role} data-drop-target={Boolean(target)}
            onDragOver={target ? event => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } : undefined}
            onDrop={target ? event => {
              event.preventDefault();
              if (event.dataTransfer.getData(dragType) === String(dragged)) changeStarter(incoming, player, players);
              setDragged(null);
            } : undefined}>
            <span className="lineup-slot-label">{role}{size > 1 && ` ${index + 1}`}</span>
            {player ? <>
              <div className="lineup-slot-player">
                <strong draggable={draggable} onDragEnd={() => setDragged(null)} onDragStart={draggable ? event => {
                  event.dataTransfer.setData(dragType, String(id));
                  event.dataTransfer.effectAllowed = "move";
                  setDragged(id);
                } : undefined}>{player.name}</strong>
                <div className="lineup-slot-notes">
                  {captain === id && <small className="lineup-captain-tag">Captain</small>}
                  {status(player) && <small>{status(player)}</small>}
                  {locked(player) && !finished && <small>Tee locked</small>}
                </div>
                {useLabel(player) && <small>{useLabel(player)}</small>}
              </div>
              <div className="lineup-slot-actions">
                {!starting && !finished && <button type="button" aria-label={"Start " + player.name}
                  disabled={!draggable} aria-expanded={!vacancy && targets.length > 1 ? choosing === id : undefined}
                  onClick={() => {
                    if (vacancy || targets.length === 1) changeStarter(player, vacancy ? null : targets[0], players);
                    else setChoosing(choosing === id ? null : id);
                  }}>Start</button>}
                {captainEditable && <label className="lineup-slot-captain"><input type="radio" name={captainGroup}
                  aria-label={"Captain " + player.name} checked={captain === id} disabled={Boolean(status(player))}
                  onChange={() => setCaptain(id)} /> Captain</label>}
                {canRemove(player) && <button type="button" aria-label={"Remove " + player.name}
                  onClick={() => remove(id)}>Remove</button>}
              </div>
              {!starting && !vacancy && targets.length > 1 && choosing === id && <div className="lineup-swap-options">
                <span>Start {player.name} in place of</span>
                {targets.map(other => <button key={other.player_id} type="button" onClick={() => {
                  changeStarter(player, other, players);
                  setChoosing(null);
                }}>{other.name}</button>)}
              </div>}
              {score && <div className="lineup-slot-scores" aria-label={`Fantasy scores for ${player.name}`}>
                {["R1","R2","R3","R4","Bonus"].map((label, round) => <span key={label}>
                  <small>{label}</small><strong>{(round === 4 ? score.bonus : score.daily[round]) ?? "—"}</strong>
                </span>)}
                <span><small>Total</small><GolferPoints key={id} golfer={{...score,name:player.name}} showUnit={false} /></span>
              </div>}
              {hasHistory && <LineupGolferHistory key={id} player={player} />}
            </> : <span className="lineup-slot-open">Open</span>}
          </li>;
        }))}
      </ul>
    </section>;
  })}</div>;
}
