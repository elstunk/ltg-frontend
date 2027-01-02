import React from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  Navigate,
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

import { ArchivedLeagueTeam, LeagueCompare, LeagueCreator, LeagueFinance, LeagueHistory, LeagueHome, LeaguePractice, LeagueRules, LeagueSettings, LeagueSpotlight, LeagueTeam, LeaguesPage }
  from "./pages/leagues/LeaguePages.jsx";
import RulesPage from "./pages/RulesPage.jsx";
import StatStrip from "./pages/StatStrip.jsx";
import GolfNews from "./pages/GolfNews.jsx";

/* ----------------------------------------------------
 * HomePage  (Featured card + tournament picker + grid)
 * ---------------------------------------------------- */
function HomePage() {
  const nav = useNavigate();
  const [signedIn, setSignedIn] = React.useState(false);
  React.useEffect(() => {
    const token = localStorage.getItem("ltg_session");
    if (!token) return;
    const controller = new AbortController();
    fetch(`${API_BASE}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal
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
      method: "POST", headers: { Authorization: `Bearer ${token}` }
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
  const [eventStatus,setEventStatus] = React.useState("");
  const shown = list.filter(event => (!eventStatus || event.status === eventStatus) &&
    `${event.name} ${event.tour} ${event.date}`.toLowerCase().includes(query.trim().toLowerCase()));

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
        setFeatured(tournaments.find((t) => t.featured) || tournaments[0] || null);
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

  return (
    <div className="ltg-page">
      <header className="ltg-banner">
        <h1>The Lumber Yard</h1>
        <p>LumberTier Golf</p>
        <nav aria-label="The Lumber Yard">
          {signedIn ? <button onClick={logout}>Sign out</button>
            : <Link to="/auth/login">Sign in</Link>}
          <Link to="/leagues">My leagues</Link>
          <Link to="/season">Season standings</Link>
        </nav>
      </header>

      {signedIn && <LeagueSpotlight />}
      <GolfNews />
      <div className="league-lobby-heading"><h2>Tournament research</h2><Link to="/leagues/new">Create league</Link></div>
      {loading && <p role="status">Loading tournaments…</p>}
      {loadError && <div role="alert" style={styles.error}>{loadError} <button type="button" onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>}
      {!loading && !loadError && !list.length && <p>No tournaments available yet.</p>}
      {list.length > 0 && <StatStrip label="Tournament directory statistics" stats={[
        ["Tournaments",list.length],["Upcoming",list.filter(event => event.status === "upcoming").length],
        ["Live",list.filter(event => event.status === "live").length],
        ["Completed",list.filter(event => event.completed).length]
      ]} />}

      {featured && (
        <button
          className="tourney-card featured"
          style={styles.featuredCard}
          onClick={() => nav(`/research/${encodeURIComponent(featured.id)}`)}
        >
          <div>
            <div style={styles.badge}>{featured.tour || "PGA"}</div>
            <h2 style={styles.featuredTitle}>{featured.name || "Featured Tournament"}</h2>
            <div style={styles.featuredMeta}>
              <span>{featured.date || featured.start_date || "Date unavailable"}</span>
              {featured.field_strength != null && (
                <>
                  <span style={{ opacity: 0.7 }}>•</span>
                  <span>Field {featured.field_strength}</span>
                </>
              )}
            </div>
          </div>
          <div>
            <div style={styles.cta}>{featured.upcoming ? "Tournament details →" : featured.completed ? "View field →" : "Open Research →"}</div>
          </div>
        </button>
      )}

      <form onSubmit={go} style={styles.form}>
        <input
          aria-label="Tournament ID"
          value={id}
          onChange={(e) => { setId(e.target.value); setErr(""); }}
          placeholder="Enter a tournament ID"
          style={styles.input}
        />
        <button type="submit" style={styles.button}>Open</button>
      </form>
      {err && <div style={styles.error}>{err}</div>}


      {!!list.length && (
        <>
          <h3 style={styles.sectionTitle}>All Tournaments</h3>
          <div className="board-controls tournament-directory-controls">
            <label>Search tournaments<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
            <label>Status<select value={eventStatus} onChange={e => setEventStatus(e.target.value)}>
              <option value="">All events</option><option value="upcoming">Upcoming</option>
              <option value="live">Live</option><option value="completed">Completed</option>
            </select></label>
          </div>
          {!shown.length && <p>No tournaments match your filters.</p>}
          <div style={styles.cardGrid}>
            {shown.map((t) => {
              const tid = t.id;
              const title = t.name || t.title || tid;
              return (
                <div
                  key={tid}
                  className="tourney-card"
                  style={styles.card}
                >
                  <div style={styles.cardHeader}>
                    <div style={styles.cardTitle}><Link to={`/research/${encodeURIComponent(tid)}`}>{title}</Link></div>
                    {t.tour && <div style={{ ...styles.badge, color: "#444" }}>{t.tour}</div>}
                  </div>
                  {(t.date || t.start_date) && <div>{t.date || t.start_date}{t.completed ? " · Completed" :
                    t.status === "upcoming" ? " · Upcoming" : t.status === "live" ? " · Live" : ""}</div>}
                  {t.field_strength != null && (
                    <div style={styles.cardMetric}>Field: {t.field_strength}</div>
                  )}
                  <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); nav(`/leaderboard/${encodeURIComponent(tid)}`); }}
                      style={styles.smallBtn}
                    >
                      Leaderboard
                    </button>
                    {t.completed ? (
                      <button style={styles.smallBtn} onClick={() => nav(`/research/${encodeURIComponent(tid)}`)}>{t.upcoming ? "Details" : "View field"}</button>
                    ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); nav(`/lineup/${encodeURIComponent(tid)}`); }}
                      style={styles.smallBtn}
                    >
                      Build lineup
                    </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* -----------------------------------------
 * Verify page (magic-link token verification)
 * ----------------------------------------- */
function Verify() {
  const nav = useNavigate();
  const [status, setStatus] = React.useState("loading");
  const pending = React.useRef(null);
  const destination = React.useRef("/");
  React.useEffect(() => {
    if (!pending.current) {
      const fragment = new URLSearchParams(location.hash.slice(1));
      const event = fragment.get("event");
      if (event && /^[1-9][0-9]{0,9}$/.test(event) && Number(event) <= 2147483647)
        destination.current = `/lineup/${event}`;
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

  const ui = {
    loading: <Card title="Verifying your link…">Please wait a moment.</Card>,
    success: <Card title="✅ Success!">You’re now signed in. Redirecting…</Card>,
    invalid: <Card title="⚠️ Invalid link">This sign-in link is no longer valid or already used.</Card>,
    missing: <Card title="❌ Missing token">Your link seems incomplete. Try requesting a new one.</Card>,
    error:   <Card title="❌ Something went wrong">We couldn’t verify your link. Please try again later.</Card>,
  };
  return (
    <div style={styles.centerWrap}>
      <h1 style={{ marginBottom: 16 }}>The Lumber Yard</h1>
      {ui[status] || ui.error}
      <Link to="/auth/login">Request a new link</Link>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #eee",
        borderRadius: 12,
        boxShadow: "0 2px 8px rgba(0,0,0,.05)",
        padding: 24,
        textAlign: "center",
        maxWidth: 420,
      }}
    >
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

/* --------
 * 404 page
 * -------- */
function NotFound() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
      <h1>404</h1>
      <p>Page not found. <a href="/">Go home</a></p>
    </div>
  );
}

/* -------------
 * Router config
 * ------------- */
function TournamentRoute({ Page }) {
  const { id } = useParams();
  return <Page key={id} />;
}

const router = createBrowserRouter([
  { path: "/season", element: <Season /> },
  { path: "/leagues", element: <LeaguesPage /> },
  { path: "/leagues/new", element: <LeagueCreator /> },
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
  { path: "/", element: <HomePage /> },
  { path: "/research/:id", element: <TournamentRoute Page={ResearchPage} /> },
  { path: "/research", element: <Navigate to="/" replace /> },
  { path: "/auth/login", element: <Login /> },
  { path: "/auth/verify", element: <Verify /> },
  { path: "/lineup/:id", element: <TournamentRoute Page={LineupBuilder} /> },
  { path: "/leaderboard/:id", element: <TournamentRoute Page={Leaderboard} /> },   // ✅ NEW
  { path: "*", element: <NotFound /> },
]);

// Mount
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);

/* -----------
 * Inline styles
 * ----------- */
const styles = {
  wrap: { fontFamily: "system-ui, sans-serif", padding: 24, maxWidth: 1060, margin: "0 auto" },

  featuredCard: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "1fr auto",
    alignItems: "center",
    padding: 22,
    margin: "10px 0 22px",
    borderRadius: 18,
    border: "1px solid #ececec",
    background: "linear-gradient(135deg, #2a5cff 0%, #111 100%)",
    color: "white",
    textAlign: "left",
  },
  featuredTitle: { margin: "6px 0 2px", fontSize: 26, fontWeight: 800 },
  featuredMeta: { color: "rgba(255,255,255,.85)", fontSize: 14, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" },
  badge: { fontSize: 12, border: "1px solid rgba(255,255,255,.35)", borderRadius: 999, padding: "2px 8px", background: "rgba(255,255,255,.08)", color: "#fff" },
  cta: { background: "#fff", color: "#111", padding: "10px 14px", borderRadius: 12, fontWeight: 700, border: "1px solid rgba(0,0,0,.06)" },

  form: { display: "flex", gap: 10, alignItems: "center", margin: "10px 0 14px" },
  input: { flex: 1, minWidth: 0, border: "1px solid #ddd", borderRadius: 10, padding: "12px 14px", fontSize: 15 },
  button: { padding: "6px 10px", borderRadius: 7, border: "1px solid #ddd", background: "var(--ltg-forest)", color: "#fff", fontWeight: 600, cursor: "pointer" },
  error: { color: "#b00020", marginBottom: 8 },

  quickRow: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 },
  quickButton: { padding: "6px 12px", border: "1px solid #ddd", borderRadius: 999, background: "#fafafa", cursor: "pointer" },

  sectionTitle: { fontSize: 18, fontWeight: 700, margin: "6px 0 10px" },
  cardGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))", gap: 16 },
  card: { background: "#fff", borderRadius: 14, border: "1px solid #eee", boxShadow: "0 1px 3px rgba(0,0,0,0.04)", padding: 16, cursor: "pointer" },
  smallBtn: { padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer", fontSize: 12 },
  cardHeader: { display: "flex", justifyContent: "space-between", alignItems: "baseline" },
  cardTitle: { fontSize: 18, fontWeight: 600, color: "#111" },

  centerWrap: { fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#fafafa", color: "#111", padding: 20 },
};
