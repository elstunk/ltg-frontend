import React from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigationType,
  useParams,
  useNavigate,

} from "react-router-dom";

import "./index.css";
import Login from "./pages/auth/Login.jsx";

// External pages as separate files
import ResearchPage from "./pages/research/ResearchPage.jsx";
import Season from "./pages/Season.jsx";
import LineupBuilder from "./pages/lineup/LineupBuilder.jsx";
import Leaderboard from "./pages/leaderboard/Leaderboard.jsx";

import { API_BASE, tournamentsFrom } from "./lib/tournaments.js";
import { signInDestination } from "./lib/sign-in.js";

import { ArchivedLeagueTeam, LeagueCompare, LeagueFinance, LeagueHistory, LeagueHome, LeaguePractice, LeagueRules, LeagueSettings, LeagueTeam, LeaguesPage }
  from "./pages/leagues/LeaguePages.jsx";
import RulesPage from "./pages/RulesPage.jsx";
import StatStrip from "./pages/StatStrip.jsx";
import GolfNews from "./pages/GolfNews.jsx";
import PageHeader, { formatEventDate } from "./pages/PageHeader.jsx";

/* ----------------------------------------------------
 * HomePage  (Featured card + tournament picker + grid)
 * ---------------------------------------------------- */
function HomePage() {
  const nav = useNavigate();
  const [signedIn, setSignedIn] = React.useState(false);
  React.useEffect(() => {
    const token = localStorage.getItem("ltg_session");
    const controller = new AbortController();
    fetch(`${API_BASE}/api/me`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: controller.signal
    }).then(res => {
      if (controller.signal.aborted) return;
      if (res.status === 401) localStorage.removeItem("ltg_session");
      setSignedIn(res.ok);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  async function logout() {
    const token = localStorage.getItem("ltg_session");
    localStorage.removeItem("ltg_session");
    setSignedIn(false);
    const res = await fetch(`${API_BASE}/api/auth/logout`, {
      method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}
    }).catch(() => null);
    if (!res?.ok) {
      setErr("Signed out here. Server logout could not be confirmed.");
      return;
    }
    const result = await res.json().catch(() => null);
    if (result?.redirectToLogin) nav("/auth/login", { replace: true });
  }

  const [id, setId] = React.useState("");
  const [list, setList] = React.useState([]);
  const [featured, setFeatured] = React.useState(null);
  const [err, setErr] = React.useState("");
  const [loadError, setLoadError] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [attempt, setAttempt] = React.useState(0);
  const [query,setQuery] = React.useState("");
  const eventSearch = React.useRef(null);
  const [eventStatus,setEventStatus] = React.useState("");
  const [page,setPage] = React.useState(0);
  const pageSize = 12;
  const shown = list.filter(event => (!eventStatus || event.status === eventStatus) &&
    `${event.name} ${event.tour} ${event.date}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pageIndex = Math.min(page,Math.max(0,Math.ceil(shown.length / pageSize) - 1));

  React.useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setLoadError("Tournament request timed out. Please try again.");
      setLoading(false);
    }, 60000);
    setLoading(true);
    setLoadError("");
    setList([]);
    setFeatured(null);
    fetch(`${API_BASE}/api/tournaments`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        const tournaments = tournamentsFrom(data);
        if (controller.signal.aborted) return;
        setList(tournaments);
        setFeatured(tournaments.find(t => t.status === "live") ?? tournaments.find(t => t.featured) ??
          tournaments.find(t => t.status === "upcoming") ?? tournaments[0] ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("Unable to load tournaments. Please try again.");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function go(e) {
    e.preventDefault();
    const val = id.trim();
    if (!val || val === "." || val === "..") return setErr("Enter a tournament ID");
    setErr("");
    nav(`/research/${encodeURIComponent(val)}`);
  }

  const featuredPath = featured && encodeURIComponent(featured.id);
  return <main className="ltg-page yard-home">
    <PageHeader title="Tournaments" home navigationLabel="The Lumber Yard" navigation={<>
      <Link to="/leagues">League home</Link>
      <Link to="/season">Season standings</Link>
      <Link to="/rules">Rules</Link>
      {signedIn ? <button type="button" onClick={logout}>Sign out</button> : <Link to="/auth/login">Sign in</Link>}
    </>} />
    {featured && <section className="directory-feature league-tournament-callout" aria-label="Featured tournament">
      <div>
        <p className="ltg-muted">{featured.status === "live" ? "In progress" :
          featured.status === "upcoming" ? "On the tee" : "Featured tournament"}</p>
        <h2>{featured.name}</h2>
        <p>{[featured.tour,formatEventDate(featured.start_date ?? featured.date, featured.end_date)].filter(Boolean).join(" · ")}</p>
      </div>
      <button type="button" className="tourney-card featured league-primary"
        onClick={() => nav(`/research/${featuredPath}`)}>View tournament</button>
    </section>}
    <section className="league-panel directory-panel" id="tournament-directory">
      <h2>Tournament research</h2>
      <div className="league-panel-body">
        {loading && <p role="status">Loading tournaments…</p>}
        {loadError && <div role="alert" className="page-alert">{loadError} <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></div>}
        {!loading && !loadError && !list.length && <p>No tournaments available yet.</p>}
        {!!list.length && <>
          <div className="board-controls tournament-directory-controls">
            <label>Search tournaments<input ref={eventSearch} type="search" value={query} onChange={e => {
              setQuery(e.target.value); setPage(0);
            }} /></label>
            <label>Status<select value={eventStatus} onChange={e => { setEventStatus(e.target.value); setPage(0); }}>
              <option value="">All events</option><option value="upcoming">Upcoming</option>
              <option value="live">Live</option><option value="completed">Completed</option>
            </select></label>
          </div>
          {shown.length ? <ul className="directory-list" aria-label="Tournament directory">
            {shown.slice(pageIndex * pageSize,(pageIndex + 1) * pageSize).map(event => {
            const key = encodeURIComponent(event.id);
            const status = event.completed ? "Completed" : event.status === "live" ? "Live" :
              event.status === "upcoming" ? "Upcoming" : "";
            return <li key={event.id} className="tourney-card" data-live={status === "Live"}>
              <div className="directory-event">
                <Link to={`/research/${key}`}>{event.name || event.title || event.id}</Link>
                <small>{[event.tour,formatEventDate(event.start_date ?? event.date,event.end_date)].filter(Boolean).join(" · ")}</small>
              </div>
              {status && <span className="directory-status">{status}</span>}
              <div className="directory-actions">
                <button className="ltg-compact" onClick={() => nav(`/leaderboard/${key}`)}>Leaderboard</button>
                {!event.completed && <button className="ltg-compact directory-lineup" onClick={() => nav(`/lineup/${key}`)}>Build lineup</button>}
              </div>
            </li>;
          })}</ul> : <div className="empty-filters">
            <p>No tournaments match your filters.</p>
            <button type="button" className="ltg-compact" onClick={() => {
              setQuery(""); setEventStatus(""); setPage(0); eventSearch.current?.focus();
            }}>Clear filters</button>
          </div>}
          {shown.length > pageSize && <nav className="directory-pages" aria-label="Tournament pages">
            <button type="button" className="ltg-compact" disabled={pageIndex === 0} onClick={() => setPage(pageIndex - 1)}>Previous</button>
            <span aria-live="polite">{pageIndex * pageSize + 1}–{Math.min(shown.length,(pageIndex + 1) * pageSize)} of {shown.length}</span>
            <button type="button" className="ltg-compact" disabled={(pageIndex + 1) * pageSize >= shown.length}
              onClick={() => setPage(pageIndex + 1)}>Next</button>
          </nav>}
        </>}
        <details className="directory-advanced">
          <summary>Open by tournament ID</summary>
          <form onSubmit={go} className="directory-id-form">
            <label>Tournament ID<input value={id} onChange={e => { setId(e.target.value); setErr(""); }} /></label>
            <button type="submit" className="ltg-compact">Open</button>
          </form>
        </details>
        {err && <p role="alert" className="page-alert">{err}</p>}
      </div>
    </section>
    {list.length > 0 && <StatStrip label="Tournament directory statistics" stats={[
      ["Tournaments",list.length],["Upcoming",list.filter(event => event.status === "upcoming").length],
      ["Live",list.filter(event => event.status === "live").length],["Completed",list.filter(event => event.completed).length]
    ]} />}
    <GolfNews />
  </main>;

}

/* -----------------------------------------
 * Verify page (magic-link token verification)
 * ----------------------------------------- */
function Verify() {
  const nav = useNavigate();
  const [status, setStatus] = React.useState("loading");
  const pending = React.useRef(null);
  const destination = React.useRef("/leagues");
  React.useEffect(() => {
    if (!pending.current) {
      const fragment = new URLSearchParams(location.hash.slice(1));
      destination.current = signInDestination(fragment);
      const token = fragment.get("token")
        || new URLSearchParams(location.search).get("token");
      history.replaceState(history.state, "", location.pathname);
      if (!token) { setStatus("missing"); return; }
      pending.current = fetch(`${API_BASE}/api/auth/verify-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      }).then(async res => res.ok ? res.json() : null);
    }
    let active = true;
    pending.current.then(data => {
      if (!active) return;
      if (!data?.ok || typeof data.token !== "string" || !data.token) return setStatus("invalid");
      localStorage.setItem("ltg_session", data.token);
      nav(destination.current, { replace: true });
    }).catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [nav]);

  const copy = {
    loading: ["Verifying your link", "This may take a moment."],
    invalid: ["Sign-in link expired or already used", "Request a new link to continue."],
    missing: ["Sign-in link incomplete", "Open the complete link from your email or request a new one."],
    error: ["Sign-in link unavailable", "We couldn’t verify your link. Request a new one and try again."],
  };
  const [title, description] = copy[status];
  return (
    <main className="ltg-page login-page">
      <PageHeader title={title} />
      <div className="login">
        <p role={status === "loading" ? "status" : "alert"}>{description}</p>
        {status !== "loading" && <Link to={destination.current === "/leagues" ? "/auth/login" :
          "/auth/login?" + new URLSearchParams({next:destination.current})}>Request a new link</Link>}
      </div>
    </main>
  );
}

/* --------
 * 404 page
 * -------- */
function NotFound() {
  return (
    <main className="ltg-page login-page">
      <PageHeader title="Page not found" home />
      <div className="login"><Link to="/">Return to The Lumber Yard</Link></div>
    </main>
  );
}

/* -------------
 * Router config
 * ------------- */
function TournamentRoute({ Page }) {
  const { id } = useParams();
  return <Page key={id} />;
}

function SiteRoutes() {
  const {pathname,search,hash} = useLocation();
  const action = useNavigationType();
  const previousPath = React.useRef(pathname);
  React.useEffect(() => {
    const changedPage = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (!hash) {
      if (changedPage && action !== "POP") window.scrollTo(0,0);
      return;
    }
    if (!/^#[\w-]+$/.test(hash)) return;
    let frame;
    const observer = new MutationObserver(scroll);
    function scroll() {
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      observer.disconnect();
      frame = requestAnimationFrame(() => target.scrollIntoView({block:"start"}));
    }
    observer.observe(document.body,{childList:true,subtree:true});
    scroll();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  },[pathname,search,hash,action]);
  return <Outlet />;
}

const router = createBrowserRouter([{ element:<SiteRoutes />, children:[
  { path: "/season", element: <Season /> },
  { path: "/leagues", element: <LeaguesPage /> },
  { path: "/leagues/new", element: <Navigate to="/leagues" replace /> },
  { path: "/leagues/:leagueId", element: <LeagueHome /> },
  { path: "/leagues/:leagueId/history", element: <LeagueHistory /> },
  { path: "/leagues/:leagueId/history/teams/:record", element: <ArchivedLeagueTeam /> },
  { path: "/leagues/:leagueId/finance", element: <LeagueFinance /> },
  { path: "/leagues/:leagueId/rules", element: <LeagueRules /> },
  { path: "/leagues/:leagueId/practice", element: <LeaguePractice /> },
  { path: "/leagues/:leagueId/compare", element: <LeagueCompare /> },
  { path: "/rules", element: <RulesPage /> },
  { path: "/leagues/:leagueId/settings", element: <LeagueSettings /> },
  { path: "/leagues/:leagueId/teams/:teamId", element: <LeagueTeam /> },
  { path: "/", element: <LeaguesPage fallback={<HomePage />} /> },
  { path: "/tournaments", element: <HomePage /> },
  { path: "/research/:id", element: <TournamentRoute Page={ResearchPage} /> },
  { path: "/research", element: <Navigate to="/tournaments" replace /> },
  { path: "/auth/login", element: <Login /> },
  { path: "/auth/verify", element: <Verify /> },
  { path: "/lineup/:id", element: <TournamentRoute Page={LineupBuilder} /> },
  { path: "/leaderboard/:id", element: <TournamentRoute Page={Leaderboard} /> },
  { path: "*", element: <NotFound /> },
]}]);

// Mount
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
