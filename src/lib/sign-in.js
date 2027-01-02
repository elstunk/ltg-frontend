export function safeSignInDestination(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.length > 512 || /[\s\\]/.test(value)) return null;
  const target = new URL(value, window.location.origin);
  if (target.origin !== window.location.origin ||
      /^\/(?:api|auth|pilot)(?:\/|$)/.test(target.pathname)) return null;
  return target.pathname + target.search + target.hash;
}
