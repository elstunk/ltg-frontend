import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { API_BASE } from "../../lib/tournaments.js";
import { GolferEvents } from "../lineup/GolferEvents.jsx";
import { ArchiveImport, ArchivedResults, CareerArchive, CareerCharts, CareerStats, FinanceBoard, FinanceSettings, SalmonWatch } from "./LeagueArchive.jsx";
import FridayCutCheck from "../lineup/FridayCutCheck.jsx";
import MyTeeSheet from "../lineup/MyTeeSheet.jsx";
import { BeatTheDrop, BeatTheYard, ScoreCorrections, TurningPoint } from "./WeekendUpdates.jsx";
import YardBingo from "./YardBingo.jsx";
import SundayChase from "./SundayChase.jsx";
import { GameRules } from "../RulesPage.jsx";
import PracticeReplay from "./PracticeReplay.jsx";
import ScoringTrials from "./ScoringTrials.jsx";
import YardageBook from "./YardageBook.jsx";
import RosterComparison from "./RosterComparison.jsx";
import StatStrip, { average, maximum, sum } from "../StatStrip.jsx";
import GolfNews from "../GolfNews.jsx";
import { BenchReceipts, ChalkMatchup, ChalkWatch, LumberReport, RivalryResults } from "./LeagueNotebook.jsx";
import { CupCard, SegmentScorecard, StartBudget, SundayScenarios, ThisWeek } from "./LeagueExtras.jsx";
import { MakeTheCall, roundLead, TournamentPulse } from "./TournamentPulse.jsx";
import PageHeader, { formatEventDate } from "../PageHeader.jsx";
import { LeagueMessages, logoSource, TeamBadge, TeamLogoEditor } from "./LeagueCommunity.jsx";

const leaguePath = id => "/leagues/" + encodeURIComponent(id);
const teamPath = (leagueId, teamId) => leaguePath(leagueId) + "/teams/" + encodeURIComponent(teamId);
const scoresQuery = (event,season,view="scores") => "?" + new URLSearchParams({
  standings:"tournament", ...(event == null ? {} : {event}), view,
  ...(season == null ? {} : {season})
}) + "#league-standings";
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const points = value => value == null ? "—" : number.format(value);
const boardNames = ["Overall", "Segment 1", "Segment 2", "Segment 3"];
const standingsTabs = ["Tournament", "Segment", "Season"];

function standingsEvent(events, requested) {
  return events.find(event => String(event.id) === requested) ??
    events.find(event => event.status === "live" && !event.final) ??
    events.filter(event => event.final).at(-1) ?? events[0];
}

async function leagueApi(path, options = {}) {
  const session = localStorage.getItem("ltg_session");
  const { method = "GET", body, signal } = options;
  const headers = session ? { Authorization: "Bearer " + session } : {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(API_BASE + "/api" + path, { method, headers, signal,
    body: body === undefined ? undefined : JSON.stringify(body) });
  const value = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(res.status >= 500 ? "League service is temporarily unavailable." :
      value.error || "Unable to load this league.");
    error.status = res.status;
    throw error;
  }
  return value;
}

function useLeagueData(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    leagueApi(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ path, attempt, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, attempt, error });
    });
    return () => controller.abort();
  }, [path, attempt]);
  const refresh = useCallback(() => setAttempt(i => i + 1), []);
  return { ...(result?.path === path && (result.attempt === attempt || result.data) ? result : {}), refresh };
}

function useTournamentPolling(active,refresh) {
  useEffect(() => {
    if (!active) return;
    const check = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(check,60000);
    document.addEventListener("visibilitychange",check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange",check);
    };
  },[active,refresh]);
}

function Frame({ title, children, navigation, logo, home = false }) {
  const {leagueId} = useParams();
  return <main className={home ? "ltg-page league-page league-home" : "ltg-page league-page"}>
    <PageHeader title={title} home={home || Boolean(leagueId && navigation)} logo={logo ? logoSource(logo) : null} navigationLabel="League navigation"
      navigation={navigation} />
    {children}
  </main>;
}

function Panel({ title, children, id }) {
  return <section className="league-panel" id={id}>
    <h2>{title}</h2>
    <div className="league-panel-body">{children}</div>
  </section>;
}

function Loading({ result }) {
  const location = useLocation();
  if (result.error?.status === 401) return <p><Link to={"/auth/login?" + new URLSearchParams({
    next:location.pathname + location.search + location.hash
  })}>Sign in</Link> to enter the Lumber Yard.</p>;
  if (result.error) return <p role="alert">{result.error.message} <button type="button" onClick={result.refresh}>Try again</button></p>;
  return <p role="status">Loading league…</p>;
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  async function run(job, confirm) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await job();
      if (confirm) setMessage({ text: confirm });
      return result;
    } catch (error) {
      setMessage({ text: error.message, error: true });
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, notice: message && <p role={message.error ? "alert" : "status"}>{message.text}</p> };
}

function JoinForm({ invite, refresh }) {
  const action = useAction();
  function submit(e) {
    e.preventDefault();
    const body = { teamName: new FormData(e.currentTarget).get("teamName") };
    action.run(() => leagueApi(leaguePath(invite.id) + "/join", { method:"POST", body }))
      .then(result => { if (result) refresh(); });
  }
  return <form className="league-form" onSubmit={submit}>
    <h3>{invite.name}</h3>
    <label>Your team name<input name="teamName" maxLength={50} required /></label>
    <button disabled={action.busy}>Accept invitation</button>
    {action.notice}
  </form>;
}

export function LeaguesPage({ fallback }) {
  const session = localStorage.getItem("ltg_session");
  const result = useLeagueData(session || !fallback ? "/leagues" : null);
  const member = result.data?.leagues[0];
  if (member) return <Navigate replace to={leaguePath(member.id)} />;
  if (fallback && (!session || result.error?.status === 401 ||
      (result.data && !result.data.invitations.length))) return fallback;
  const invite = result.data?.invitations[0];
  return <Frame title="The Lumber Yard" navigation={<Link to="/tournaments">Tournaments</Link>}>
    {!result.data ? <Loading result={result} /> : invite ? <Panel title="Your invitation">
      <JoinForm invite={invite} refresh={result.refresh} />
    </Panel> : <p>The Lumber Yard is private. Use the email address on your invitation to join.</p>}
  </Frame>;
}

function Standings({ league, board = 0, logos }) {
  const names = new Map(league.teams.map(team => [team.id, team.team_name]));
  const rows = league.boards[board];
  if (!rows.length) return <p>No final scores on the board yet.</p>;
  return <table className="league-standings">
    <caption className="ltg-visually-hidden">{boardNames[board]} standings</caption>
    <thead><tr><th scope="col">Rank</th><th scope="col">Team</th><th scope="col">Played</th>
      {board > 0 && <th scope="col">Dropped</th>}<th scope="col">Points</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.manager} data-own={row.manager === league.team_id}>
      <td>{row.rank}</td><th scope="row"><Link className="team-badge-name" to={teamPath(league.id, row.manager)}>
        <TeamBadge name={names.get(row.manager)} logo={logos?.[row.manager]} /><span>{names.get(row.manager)}</span>
      </Link></th>
      <td>{row.played}</td>{board > 0 && <td>{points(row.dropped)}</td>}<td>{points(row.total)}</td>
    </tr>)}</tbody>
  </table>;
}

function StandingFigures({ league, board = 0 }) {
  const rows = league.boards[board];
  const line = rows.find(row => row.manager === league.team_id);
  return line && <dl className="league-figures">
    <div><dt>Your rank</dt><dd>{line.rank}</dd></div>
    <div><dt>Your points</dt><dd>{points(line.total)}</dd></div>
    <div><dt>Points behind first</dt><dd>{points(rows[0].total-line.total)}</dd></div>
  </dl>;
}

const tournamentViews = [
  ["scores","Scores"], ["round","Round Room"], ["bingo","Yard Bingo"], ["notebook","Notebook"]
];

function TournamentStandings({ league, event, chooseEvent, logos, view, chooseView }) {
  const base = leaguePath(league.id);
  const result = useLeagueData(event ? base + "/tournaments/" + event.id + "/rosters" : null);
  const data = result.data;
  useTournamentPolling(Boolean(event && !event.final && !data?.final),result.refresh);
  const active = tournamentViews.some(([key]) => key === view) ? view : "scores";
  const [roundVisited,setRoundVisited] = useState(active==="round");
  useEffect(() => {
    if (active==="round") setRoundVisited(true);
  },[active]);
  const teams = data?.revealed ? [...data.teams].sort((a,b) =>
    (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER)) : [];
  const comparePath = (opponent, first, round) => base + "/compare?" + new URLSearchParams({
    season:league.season, event:event.id, ...(opponent == null ? {} : {opponent}),
    ...(first == null ? {} : {first}), ...(round ? {round} : {})
  });
  if (!event) return <p>No tournaments on the league schedule yet.</p>;
  const lineupState = {leagueScores:base + scoresQuery(event.id,league.season)};
  const canBuild = !event.final && event.startsAt &&
    (event.status === "upcoming" && Date.parse(event.startsAt) > Date.now() ||
      event.status === "live" && teams.some(team => team.id === data?.ownTeamId));
  return <>
    <div className="league-standing-options tournament-picker">
      <label>Event<select value={event.id} onChange={e => chooseEvent(e.target.value)}>
        {league.events.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      {data && <small className="tournament-stamp">{data.final ? "Final" : data.revealed && data.round ?
        `Round ${data.round}` : "Before first tee"}</small>}
      <div className="event-actions">
        <Link to={`/research/${event.id}`} state={lineupState}>Research</Link>
        {canBuild && <Link to={`/lineup/${event.id}`} state={lineupState}>
          {event.status === "live" ? "Manage lineup" : "Build lineup"}
        </Link>}
      </div>
    </div>
    <div className="tournament-view-tabs" role="group" aria-label="Tournament views">
      {tournamentViews.map(([key,label]) => <button type="button" key={key} aria-pressed={key===active}
        onClick={() => chooseView(key)}>{label}</button>)}
    </div>
    {!data ? <Loading result={result} /> : <>
      <div className="tournament-scores" hidden={active!=="scores"}>
        {!data.revealed ?
          <p>Standings and roster comparisons open after first tee. <button type="button" onClick={result.refresh}>Check again</button></p> :
          !teams.length ? <p>No lineups submitted for this tournament.</p> :
          <TournamentScorecard key={event.id} data={data} event={event} league={league} teams={teams}
            logos={logos} comparePath={comparePath} refresh={result.refresh} />}
        <BeatTheDrop league={league} event={event} data={data} />
      </div>
      {(active==="round" || roundVisited) && <div hidden={active!=="round"}>
        {data.round>0 ? <RoundRoom visible={active==="round"} data={data} league={league} event={event} /> :
          <p>The Round Room opens after tee times are posted.</p>}
      </div>}
      {active==="bingo" && <YardBingo data={data} />}
      {active==="notebook" && (data.revealed && teams.length ? <div className="tournament-notebook">
        <ChalkMatchup data={data} />
        <BenchReceipts rounds={data.bench} />
        <SundayScenarios key={event.id} data={data} />
        {data.trials && <ScoringTrials key={event.id} data={data} />}
        <ChalkWatch data={data} />
      </div> : <p>Round analysis appears here as lineups and scores are revealed.</p>)}
    </>}
  </>;
}

function TournamentScorecard({ data, event, league, teams, logos, comparePath, refresh }) {
  const [query,setQuery] = useState("");
  const search = useRef(null);
  const own = teams.find(team => team.id===data.ownTeamId);
  const shown = teams.filter(team => team.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const latest = data.scoredRounds-1;
  const benchmark = latest >= 0 && Number.isFinite(own?.total) ?
    teams.find(team => team.id !== own.id && Number.isFinite(team.total)) : null;
  const gap = benchmark ? own.total-benchmark.total : null;
  const margin = gap == null ? "" : gap === 0 ? `Level on points with ${benchmark.name}` :
    `${points(Math.abs(gap))} ${Math.abs(gap) === 1 ? "pt" : "pts"} ${gap > 0 ? "ahead of" : "behind"} ${benchmark.name}`;
  return <>
    {own && <section className="your-card" aria-label="Your tournament card">
      <div className="your-card-team">
        <TeamBadge name={own.name} logo={logos?.[own.id]} />
        <div><small>Your card</small><Link to={teamPath(league.id,own.id)}>{own.name}</Link></div>
      </div>
      <dl>
        <div><dt>Rank</dt><dd>{points(own.rank)}</dd></div>
        {latest>=0 && <div><dt>Round {data.scoredRounds}</dt><dd>{points(own.daily?.[latest])}</dd></div>}
        <div><dt>Total</dt><dd>{points(own.total)}</dd></div>
      </dl>
      {benchmark && <div className="your-card-margin">
        <strong>{margin}</strong>
        <Link to={comparePath(benchmark.id)}>View matchup</Link>
      </div>}
    </section>}
    <div className="league-standing-options scorecard-tools">
      {teams.length>1 && <label>Find a team<input ref={search} type="search" value={query}
        onChange={e => setQuery(e.target.value)} placeholder="Team name" /></label>}
      {teams.length>1 && <Link className="league-compare-action" to={comparePath()}>Compare rosters</Link>}
    </div>
    {latest<0 && <p className="ltg-muted">Waiting for the first round’s scores.</p>}
    {query.trim() && <p className="scorecard-filter-count" role="status">{shown.length} of {teams.length} teams</p>}
    {!shown.length && <p>No teams match that search. <button type="button" onClick={() => {
      setQuery("");
      search.current?.focus();
    }}>Clear search</button></p>}
    <ol className="league-tournament-board" role="list" aria-label="Tournament standings">
      {shown.map(team => {
        const isOwn = team.id === own?.id;
        const canCompare = own && !isOwn;
        return <li key={team.id} data-own={isOwn} data-compare={Boolean(canCompare)}>
          <div className="league-tournament-team">
            <span className="tournament-row-rank" aria-label={team.rank == null ? "Unranked" : `Rank ${team.rank}`}>{points(team.rank)}</span>
            <div><Link className="team-badge-name" to={teamPath(league.id,team.id)}>
              <TeamBadge name={team.name} logo={logos?.[team.id]} /><span>{team.name}</span>
            </Link>{isOwn && <small>Your team</small>}</div>
          </div>
          <strong className="tournament-row-total">{points(team.total)} <small>pts</small></strong>
          <dl className="league-tournament-line">{["R1","R2","R3","R4","Bonus"].map((label,index) =>
            <div key={label} data-current={index===latest || (index===4 && data.final)}>
              <dt>{label}</dt><dd>{points(index===4 ? team.bonus : team.daily?.[index])}</dd>
            </div>)}</dl>
          {canCompare && <Link className="league-compare-action tournament-row-compare" to={comparePath(team.id)}
            aria-label={`Compare with ${team.name}`}>Compare</Link>}
        </li>;
      })}
    </ol>
    <SundayChase data={data} teams={teams} own={own} comparePath={comparePath} />
    <TurningPoint data={data} compare={comparePath} />
    <TournamentPulse data={data} comparePath={comparePath}
      scope={`ltg-checkin:${league.id}:${league.team_id}:${event.id}`} />
    <BeatTheYard data={data} />
    <ScoreCorrections data={data} />
    {data.final && <button className="ltg-compact score-correction-refresh" type="button"
      onClick={refresh}>Check for score corrections</button>}
    <details className="notebook-fold score-field-fold">
      <summary>
        <span className="score-field-caret" aria-hidden="true" />
        <span>Field at a glance</span>
        <small>{teams.length} {teams.length === 1 ? "lineup" : "lineups"}</small>
      </summary>
      {latest >= 0 ? <StatStrip label="League tournament statistics" stats={[
          ["League best",maximum(teams.map(team => team.total).filter(Number.isFinite))],
          ["League average",average(teams.map(team => team.total).filter(Number.isFinite))],
          ...(Number.isFinite(teams[0]?.total) && Number.isFinite(teams[1]?.total) ?
            [["Lead over second",teams[0].total-teams[1].total]] : [])
      ]} /> : <p>Field statistics appear after scores are posted.</p>}
    </details>
  </>;
}

function RoundRoom({ data, league, event, visible }) {
  const [selected,setSelected] = useState(null);
  const last = Math.min(4,data.round);
  const round = selected ?? last;
  return <section className="round-room" aria-label="Round Room">
    <label className="budget-selector">Round to follow<select value={round} onChange={e => setSelected(Number(e.target.value))}>
      {Array.from({length:last},(_,i) => <option key={i} value={i+1}>Round {i+1}</option>)}
    </select></label>
    <RoundActivity key={round} round={round} data={data} league={league} event={event} visible={visible} />
  </section>;
}

function RoundYardage({ path, polling }) {
  const result = useLeagueData(path);
  useTournamentPolling(polling,result.refresh);
  return <YardageBook result={result} save={body => leagueApi(path,{method:"PUT",body})} />;
}

function RoundActivity({ round, data, league, event, visible }) {
  const base = leaguePath(league.id);
  const query = new URLSearchParams({event:event.id,round});
  const roundPath = base + "/tournaments/" + event.id + "/rounds/" + round;
  const callPath = roundPath + "/call";
  const threadPath = base + "/messages?" + query;
  const call = useLeagueData(callPath);
  const thread = useLeagueData(data.revealed ? threadPath : null);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  useTournamentPolling(visible && !data.final,call.refresh);
  useEffect(() => {
    const delay = Date.parse(call.data?.call?.closesAt) - Date.now();
    if (!visible || !call.data?.call?.open || !(delay > 0 && delay < 60000)) return;
    const timer = setTimeout(call.refresh,delay + 500);
    return () => clearTimeout(timer);
  },[call.data,call.refresh,visible]);

  async function vote(player,pair) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await leagueApi(callPath,{method:"PUT",body:{player,pair}});
    } catch (error) {
      setError(error.message);
    } finally {
      call.refresh();
      setPending(false);
    }
  }
  return <>
    <div className="round-room-tools">
      <MakeTheCall result={call} pending={pending} error={error} onVote={vote} />
      <Panel title="Yardage Book">
        <RoundYardage path={roundPath+"/yardage"} polling={visible && !data.final} />
      </Panel>
    </div>
    {data.revealed ? <LeagueMessages result={thread} heading={`Round ${round} Thread`}
      notice={roundLead(data.teams,round)}
      teamPath={id => teamPath(league.id,id)} loadOlder={before => leagueApi(threadPath + "&before=" + encodeURIComponent(before))}
      publish={body => leagueApi(threadPath,{method:"POST",body})} /> : <p>Round threads open when the tournament tees off.</p>}
  </>;
}

function LeagueStandingTabs({ league, logos, params, setParams }) {
  const tabId = useId();
  const active = standingsTabs.find(tab => tab.toLowerCase() === params.get("standings")) ?? standingsTabs[0];
  const event = standingsEvent(league.events,params.get("event"));
  const requestedSegment = Number(params.get("segment"));
  const segment = [1,2,3].includes(requestedSegment) ? requestedSegment : event?.segment ?? 1;
  const board = active === "Season" ? 0 : segment;
  function change(key,value) {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.set(key,value);
      return next;
    });
  }
  return <>
    <div className="league-standing-tabs" role="tablist" aria-label="Standings period">
      {standingsTabs.map((tab,index) => <button key={tab} type="button" role="tab" id={tabId+tab}
        aria-selected={active === tab} aria-controls={tabId+"panel"} tabIndex={active === tab ? 0 : -1}
        onClick={() => change("standings",tab.toLowerCase())}
        onKeyDown={e => {
          const targets = {ArrowLeft:(index+2)%3,ArrowRight:(index+1)%3,Home:0,End:2};
          const target = targets[e.key];
          if (target == null) return;
          e.preventDefault();
          const next = e.currentTarget.parentElement.children[target];
          next.click();
          next.focus();
        }}>{tab}</button>)}
    </div>
    <div role="tabpanel" id={tabId+"panel"} aria-labelledby={tabId+active} tabIndex={0}>
      {active === "Tournament" ? <TournamentStandings key={event?.id} league={league} event={event}
        chooseEvent={value => change("event",value)} logos={logos}
        view={params.get("view")} chooseView={value => change("view",value)} /> : <>
        {active === "Segment" && <div className="league-standing-options">
          <label>Segment<select value={segment} onChange={e => change("segment",e.target.value)}>
            {[1,2,3].map(n => <option key={n} value={n}>Segment {n}</option>)}
          </select></label>
        </div>}
        <StandingFigures league={league} board={board} />
        <Standings league={league} board={board} logos={logos} />
        {active === "Segment" && <SegmentScorecard key={segment} rows={league.boards[segment]}
          teams={league.teams} ownTeamId={league.team_id} />}
      </>}
    </div>
  </>;
}

function LeagueOverview({ league, params, setParams }) {
  const {data:badges} = useLeagueData(league.teams.some(team => team.has_logo) ? leaguePath(league.id) + "/team-logos" : null);
  const next = league.events.find(event => !event.final && event.status === "live") ||
    league.events.find(event => event.status === "upcoming" && (event.startsAt === null || Date.parse(event.startsAt) > Date.now()));
  const live = next?.status === "live";
  const checkIn = useLeagueData(next?.startsAt ? "/team/"+next.id+"/cut-check" : null);
  useTournamentPolling(Boolean(next?.startsAt),checkIn.refresh);
  const latest = league.events.filter(event => event.final).at(-1);
  const featured = next ?? latest;
  const eventView = key => scoresQuery(featured.id,league.season,key);
  const lineupState = featured ? {leagueScores:leaguePath(league.id)+eventView("scores")} : undefined;
  return <>
    {featured && <section className="league-week" aria-label={live ? "Tournament in progress" : next ? "Next tournament" : "Last tournament"}>
      <div className="league-week-title">
        <p>{live ? "On the course" : next ? "Next on the tee" : "Last on the card"}</p>
        <h2>{featured.name}</h2>
        {next && !live && <p>{next.startsAt ? <>First tee <time dateTime={next.startsAt}>
          {new Date(next.startsAt).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}
        </time></> : "Tee times pending"}</p>}
      </div>
      <div className="league-week-actions">
        {live || !next ? <>
          <Link className="week-primary" to={eventView("scores")}>{live ? "Check scores" : "See results"}</Link>
          <Link state={lineupState} to={live && next.startsAt ? "/lineup/"+next.id : eventView("notebook")}>
            {live && next.startsAt ? "Manage lineup" : "Open notebook"}
          </Link>
        </> : <>
          <Link className="week-primary" state={lineupState} to={(next.startsAt ? "/lineup/" : "/research/")+next.id}>
            {next.startsAt ? "Build lineup" : "Research tournament"}
          </Link>
          {next.startsAt && <Link to={eventView("round")}>Open Round Room</Link>}
        </>}
      </div>
    </section>}
    {next && <MyTeeSheet sheet={checkIn.data?.teeSheet} now={Date.now()} lineupPath={`/lineup/${next.id}`} lineupState={lineupState} />}
    {live && <FridayCutCheck report={checkIn.data?.cutCheck} now={Date.now()}
      lineupPath={`/lineup/${next.id}#friday-cut-check`} lineupState={lineupState} />}
    {!featured && league.has_practice && <section className="league-week" aria-label="Practice replay">
      <div className="league-week-title">
        <p>Warm-up round</p>
        <h2>Practice at Augusta</h2>
        <p>Build a lineup and replay the 2026 Masters against 11 sample teams.</p>
      </div>
      <div className="league-week-actions">
        <Link className="week-primary" to={leaguePath(league.id)+"/practice"}>Play practice replay</Link>
      </div>
    </section>}
    <div className="league-overview">
      <Panel title="League standings" id="league-standings">
        <LeagueStandingTabs league={league} logos={badges?.logos} params={params} setParams={setParams} />
      </Panel>
      <div className="league-side">
        <Panel title="From the commissioner">
          <p className="league-announcement">{league.announcement || "Nothing pinned to the board yet."}</p>
        </Panel>
        {featured && league.has_practice && <Panel title="Practice replay">
          <p>Take a practice lap at Augusta. Build a lineup and replay the 2026 Masters against 11 sample teams.</p>
          <Link className="practice-link" to={leaguePath(league.id) + "/practice"}>Play the practice tournament</Link>
        </Panel>}
        <GolfNews />
      </div>
    </div>
  </>;
}

export function LeagueHome() {
  const navigate = useNavigate();
  async function signOut() {
    const token = localStorage.getItem("ltg_session");
    localStorage.removeItem("ltg_session");
    const response = await fetch(API_BASE + "/api/auth/logout", {
      method:"POST", headers:{Authorization:"Bearer " + token}
    }).then(res => res.ok ? res.json() : null).catch(() => null);
    navigate(response?.redirectToLogin ? "/auth/login" : "/tournaments", {replace:true});
  }
  const { leagueId } = useParams();
  const [params,setParams] = useSearchParams();
  const season = params.get("season");
  const base = leaguePath(leagueId);
  const result = useLeagueData(base + (season ? "?season=" + encodeURIComponent(season) : ""));
  const league = result.data;
  const messagesPath = base + "/messages";
  const messages = useLeagueData(league ? messagesPath : null);
  const latest = league?.events.filter(event => event.final).at(-1);
  const report = useLeagueData(latest ? base + "/tournaments/" + latest.id + "/rosters" : null);
  const history = useLeagueData(league?.has_history ? base + "/history" : null);
  const archive = history.data?.archive;
  const hasCharts = !!(archive?.salmonHallOfFame.length || archive?.powerRanking ||
    archive?.teams.some(row => row.active && Number.isFinite(row.lastTournamentWin)));
  return <Frame title={league?.name || "League"} home navigation={league && <>
    <Link to={teamPath(leagueId,league.team_id)}>My team</Link>
    <a href="#league-standings">Standings</a>
    <a href="#message-board">Messages</a>
    <details className="clubhouse-nav" onClick={e => {
      if (e.target.closest("a")) e.currentTarget.open = false;
    }} onKeyDown={e => {
      if (e.key === "Escape" && e.currentTarget.open) {
        e.currentTarget.open = false;
        e.currentTarget.querySelector("summary").focus();
      }
    }}>
      <summary>Clubhouse</summary>
      <div className="clubhouse-links">
        <section aria-label="Play">
          <strong>Play</strong>
          <a href="#league-schedule">League schedule</a>
          <Link to="/tournaments">All tournaments</Link>
          {league.season != null && <a href="#league-toolkit">Start Budget &amp; Cup</a>}
        </section>
        {(league.has_history || report.data?.teams.some(team => team.rank === 1)) && <section aria-label="Records">
          <strong>Records</strong>
          {hasCharts && <a href="#league-stats">League stats</a>}
          {league.has_history && <Link to={base+"/history"}>Lumber History</Link>}
          {report.data?.revealed && report.data.teams.some(team => team.rank === 1) && <a href="#lumber-report">Lumber Report</a>}
        </section>}
        <section aria-label="League">
          <strong>League</strong>
          <Link to={base+"/rules"}>Rules</Link>
          <Link to={base+"/finance"}>Finance</Link>
          {league.commissioner && <Link to={base+"/settings"}>Commissioner settings</Link>}
        </section>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    </details>
  </>}>
    {!league ? <Loading result={result} /> : <>
      {league.seasons.length > 1 && <label className="league-season">Season <select value={league.season} onChange={e =>
        setParams({season:e.target.value, ...(params.has("standings") ? {standings:params.get("standings")} : {})})}>
        {league.seasons.map(year => <option key={year}>{year}</option>)}
      </select></label>}
      <LeagueOverview key={league.season} league={league} params={params} setParams={setParams} />
      {league.season != null && <LeagueToolkit key={"toolkit-" + league.season} league={league} base={base} />}
      <ThisWeek events={league.events} archive={archive} base={base} />
      {hasCharts && <section id="league-stats" aria-labelledby="league-stats-title">
        <h2 id="league-stats-title">League stats</h2>
        <CareerCharts archive={archive} base={base} Panel={Panel} />
      </section>}
      {latest && <LumberReport data={report.data} event={{...latest,season:league.season}} base={base}
        turkeyWatch={league.turkeyWatch} />}
      <LeagueMessages key={league.id} result={messages} teamPath={id => teamPath(league.id,id)}
        loadOlder={before => leagueApi(messagesPath + "?before=" + encodeURIComponent(before))}
        publish={body => leagueApi(messagesPath,{method:"POST",body})} />
      <div className="league-overview league-secondary">
        <Panel title="League schedule" id="league-schedule">
          {league.events.length ? <ul className="league-list">{league.events.map(event => <li key={event.id}>
            <Link to={base + scoresQuery(event.id,league.season)}>{event.name}</Link>
            <small>{[formatEventDate(event.startsAt),`Segment ${event.segment}`,event.final ? "Final" :
              event.status === "live" ? "Live" : ""].filter(Boolean).join(" · ")}</small>
          </li>)}</ul> : <p>Your commissioner can add tournaments once they’re available.</p>}
        </Panel>
        <Panel title="Teams">
          <ul className="league-list">{league.teams.map(team => <li key={team.id}>
            <Link to={teamPath(league.id, team.id)}>{team.team_name}</Link>
            {team.commissioner && <small>Commissioner</small>}
          </li>)}</ul>
          {league.archiveTeams?.length > 0 && <>
            <h3>Historical teams to invite</h3>
            <ul className="league-list">{league.archiveTeams.map(row => <li key={row.record}>
              <Link to={base + "/history/teams/" + row.record}>{row.team}</Link>
              <small>{row.manager} · Not joined</small>
            </li>)}</ul>
          </>}
        </Panel>
      </div>
    </>}
  </Frame>;
}

function LeagueToolkit({ league, base }) {
  const upcoming = league.events.find(event => !event.final && (event.status === "upcoming" || event.status === "live"));
  const [segment,setSegment] = useState(upcoming?.segment ?? league.events.at(-1)?.segment ?? 1);
  const [budgetOpen,setBudgetOpen] = useState(false);
  const [cupOpen,setCupOpen] = useState(false);
  const [pending,setPending] = useState(false);
  const [notice,setNotice] = useState(null);
  const budgetPath = base + "/start-budget?season=" + league.season + "&segment=" + segment;
  const cupPath = base + "/cup";
  const budget = useLeagueData(budgetOpen ? budgetPath : null);
  const cup = useLeagueData(cupOpen ? cupPath + "?season=" + league.season : null);
  async function changeCup(suffix,method,fields) {
    if (pending) return;
    setPending(true);
    setNotice(null);
    try {
      await leagueApi(cupPath + suffix,{method,body:{season:league.season,...fields}});
      cup.refresh();
    } catch (error) {
      setNotice({error:true,text:error.message});
    } finally {
      setPending(false);
    }
  }
  return <section id="league-toolkit" className="league-toolkit" aria-label="League tools">
    <details className="notebook-fold" onToggle={e => setBudgetOpen(e.currentTarget.open)}>
      <summary>Start Budget</summary>
      {budgetOpen && <>
        <label className="budget-selector">Starts by segment<select value={segment} onChange={e => setSegment(Number(e.target.value))}>
          {[1,2,3].map(value => <option value={value} key={value}>Segment {value}</option>)}
        </select></label>
        {budget.data ? <StartBudget key={segment} budget={budget.data} segment={segment} /> : <Loading result={budget} />}
      </>}
    </details>
    <details className="notebook-fold" onToggle={e => setCupOpen(e.currentTarget.open)}>
      <summary>Commissioner’s Cup</summary>
      {cupOpen && (cup.data ? <CupCard data={cup.data} league={league} notice={notice} pending={pending}
        onCreate={(semifinal,final) => changeCup("","POST",{semifinal,final})}
        onEntry={join => changeCup("/entry","PUT",{join})} /> : <Loading result={cup} />)}
    </details>
  </section>;
}

function RecordNavigation({ base, current }) {
  return <>
    <Link to={base}>League home</Link>
    <Link to={base + "/history"} aria-current={current === "history" ? "page" : undefined}>Lumber History</Link>
    <Link to={base + "/finance"} aria-current={current === "finance" ? "page" : undefined}>Finance</Link>
    <Link to={base + "/rules"} aria-current={current === "rules" ? "page" : undefined}>Rules</Link>
  </>;
}

export function LeagueRules() {
  const { leagueId } = useParams();
  const base = leaguePath(leagueId);
  const result = useLeagueData(base);
  return <Frame title="Rules" navigation={result.data && <RecordNavigation base={base} current="rules" />}>
    {result.data ? <GameRules league={result.data} /> : <Loading result={result} />}
  </Frame>;
}

export function LeaguePractice() {
  const { leagueId } = useParams();
  const base = leaguePath(leagueId);
  const path = base + "/practice";
  const result = useLeagueData(path);
  const {data:badges} = useLeagueData(result.data ? base + "/team-logos" : null);
  return <Frame title="Practice tournament" navigation={<><Link to={base}>League home</Link>
    <Link to={base + "/rules"}>Rules</Link></>}>
    {result.data ? <PracticeReplay initial={result.data} leaguePath={base} ownLogo={badges?.logos?.[badges.ownTeamId]}
      save={body => leagueApi(path + "/lineup", {method:"PUT",body})}
      advance={body => leagueApi(path + "/round", {method:"POST",body})}
      reset={body => leagueApi(path + "/reset", {method:"POST",body})} /> : <Loading result={result} />}
  </Frame>;
}

export function LeagueCompare() {
  const { leagueId } = useParams();
  const [params,setParams] = useSearchParams();
  const base = leaguePath(leagueId);
  const season = params.get("season");
  const leagueResult = useLeagueData(base + (season ? "?season=" + encodeURIComponent(season) : ""));
  const league = leagueResult.data;
  const {data:badges} = useLeagueData(league?.teams.some(team => team.has_logo) ? base + "/team-logos" : null);
  const requested = params.get("event");
  const event = league && standingsEvent(league.events,requested);
  const result = useLeagueData(event ? base + "/tournaments/" + event.id + "/rosters" : null);
  const data = result.data;

  const returnPath = base + scoresQuery(event?.id,season ?? league?.season);
  function updateMatchup(key,value) {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.set("event",event.id);
      if (value == null) next.delete(key);
      else next.set(key,value);
      return next;
    }, {replace:true});
  }
  return <Frame title="Compare rosters" navigation={<Link to={returnPath}>League home</Link>}>
    {!league ? <Loading result={leagueResult} /> : <>
      <div className="compare-controls">
        {league.seasons.length > 1 && <label>Season<select aria-label="Season" value={league.season} onChange={e => setParams({season:e.target.value})}>
          {league.seasons.map(year => <option key={year}>{year}</option>)}
        </select></label>}
        {event && <label>Tournament<select aria-label="Tournament" value={event.id} onChange={e =>
          setParams({event:e.target.value,...(season ? {season} : {})})}>
          {league.events.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select></label>}
      </div>
      {!event ? <p>League roster comparisons appear after first tee. {league.has_practice &&
        <Link to={base + "/practice"}>Try it in practice</Link>}</p> :
        !data ? <Loading result={result} /> : !data.revealed ?
          <p>Rosters for {data.name} are revealed after first tee. <button type="button" onClick={result.refresh}>Check again</button></p> :
          <RosterComparison teams={data.teams} ownTeamId={data.ownTeamId} key={event.id}
            logos={badges?.logos} showHeading={false}
            firstTeam={params.get("first") ?? ""} roundFocus={Number(params.get("round"))}
            rivalry={(left,right) => <LeagueRivalry key={left.id + "-" + right.id}
              leftPath={teamPath(leagueId,left.id)} rightPath={teamPath(leagueId,right.id)} />}
            opponentId={params.get("opponent") ?? ""} setOpponentId={opponent => updateMatchup("opponent",opponent)}
            onViewChange={updateMatchup}
            note={`Round ${data.final ? data.scoredRounds : data.round} lineup` +
              (data.final ? " · Final points" : data.scoredRounds ? ` · Points through round ${data.scoredRounds}` : " · No points posted yet")} />}
    </>}
  </Frame>;
}

function LeagueRivalry({ leftPath, rightPath }) {
  const [open,setOpen] = useState(false);
  const left = useLeagueData(open ? leftPath : null);
  const right = useLeagueData(open ? rightPath : null);
  return <details className="notebook-fold" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Rivalry Card</summary>
    {open && (!left.data ? <Loading result={left} /> : !right.data ? <Loading result={right} /> :
      <RivalryResults left={left.data} right={right.data} />)}
  </details>;
}

export function LeagueHistory() {
  const { leagueId } = useParams();
  const base = leaguePath(leagueId);
  const result = useLeagueData(base + "/history");
  return <Frame title="Lumber History" navigation={result.data && <RecordNavigation base={base} current="history" />}>
    {!result.data ? <Loading result={result} /> : result.data.archive ?
      <CareerArchive archive={result.data.archive} base={base} Panel={Panel} /> : <p>No history has been imported.</p>}
  </Frame>;
}

export function ArchivedLeagueTeam() {
  const { leagueId, record } = useParams();
  const base = leaguePath(leagueId);
  const result = useLeagueData(base + "/history");
  const archive = result.data?.archive;
  const career = /^\d+$/.test(record) ? archive?.teams[Number(record)-1] : null;
  const historicalResults = archive?.results?.filter(row => row.winner === career?.manager);
  const longest = archive?.teams.filter(row => row.active && Number.isFinite(row.lastTournamentWin))
    .sort((a,b) => b.lastTournamentWin-a.lastTournamentWin || a.team.localeCompare(b.team))[0];
  return <Frame title={career?.team || "Historical team"} navigation={result.data && <RecordNavigation base={base} />}>
    {!result.data ? <Loading result={result} /> : career ? <>
      <Panel title="Career record">
        <p className="ltg-muted">{career.manager} · Excel snapshot from {archive.snapshotDate}</p>
        {career.memberId && <p><Link to={teamPath(leagueId, career.memberId)}>Current team page</Link></p>}
        <CareerStats career={career} />
        <SalmonWatch career={career} longest={longest} />
      </Panel>
      {historicalResults?.length > 0 && <ArchivedResults results={historicalResults} Panel={Panel} />}
    </> : <p>This historical team is unavailable.</p>}
  </Frame>;
}

export function LeagueFinance() {
  const { leagueId } = useParams();
  const base = leaguePath(leagueId);
  const result = useLeagueData(base + "/finance");
  return <Frame title="Finance" navigation={result.data && <RecordNavigation base={base} current="finance" />}>
    {result.data ? <FinanceBoard finance={result.data} Panel={Panel} /> : <Loading result={result} />}
  </Frame>;
}

function SettingsForm({ data, base, refresh }) {
  const action = useAction();
  const [params] = useSearchParams();
  const finance = useLeagueData(data.teams ? base + "/finance" : null);
  function submit(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const body = { announcement: fields.get("announcement"),
      invitations_open: fields.has("invitations_open") };
    action.run(() => leagueApi(base + "/settings", { method:"PATCH", body }), "Settings saved.");
  }
  function invite(e) {
    e.preventDefault();
    const form = e.currentTarget;
    action.run(() => leagueApi(base + "/invitations", { method:"POST",
      body:{email:new FormData(form).get("email")} })).then(result => {
      if (result) { form.reset(); refresh(); }
    });
  }
  function update(path, options) {
    action.run(() => leagueApi(path, options)).then(result => { if (result) refresh(); });
  }
  function connectOneDrive() {
    action.run(async () => {
      const {url} = await leagueApi(base + "/onedrive/connect", {method:"POST"});
      const target = new URL(url);
      if (target.origin !== "https://login.microsoftonline.com") throw new Error("Microsoft sign-in is unavailable.");
      window.location.assign(target.href);
    });
  }
  const drive = data.oneDrive;
  return <>
    <nav className="rules-topics" aria-label="Commissioner tasks">
      <a href="#league-details">Details</a><a href="#league-invites">Invitations</a>
      <a href="#league-tournaments">Tournaments</a>
      {drive && <a href="#league-sync">OneDrive</a>}
      {data.teams && <a href="#league-history-import">History import</a>}
      {finance.data && <a href="#league-finance-settings">Finance</a>}
    </nav>
    {action.notice}
    <Panel title="League details" id="league-details">
      <form className="league-form" onSubmit={submit}>
        <label>Announcement<textarea name="announcement" defaultValue={data.announcement} maxLength={500} rows={4} /></label>
        <label className="league-check"><input type="checkbox" name="invitations_open" defaultChecked={data.invitations_open} /> Allow managers to accept invitations</label>
        <button className="league-primary" disabled={action.busy}>Save settings</button>
      </form>
    </Panel>
    <Panel title="Invitations" id="league-invites">
      <p>Invited managers can accept from My Leagues when they sign in. Share the site link with them privately.</p>
      <form className="league-form" onSubmit={invite}>
        <label>Manager email<input type="email" name="email" required /></label>
        <button disabled={action.busy}>Add invitation</button>
      </form>
      {data.invitations.length > 0 && <ul className="league-list">{data.invitations.map(invite => <li key={invite.id}>
        <span>{invite.email}</span>
        <button disabled={action.busy} onClick={() => update(base + "/invitations/" + invite.id, {method:"DELETE"})}>Revoke</button>
      </li>)}</ul>}
    </Panel>
    {drive && <Panel title="OneDrive career sync" id="league-sync">
      {params.get("onedrive") === "failed" && <p role="alert">OneDrive could not connect. Select the account with Lumber Yard.xlsx and try again.</p>}
      {drive.error && <p role="status">{drive.error}</p>}
      {drive.checkedAt && <p>Last checked {new Date(drive.checkedAt).toLocaleString()}</p>}
      {drive.syncedAt && <p>Last successful import {new Date(drive.syncedAt).toLocaleString()}</p>}
      {drive.status === "connected" || drive.status === "retry" ? <p>Connected to Lumber Yard.xlsx. Saved results refresh league history and team stats.</p> :
        <p>Sign in with the personal Microsoft account that owns Lumber Yard.xlsx.</p>}
      <div className="archive-controls">
        <button type="button" disabled={action.busy} onClick={connectOneDrive}>
          {drive.status === "disconnected" ? "Connect OneDrive" : "Reconnect OneDrive"}
        </button>
        {["connected","retry"].includes(drive.status) &&
          <button type="button" disabled={action.busy} onClick={() => update(base + "/onedrive/refresh",{method:"POST"})}>Check for updates</button>}
      </div>
    </Panel>}
    {data.teams && <Panel title="Lumber History import" id="league-history-import">
      <ArchiveImport teams={data.teams} save={async body => {
        await leagueApi(base + "/history", {method:"PUT",body});
        finance.refresh();
      }} />
    </Panel>}
    {finance.data && <FinanceSettings finance={finance.data} Panel={Panel} update={(path,body) =>
      leagueApi(base + "/finance" + path, {method:"PATCH",body})} />}
    <Panel title="League tournaments" id="league-tournaments">
      <p>Choose from available tournaments. Each selection locks at first tee.</p>
      {!data.events.length ? <p>No tournaments are available to select yet.</p> : <ul className="league-list">{data.events.map(event => <li key={event.id}>
        <div>{event.name}<small>{event.season} · Segment {event.segment}</small></div>
        <button aria-pressed={event.selected} disabled={action.busy || !event.editable}
          aria-label={(event.selected ? "Remove " : "Add ") + event.name}
          onClick={() => update(base + "/tournaments/" + event.id, {method:"PATCH",body:{enabled:!event.selected}})}>
          {event.editable ? (event.selected ? "Included" : "Add") : "Locked"}
        </button>
      </li>)}</ul>}
    </Panel>
  </>;
}

export function LeagueSettings() {
  const { leagueId } = useParams();
  const base = leaguePath(leagueId);
  const result = useLeagueData(base + "/settings");
  return <Frame title="Commissioner settings" navigation={<Link to={base}>League home</Link>}>
    {!result.data ? <Loading result={result} /> : <SettingsForm data={result.data} base={base} refresh={result.refresh} />}
  </Frame>;
}

function golferTotals(entries) {
  const history = new Map();
  for (const entry of entries) {
    const names = new Map(entry.roster.map(golfer => [golfer.id, golfer.name]));
    for (const result of entry.golferResults) {
      if (!history.has(result.id)) history.set(result.id, {
        id:result.id, name:names.get(result.id), rostered:0, started:0, captain:0, points:0, extra:0, bonus:0, events:[]
      });
      const golfer = history.get(result.id);
      golfer.rostered++;
      golfer.started += Number(result.started);
      golfer.captain += Number(result.captain);
      golfer.points += result.points;
      golfer.extra += result.captainExtra;
      golfer.bonus += result.finishBonus ?? 0;
      golfer.events.push({ ...result, eventId:entry.id, name:entry.name, season:entry.season, segment:entry.segment });
    }
  }
  return [...history.values()].sort((a,b) => b.points - a.points || a.name.localeCompare(b.name));
}

function GolferHistory({ entries }) {
  const [query,setQuery] = useState("");
  const [sort,setSort] = useState("points");
  const all = golferTotals(entries);
  const golfers = all.filter(golfer => golfer.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => b[sort]-a[sort] || a.name.localeCompare(b.name));
  return <Panel title="Golfer history">
    <p className="ltg-muted">Finalized tournaments in this league. Points include any captain boost.</p>
    {all.length > 0 && <div className="board-controls">
      <label>Search team golfers<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Sort golfers<select value={sort} onChange={e => setSort(e.target.value)}>
        <option value="points">Points</option><option value="started">Events started</option>
        <option value="captain">Captain picks</option><option value="extra">Captain extra</option>
      </select></label>
    </div>}
    {!golfers.length ? <p>{all.length ? "No golfers match your search." : "Golfer totals appear after your first finalized event."}</p> :
      <div className="golfer-history">{golfers.map(golfer => <details key={golfer.id}>
        <summary><strong>{golfer.name}</strong><span>{points(golfer.points)} pts</span></summary>
        <dl className="league-figures golfer-figures">
          <div><dt>Rostered</dt><dd>{golfer.rostered}</dd></div>
          <div><dt>Started</dt><dd>{golfer.started}</dd></div>
          <div><dt>Captain</dt><dd>{golfer.captain}</dd></div>
          <div><dt>Captain extra</dt><dd>{points(golfer.extra)}</dd></div>
          <div><dt>Finish bonus</dt><dd>{points(golfer.bonus)}</dd></div>
          <div><dt>Points per start</dt><dd>{points(golfer.started ? golfer.points/golfer.started : null)}</dd></div>
        </dl>
        <GolferEvents events={golfer.events} />
      </details>)}</div>}
  </Panel>;
}

function TeamDetail({ team, base, path, refresh }) {
  const [year, setYear] = useState("");
  const [segment, setSegment] = useState("");
  const action = useAction();
  const seasons = [...new Set(team.entries.map(entry => entry.season))];
  const entries = team.entries.filter(entry =>
    (!year || String(entry.season) === year) && (!segment || String(entry.segment) === segment));
  const finalized = entries.filter(entry => entry.final && Number.isFinite(entry.points));
  const scores = finalized.map(entry => entry.points);
  const golferResults = finalized.flatMap(entry => entry.golferResults);
  const best = finalized.find(entry => entry.points === maximum(scores));
  function rename(e) {
    e.preventDefault();
    const body = {name:new FormData(e.currentTarget).get("name")};
    action.run(() => leagueApi(path, {method:"PATCH",body})).then(result => { if (result) refresh(); });
  }
  return <>
    {seasons.length > 1 && <label className="league-season">Season <select value={year} onChange={e => setYear(e.target.value)}>
      <option value="">All seasons</option>{seasons.map(season => <option key={season}>{season}</option>)}
    </select></label>}
    {team.entries.length > 0 && <label className="league-season">Segment <select aria-label="Segment" value={segment} onChange={e => setSegment(e.target.value)}>
      <option value="">All segments</option>
      {boardNames.slice(1).map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
    </select></label>}
    <Panel title="Tournament history" id="team-tournaments">
      {entries.length ? <div className="golfer-history">{entries.map(entry => {
        const golferScores = new Map(entry.golferResults.map(score => [score.id,score]));
        const leagueScores = base + scoresQuery(entry.id,entry.season);
        return <details key={entry.id}>
          <summary><strong>{entry.name}</strong><span>{entry.final ? points(entry.points) + " pts" : "Pending"}</span></summary>
          <p>Segment {entry.segment}{entry.captain ? " · Captain: " + entry.captain : ""}</p>
          <ul className="league-list">{entry.roster.map(golfer => {
            const score = golferScores.get(golfer.id);
            return <li key={golfer.id}><div>{golfer.name}
              <small>Tier {golfer.tier}{score && (score.started ? " · Started" : " · Bench")}</small>
            </div>{score && <strong>{points(score.points)} pts</strong>}</li>;
          })}</ul>
          <div className="event-actions">
            <Link to={leagueScores}>League scores</Link>
            {!entry.final && team.own && <Link to={`/lineup/${entry.id}`} state={{leagueScores}}>View my lineup</Link>}
            <Link to={base + "/compare?" + new URLSearchParams({event:entry.id,season:entry.season,
              ...(team.own ? {} : {opponent:team.id})})}>Compare rosters</Link>
          </div>
        </details>;
      })}</div> : <p>{team.entries.length ? "No lineups match these filters." :
        team.own ? "No saved lineups in your league’s events yet." : "Other teams’ picks appear after first tee."}</p>}
    </Panel>
    {entries.length > 0 && <Panel title="Team performance">
      <StatStrip label="Team tournament statistics" stats={[
        ["Finalized events",scores.length],["Pending lineups",entries.length-scores.length],
        ...(scores.length ? [["Total points",sum(scores)],["Points per event",average(scores)],["Best event",best.points,best.name],
          ["Unique golfers",new Set(golferResults.map(result => result.id)).size],
          ["Captain extra",sum(golferResults.map(result => result.captainExtra ?? 0))],
          ["Finish bonus",sum(golferResults.map(result => result.finishBonus ?? 0))]] : [])
      ]} />
    </Panel>}
    <GolferHistory entries={entries} />
    {team.career && <Panel title="Career record">
      <p className="ltg-muted">Lumber History · Excel snapshot from {team.career.snapshotDate}</p>
      <CareerStats career={team.career} />
      <SalmonWatch career={team.career} longest={team.longestActiveDrought} />
    </Panel>}
    {team.historicalResults?.length > 0 && <ArchivedResults results={team.historicalResults} Panel={Panel} />}
    {team.own && <Panel title="Team settings" id="team-settings">
      <form className="league-form league-rename" onSubmit={rename}>
        <label>Team name<input name="name" defaultValue={team.name} maxLength={50} required /></label>
        <button disabled={action.busy}>Rename team</button>{action.notice}
      </form>
      <TeamLogoEditor save={async logo => {
        await leagueApi(path + "/logo",{method:"PUT",body:{logo}});
        refresh();
      }} />
    </Panel>}
  </>;
}

export function LeagueTeam() {
  const { leagueId, teamId } = useParams();
  const path = teamPath(leagueId, teamId);
  const result = useLeagueData(path);
  const base = leaguePath(leagueId);
  return <Frame title={result.data?.name || "Team"} logo={result.data?.logo} navigation={<>
    <Link to={base}>League home</Link>
    {result.data?.hasHistory && <Link to={base + "/history"}>Lumber History</Link>}
    {result.data?.own && <a href="#team-settings">Team settings</a>}
  </>}>
    {!result.data ? <Loading result={result} /> : <TeamDetail team={result.data} base={base} path={path} refresh={result.refresh} />}
  </Frame>;
}
