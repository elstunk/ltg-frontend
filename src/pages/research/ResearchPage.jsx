import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";

import { API_BASE, loadResearch } from "../../lib/tournaments.js";

function number(n) {
  if (n == null || Number.isNaN(n)) return "–";
  return typeof n === "number" ? n.toFixed(1) : String(n);
}

export default function ResearchPage() {
  const { id = "demo" } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [tier, setTier] = useState("all");
  const [sortKey, setSortKey] = useState("last8_avg");
  const [sortDir, setSortDir] = useState("desc");

  useEffect(() => {
    setError("");
    setData(null);
    const controller = new AbortController();
    loadResearch(id, controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [id]);

  const players = useMemo(() => {
    if (!data?.player_form) return [];
    let rows = [...data.player_form];
    if (tier !== "all") rows = rows.filter((p) => (p.tier || "").toUpperCase() === tier);
    if (q) rows = rows.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
    if (data.field_only) return rows;
    rows.sort((a, b) => {
      const A = a[sortKey];
      const B = b[sortKey];
      const s = A === B ? 0 : A > B ? 1 : -1;
      return sortDir === "asc" ? s : -s;
    });
    return rows;
  }, [data, q, tier, sortKey, sortDir]);

  if (error) {
    return (
      <div style={styles.wrap}>
        <Header id={id} meta={data?.meta} />
        <div style={styles.card}>
          <h3>API error</h3>
          <p style={{ color: "#b00020" }}>{error}</p>
        </div>
      </div>
    );
  }

  if (data?.unavailable || data?.player_form.length === 0) {
    return (
      <div style={styles.wrap}>
        <Header id={id} meta={data.meta} />
        {data.meta?.start_date && <p>{data.meta.start_date.slice(0, 10)} – {data.meta.end_date?.slice(0, 10)}</p>}
        <p role="status">{data.field_only && data.meta?.status === "upcoming"
          ? "Field pending. Check back when the player list is published."
          : "Player data is unavailable for this tournament."}</p>
        <Link to="/">Choose another tournament</Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={styles.wrap}>
        <Header id={id} />
        <div style={styles.card}>Loading research…</div>
      </div>
    );
  }

  if (data.field_only) {
    return (
      <div style={styles.wrap}>
        <Header id={id} meta={data.meta} />
        <section style={styles.card}>
          <h2>Tournament field</h2>
          <p>{data.meta?.start_date?.slice(0, 10)} · {data.meta?.status} · ESPN</p>
          <input aria-label="Search players" placeholder="Search players…" value={q}
            onChange={e => setQ(e.target.value)} style={styles.input} />
          <p role="status">{players.length} of {data.player_form.length} players</p>
          {players.map(p => (
            <div key={p.player_id} style={{ display: "flex", justifyContent: "space-between",
              gap: 12, padding: "10px 0", borderTop: "1px solid #eee" }}>
              <div>
                <strong>{p.name}</strong>
                {!!p.rounds?.length && (
                  <div style={{ fontSize: 14, marginTop: 6, display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {p.rounds.map(r => <span key={r.round}>R{r.round} · {r.strokes}</span>)}
                  </div>
                )}
              </div>
              <span>{p.country}</span>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div style={styles.wrap}>
      <Header id={id} meta={data.meta} fieldStrength={data.field_strength?.metric} />

      {/* Controls */}
      <div style={{ ...styles.card, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))" }}>
        <input
          placeholder="Search players…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={styles.input}
        />
        <select value={tier} onChange={(e) => setTier(e.target.value)} style={styles.input}>
          <option value="all">All tiers</option>
          <option value="A">Tier A</option>
          <option value="B">Tier B</option>
          <option value="C">Tier C</option>
          <option value="D">Tier D</option>
        </select>
        <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} style={styles.input}>
          <option value="last8_avg">Sort: Last-8 Avg</option>
          <option value="last4_trend">Sort: Last-4 Trend</option>
          <option value="cuts_made">Sort: Cuts Made</option>
          <option value="top10s">Sort: Top 10s</option>
          <option value="top25s">Sort: Top 25s</option>
          <option value="name">Sort: Name</option>
        </select>
        <select value={sortDir} onChange={(e) => setSortDir(e.target.value)} style={styles.input}>
          <option value="desc">Desc</option>
          <option value="asc">Asc</option>
        </select>
      </div>

      {/* Table */}
      <div className="results" tabIndex={0} style={styles.card}>
        <div style={styles.table.header}>
          <div>Tier</div>
          <div>Name</div>
          <div style={{ textAlign: "right" }}>L8 Avg</div>
          <div style={{ textAlign: "right" }}>L4 Trend</div>
          <div style={{ textAlign: "right" }}>Cuts</div>
          <div style={{ textAlign: "right" }}>Top 10s</div>
          <div style={{ textAlign: "right" }}>Top 25s</div>
        </div>
        {players.map((p) => (
          <div key={p.player_id} style={styles.table.row}>
            <div>{(p.tier || "").toUpperCase()}</div>
            <div>{p.name}</div>
            <div style={{ textAlign: "right" }}>{number(p.last8_avg)}</div>
            <div style={{ textAlign: "right" }}>{number(p.last4_trend)}</div>
            <div style={{ textAlign: "right" }}>{p.cuts_made ?? "–"}</div>
            <div style={{ textAlign: "right" }}>{p.top10s ?? "–"}</div>
            <div style={{ textAlign: "right" }}>{p.top25s ?? "–"}</div>
          </div>
        ))}
        {!players.length && <div style={{ padding: 12, color: "#666" }}>No players match the current filters.</div>}
      </div>

      <div style={{ fontSize: 12, color: "#888", textAlign: "center", padding: 12 }}>
        Data source: {API_BASE}/api/tournament/{id}/research
      </div>
    </div>
  );
}

function Header({ id, meta, fieldStrength }) {
  return (
    <div style={styles.header}>
      <div>
        <h1 style={{ margin: 0 }}>Tournament Research</h1>
        <div style={{ color: "#555" }}>ID: {id}</div>
      </div>
      <div style={{ textAlign: "right" }}>
        <div style={{ fontWeight: 600 }}>{meta?.name ?? id}</div>
        {meta?.tour && <div style={{ color: "#555" }}>{meta.tour}</div>}
        {fieldStrength != null && (
          <div style={{ marginTop: 6 }}>
            <span style={styles.badge}>Field {fieldStrength}</span>
          </div>
        )}
        <div style={{ marginTop: 8 }}>
          <Link to="/">← Back</Link>
        </div>
      </div>
    </div>
  );
}

const styles = {
  wrap: { maxWidth: 980, margin: "0 auto", padding: 16, fontFamily: "system-ui, sans-serif" },
  header: { display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 },
  card: { background: "#fff", border: "1px solid #eee", borderRadius: 12, padding: 12, marginBottom: 12, boxShadow: "0 1px 2px rgba(0,0,0,0.03)" },
  input: { border: "1px solid #ddd", borderRadius: 8, padding: "8px 10px", outline: "none" },
  badge: { display: "inline-block", padding: "4px 8px", borderRadius: 999, border: "1px solid #ddd", background: "#fafafa" },
  table: {
    header: { display: "grid", gridTemplateColumns: "80px 1fr repeat(5, 120px)", gap: 8, fontWeight: 600, color: "#333", padding: "6px 4px", borderBottom: "1px solid #eee" },
    row: { display: "grid", gridTemplateColumns: "80px 1fr repeat(5, 120px)", gap: 8, padding: "8px 4px", borderBottom: "1px solid #f3f3f3" },
  },
};
