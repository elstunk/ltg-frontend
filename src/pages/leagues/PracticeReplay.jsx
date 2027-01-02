import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import TeamScorecard from "../lineup/TeamScorecard.jsx";
import RosterComparison, { GolferPoints } from "./RosterComparison.jsx";

const tiers = ["A", "B", "C"];
const quota = { A:2, B:4, C:2 };
const golferDragType = "application/x-ltg-golfer";
const points = value => new Intl.NumberFormat(undefined, {maximumFractionDigits:2}).format(value);
const scoreLabels = ["R1","R2","R3","R4","Bonus","Total"];
const scoreValue = score => score == null ? "—" : points(score);
const scoreColumns = (daily, bonus, total) => [daily?.[0],daily?.[1],daily?.[2],daily?.[3],bonus,total];
const ownScores = game => new Map(game.leaderboard.find(team => team.id === 0)?.roster.map(golfer => [golfer.id,golfer]));

function ScoreBreakdown({ scores, captainPoints }) {
  const labels = ["Round 1","Round 2","Round 3","Round 4","Finish bonus","Total"];
  return <span className="practice-score-flyout" aria-hidden="true">
    {labels.map((label,index) => <span key={label}><span>{label}</span><b>{scoreValue(scores[index])}</b></span>)}
    <span><span>Captain points included</span><b>{points(captainPoints)}</b></span>
  </span>;
}

function ScoreValues({ scores, captainPoints, golfer }) {
  return scoreLabels.map((label,index) => {
    if (label === "Total" && golfer) return <div key={label} className="practice-score-value" data-total="true">
      <span className="practice-score-label">{label}</span><GolferPoints golfer={golfer} showUnit={false} />
    </div>;
    return <span key={label} className="practice-score-value" data-total={label === "Total"}>
      <span className="practice-score-label">{label}</span>
      <span>{scoreValue(scores[index])}</span>
      {label === "Total" && captainPoints != null &&
        <ScoreBreakdown scores={scores} captainPoints={captainPoints} />}
    </span>;
  });
}

function replayCards(game, golfers, roster, starters, captain) {
  return roster.map(id => ({
    ...golfers[id], starting:starters.includes(id), captain:captain === id,
    status:golfers[id].unavailable ? "Unavailable" : "",
    stats:game.golferPoints?.[id] == null ? [] : [["Points earned",points(game.golferPoints[id])]]
  }));
}

function StandingsRoster({ team, golfers }) {
  return <table className="practice-standings-roster" aria-label={`${team.name} golfer scores`}>
    <thead><tr><th scope="col">Golfer</th>{scoreLabels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
    {tiers.map(tier => <tbody key={tier}>
      {team.roster.filter(pick => golfers[pick.id].tier === tier)
        .sort((a,b) => Number(b.starter)-Number(a.starter)).map(pick => <tr key={pick.id} data-role={pick.starter ? "Starter" : "Bench"}>
          <th scope="row">{golfers[pick.id].name}
            <small>{tier} · {pick.starter ? "Starter" : "Bench"}{pick.captain && " · Captain"}</small>
          </th>
          {scoreColumns(pick.daily,pick.bonus,pick.points).map((value,index) =>
            <td key={scoreLabels[index]}>{scoreValue(value)}</td>)}
        </tr>)}
    </tbody>)}
  </table>;
}

function PracticeStandings({ game, golfers, compare }) {
  const own = game.leaderboard.find(team => team.id === 0);
  return <section className="league-panel practice-standings">
    <h2>{game.finished ? "Final standings" : "Standings after round " + game.played}</h2>
    <div className="league-panel-body">
      {own && <p><strong>Your team</strong> · Rank {own.rank} of {game.teams.length} · {points(own.total)} points</p>}
      <p className="ltg-muted">{game.lows.map((low,index) => `R${index+1} low: ${low}`).join(" · ")}</p>
      <div className="practice-score-grid practice-score-header" aria-hidden="true">
        <span>Team</span>{scoreLabels.map(label => <span key={label}>{label}</span>)}
      </div>
      <ol className="practice-board">
        {game.leaderboard.map(team => {
          const scores = scoreColumns(team.daily,game.finished ? team.bonus : null,team.total);
          return <li key={team.id} data-own={team.id === 0}>
          <details>
            <summary className="practice-score-grid"><span className="practice-team-name">{team.rank}. <strong>{team.name}</strong>
              <small>{team.id === 0 ? "Your team" : "Sample lineup"}</small></span>
              <ScoreValues scores={scores} captainPoints={team.captainPoints} />
            </summary>
            <StandingsRoster team={team} golfers={golfers} />
          </details>
          <ul className="practice-starters-preview" aria-label={`${team.name} starters`}>
            {tiers.flatMap(tier => team.roster.filter(pick => pick.starter && golfers[pick.id].tier === tier))
              .map(pick => <li key={pick.id} data-captain={pick.captain}>
                <abbr title={`Tier ${golfers[pick.id].tier}`}>{golfers[pick.id].tier}</abbr>
                <span>{golfers[pick.id].name}{pick.captain && <small>Captain</small>}</span>
              </li>)}
          </ul>
          {team.id !== 0 && <button type="button" className="practice-compare-button" onClick={() => compare(team.id)}
            aria-label={"Compare with " + team.name}>Compare</button>}
        </li>;
        })}
      </ol>
    </div>
  </section>;
}

function RosterScoring({ game, roster, golfers, starters, renderControls, dragHandle, dropTarget }) {
  const scored = ownScores(game);
  const team = game.leaderboard.find(row => row.id === 0);
  return <>
    {team && <dl className="practice-round-totals" aria-label="Your team’s round points">
      {scoreColumns(team.daily,game.finished ? team.bonus : null,team.total).map((value,index) =>
        <div key={scoreLabels[index]} data-total={index === scoreLabels.length-1}>
          <dt>{scoreLabels[index]}</dt><dd>{scoreValue(value)}</dd>
        </div>)}
    </dl>}
    <div className="practice-roster-score-grid practice-score-header" aria-hidden="true">
      <span>Golfer</span>{scoreLabels.map(label => <span key={label}>{label}</span>)}<span>Lineup</span>
    </div>
    {tiers.map(t => {
      const picks = roster.filter(id => golfers[id].tier === t).sort((a,b) =>
        Number(starters.includes(b))-Number(starters.includes(a)));
      const starterCount = picks.filter(id => starters.includes(id)).length;
      return <div key={t} className="practice-tier-roster">
        <h3>Tier {t} · {starterCount}/{quota[t]/2} starting</h3>
        <ul className="league-list">{picks.map(id => {
          const result = scored.get(id);
          const golfer = golfers[id];
          const starting = starters.includes(id);
          return <li key={id} className="practice-roster-score-grid" data-role={starting ? "Starter" : "Bench"}
            {...dropTarget?.(golfer)}>
            <strong className="practice-roster-golfer">
              <span {...dragHandle?.(golfer)}>{golfer.name}</span>
              {golfer.unavailable && <small>Unavailable for weekend</small>}
            </strong>
            <ScoreValues scores={scoreColumns(result?.daily,result?.bonus,result?.points)}
              golfer={result && {...result,name:golfer.name}} />
            <div className="ltg-actions practice-roster-controls">
              {renderControls ? renderControls(golfer,starting,starterCount) :
                <small>{starting ? "Started Round 4" : "Bench"}{result?.captain && " · Captain"}</small>}
            </div>
          </li>;
        })}</ul>
      </div>;
    })}
  </>;
}

function RoundLineup({ game, golfers, play, busy, error }) {
  const [starters,setStarters] = useState(game.starters);
  const [swapMessage,setSwapMessage] = useState("");
  const [dragged,setDragged] = useState(null);
  const round = game.played+1;
  const canStart = id => !busy && game.roster.includes(id) && !starters.includes(id) && !golfers[id].unavailable;
  const canSwap = (incoming,outgoing) =>
    canStart(incoming) && starters.includes(outgoing) && golfers[incoming].tier === golfers[outgoing].tier;
  function swap(incoming, outgoing) {
    if (!canSwap(incoming,outgoing)) return;
    setStarters(starters.map(id => id === outgoing ? incoming : id));
    setSwapMessage(`${golfers[incoming].name} starts. ${golfers[outgoing].name} moves to the bench.`);
  }
  function dragHandle(golfer) {
    if (!canStart(golfer.id)) return;
    return {
      draggable:true,
      className:"practice-swap-handle",
      onDragStart:event => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(golferDragType,golfer.id);
        setDragged(golfer.id);
      },
      onDragEnd:() => setDragged(null)
    };
  }
  function dropTarget(golfer) {
    if (!canSwap(dragged,golfer.id)) return;
    return {
      "data-drop-target":true,
      onDragOver:event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      },
      onDrop:event => {
        event.preventDefault();
        if (event.dataTransfer.getData(golferDragType) === dragged) swap(dragged,golfer.id);
        setDragged(null);
      }
    };
  }
  return <form onSubmit={event => {
    event.preventDefault();
    play({roster:game.roster,starters,captain:game.captain,round,version:game.version});
  }}>
    <section className="league-panel practice-roster-panel">
      <h2>Your golfer scores</h2>
      <div className="league-panel-body">
        <p className="practice-round-note"><strong>Round {round} lineup.</strong> Start a bench golfer to swap them with a starter in the same tier.</p>
        <p className="practice-drag-hint ltg-muted">You can also drag a bench golfer’s name onto a starter.</p>
        <RosterScoring game={game} roster={game.roster} golfers={golfers} starters={starters}
          dragHandle={dragHandle} dropTarget={dropTarget}
          renderControls={(golfer,starting) => {
            const options = starters.filter(id => golfers[id].tier === golfer.tier);
            return <>
              <small>{starting ? "Starter" : "Bench"}{game.captain === golfer.id && " · Captain"}</small>
              {!starting && !golfer.unavailable && (options.length === 1 ?
                <button type="button" disabled={busy} aria-label={"Start " + golfer.name}
                  onClick={() => swap(golfer.id,options[0])}>Start</button> :
                <select aria-label={"Start " + golfer.name + " in place of"} value="" disabled={busy}
                  onChange={event => swap(golfer.id,event.target.value)}>
                  <option value="" disabled>Start instead of…</option>
                  {options.map(id => <option key={id} value={id}>{golfers[id].name}</option>)}
                </select>)}
            </>;
          }} />
        {swapMessage && <p role="status">{swapMessage}</p>}
      </div>
    </section>
    <div className="draft-action-bar">
      {error && <p role="alert">{error}</p>}
      <button className="league-primary" disabled={busy}>Play round {round}</button>
    </div>
  </form>;
}

function PracticeLineup({ game, golfers, play, busy, error }) {
  const [roster,setRoster] = useState(game.roster);
  const [starters,setStarters] = useState(game.starters);
  const [captain,setCaptain] = useState(game.captain);
  const [search,setSearch] = useState("");
  const [tier,setTier] = useState("A");
  const list = game.golfers.filter(g => g.tier === tier && g.name.toLowerCase().includes(search.trim().toLowerCase()));
  const scored = ownScores(game);
  const count = (ids,t) => ids.filter(id => golfers[id].tier === t).length;
  const ready = roster.includes(captain) && tiers.every(t =>
    count(roster,t) === quota[t] && count(starters,t) === quota[t]/2
  );
  function toggleRoster(id) {
    if (roster.includes(id)) {
      setRoster(roster.filter(p => p !== id));
      setStarters(starters.filter(p => p !== id));
      if (captain === id) setCaptain(null);
    } else {
      setRoster([...roster,id]);
    }
  }
  function slotChoices({ tier, starting }) {
    if (busy || (starting && count(starters,tier) >= quota[tier] / 2)) return [];
    const room = count(roster,tier) < quota[tier];
    return game.golfers.filter(golfer => {
      if (golfer.tier !== tier || golfer.unavailable) return false;
      if (roster.includes(golfer.id)) return starting && !starters.includes(golfer.id);
      return room;
    }).map(golfer => ({
      ...golfer, onRoster:roster.includes(golfer.id), detail:roster.includes(golfer.id) ? "On your bench" : "",
      points:game.golferPoints?.[golfer.id],
      stats:game.golferPoints?.[golfer.id] == null ? [] : [["Points earned",points(game.golferPoints[golfer.id])]],
      rounds:game.golferRounds?.[golfer.id] ?? [],
      rowStats:{
        ...Object.fromEntries(Array.from({length:4},(_,i) => {
          const earned = scored.get(golfer.id)?.daily?.[i];
          const strokes = game.golferRounds?.[golfer.id]?.[i];
          return ["r"+(i+1), earned != null ? points(earned)+" pts" :
            strokes != null ? strokes+" strokes" : null];
        })),
        bonus:scored.get(golfer.id)?.bonus,total:scored.get(golfer.id)?.points
      }
    }));
  }
  function pickSlot(id, slot) {
    if (!slotChoices(slot).some(golfer => golfer.id === id)) return;
    if (!roster.includes(id)) setRoster([...roster,id]);
    if (slot.starting) setStarters([...starters,id]);
  }

  return <form onSubmit={e => {
    e.preventDefault();
    play({ roster, starters, captain, round:game.played+1, version:game.version });
  }}>
    <TeamScorecard roster={replayCards(game,golfers,roster,starters,captain)}
      heading={`Round 1 · ${roster.length}/8 roster · ${starters.length}/4 starting`}
      note="Pick eight golfers, four starters and one captain to begin."
      choices={slotChoices} pick={pickSlot} setCaptain={!busy ? setCaptain : undefined} />
    <section className="league-panel">
      <h2>Pick eight golfers</h2>
      <div className="league-panel-body">
        <div className="ltg-actions practice-tiers" aria-label="Practice tiers">
          {tiers.map(t => <button type="button" key={t} aria-pressed={tier === t} onClick={() => setTier(t)}>
            Tier {t} · {count(roster,t)}/{quota[t]}
          </button>)}
        </div>
        <label className="practice-search">Find a golfer<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
        <ul className="practice-field">
          {list.map(g => {
            const picked = roster.includes(g.id);
            return <li key={g.id}><button type="button" aria-pressed={picked}
              disabled={busy || (!picked && count(roster,tier) >= quota[tier])}
              onClick={() => toggleRoster(g.id)}>{g.name}</button></li>;
          })}
        </ul>
        {!list.length && <p>No matches in this tier.</p>}
      </div>
    </section>
    <section className="league-panel">
      <h2>Your starting lineup</h2>
      <div className="league-panel-body">
        <p className="ltg-muted">Start one A, two B and one C. Choose one captain from your roster.</p>
        <RosterScoring game={game} roster={roster} golfers={golfers} starters={starters}
          renderControls={(golfer,starting,starterCount) => <>
            <button type="button" aria-label={"Start " + golfer.name} aria-pressed={starting}
              disabled={busy || (!starting && (golfer.unavailable || starterCount >= quota[golfer.tier]/2))}
              onClick={() => setStarters(starting ? starters.filter(p => p !== golfer.id) : [...starters,golfer.id])}>
              {starting ? "Starting" : "Bench"}
            </button>
            <label className="practice-captain"><input type="radio" name="practice-captain"
              aria-label={"Captain " + golfer.name} checked={captain === golfer.id} disabled={busy}
              onChange={() => setCaptain(golfer.id)} /> Captain</label>
          </>} />
      </div>
    </section>
    <div className="draft-action-bar">
      {error && <p role="alert">{error}</p>}
      {!ready && <p className="ltg-muted">Fill all eight roster spots, assign four starters, and choose a captain.</p>}
      <span>{roster.length}/8 picked · {starters.length}/4 starting</span>
      <button className="league-primary" disabled={busy || !ready}>Play round {game.played+1}</button>
    </div>
  </form>;
}

export default function PracticeReplay({ initial, advance, reset, leaguePath }) {
  const [game,setGame] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [opponentId,setOpponentId] = useState("");
  const [compareKey,setCompareKey] = useState(0);
  const comparisonHeading = useRef(null);
  const golfers = Object.fromEntries(game.golfers.map(golfer => [golfer.id,golfer]));
  async function update(action) {
    setBusy(true);
    setError("");
    try {
      const next = await action();
      setGame(next);
      if (!next.played) setOpponentId("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function compareWith(id) {
    setOpponentId(String(id));
    setCompareKey(key => key+1);
    // Wait for the comparison to reset its first team to the user's team.
    requestAnimationFrame(() => comparisonHeading.current?.focus());
  }

  return <>
    <section className="league-panel practice-intro">
      <h2>{game.title}</h2>
      <div className="league-panel-body">
        <p>Play four rounds against {game.teams.length-1} sample lineups. Scores come from the 2026 event. Tiers and opposing picks are made for practice.</p>
        <p className="ltg-muted">You control when each round starts. Replay points stay here.</p>
        {game.played > 0 && <p><a href="#practice-compare">Compare rosters</a></p>}
        {game.finished && <>
          <p><a href={game.source}>View the historical tournament result</a></p>
          <button disabled={busy} onClick={() => update(() => reset({version:game.version}))}>Replay from round 1</button>
        </>}
        {error && game.finished && <p role="alert">{error}</p>}
      </div>
    </section>
    {!game.played && <PracticeLineup key={game.version} game={game} golfers={golfers}
      play={body => update(() => advance(body))} busy={busy} error={error} />}
    {game.played > 0 && !game.finished && <RoundLineup key={game.version} game={game} golfers={golfers}
      play={body => update(() => advance(body))} busy={busy} error={error} />}
    {game.finished && <section className="league-panel practice-roster-panel">
      <h2>Your golfer scores</h2>
      <div className="league-panel-body"><RosterScoring game={game} roster={game.roster} golfers={golfers} starters={game.starters} /></div>
    </section>}
    {game.played > 0 && <>
      <PracticeStandings game={game} golfers={golfers} compare={compareWith} />
      <RosterComparison key={compareKey} ownTeamId={0} panelId="practice-compare" headingRef={comparisonHeading}
        opponentId={opponentId} setOpponentId={setOpponentId} note={`Round ${game.played} lineup · Points through round ${game.played}`}
        teams={game.leaderboard.map(team => ({...team,roster:team.roster.map(pick => ({...golfers[pick.id],...pick}))}))} />
    </>}
    <p><Link to={leaguePath}>Return to your league</Link></p>
  </>;
}
