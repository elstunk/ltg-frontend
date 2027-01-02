export function safeSignInDestination(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.length > 512 || /[\s\\]/.test(value)) return null;
  const target = new URL(value, window.location.origin);
  if (target.origin !== window.location.origin ||
      /^\/(?:api|auth|pilot)(?:\/|$)/.test(target.pathname)) return null;
  return target.pathname + target.search + target.hash;
}

export function signInDestination(params) {
  const event = params.get("event");
  const lineup = event && /^[1-9][0-9]{0,9}$/.test(event) && Number(event) <= 2147483647 ?
    `/lineup/${event}` : null;
  return safeSignInDestination(params.get("next")) ?? lineup ?? "/leagues";
}

export function destinationLabel(destination) {
  const path = destination.split(/[?#]/, 1)[0];
  if (path.startsWith("/lineup/")) return "your lineup";
  if (path.startsWith("/leaderboard/")) return "the leaderboard";
  if (path.startsWith("/research/")) return "tournament research";
  if (path.endsWith("/compare")) return "roster comparison";
  if (path === "/season") return "season standings";
  if (path === "/rules" || path.endsWith("/rules")) return "the rules";
  if (path.startsWith("/leagues/")) return "your league page";
  if (path === "/") return "the Lumber Yard";
  return "your league";
}
