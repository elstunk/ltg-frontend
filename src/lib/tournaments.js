export const API_BASE = (import.meta.env.VITE_API_URL || "https://ltg-backend.onrender.com").replace(/\/+$/, "");

function scalar(value) {
  if (typeof value === "string") return value.trim();
  return Number.isFinite(value) ? String(value) : "";
}

export function tournamentsFrom(data) {
  const rows = Array.isArray(data) ? data : data?.tournaments;
  if (!Array.isArray(rows) || data?.ok === false) throw new Error("Invalid tournament response");
  const tournaments = new Map();
  for (const row of rows) {
    const id = scalar(row?.id) || scalar(row?.slug);
    if (!id || id === "." || id === ".." || tournaments.has(id)) continue;
    tournaments.set(id, {
      id, upcoming: Boolean(row.espn_id) && row.status === "upcoming", completed: row.status === "completed",
      status:scalar(row.status), name: scalar(row.name) || scalar(row.title) || id,
      date: scalar(row.date) || scalar(row.start_date).split("T")[0],
      tour: scalar(row.tour), featured: row.featured === true,
      field_strength: scalar(row.field_strength?.metric ?? row.field_strength) || null,
    });
  }
  if (rows.length && !tournaments.size) throw new Error("Missing tournament IDs");
  return [...tournaments.values()];
}

export async function loadResearch(id, signal) {
  const key = encodeURIComponent(id);
  const response = await fetch(`${API_BASE}/api/tournament/${key}/research`, { signal });
  if (response.status === 404) {
    const detail = await fetch(`${API_BASE}/api/tournaments/${key}`, { signal });
    if (!detail.ok) throw new Error(`Tournament unavailable (HTTP ${detail.status})`);
    const [meta] = tournamentsFrom([await detail.json()]);
    return { meta, player_form: [], unavailable: true };
  }
  if (!response.ok) throw new Error(`Research unavailable (HTTP ${response.status})`);
  const data = await response.json();
  if (!Array.isArray(data?.player_form) || data.player_form.some(p =>
    !p || typeof p.name !== "string" || (p.tier != null && typeof p.tier !== "string")
  )) throw new Error("Invalid player data");
  const ids = data.player_form.map(p => scalar(p.player_id));
  if (ids.some(id => !id) || new Set(ids).size !== ids.length)
    throw new Error("Invalid player identifiers");
  return data;
}

export function leaderboardFrom(data) {
  let rows = Array.isArray(data) ? data : data?.leaderboard;
  let updated_at = data?.updated_at;
  // A single snapshot can contain the existing entries contract.
  if (Array.isArray(rows) && rows.length === 1 && rows[0]?.data != null) {
    const snapshot = rows[0];
    updated_at = snapshot.updated_at;
    rows = Array.isArray(snapshot.data) ? snapshot.data : snapshot.data?.leaderboard;
  }
  if (!Array.isArray(rows) || rows.some(row => row?.entry_id == null)) {
    throw new Error("Leaderboard entries unavailable");
  }
  return { leaderboard: rows, updated_at, scoring: data?.scoring, final: data?.final,
    tournament:scalar(data?.tournament),rounds:Array.isArray(data?.rounds) ? data.rounds : [] };
}
