import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { API_BASE } from "../../lib/tournaments.js";
import { safeSignInDestination } from "../../lib/sign-in.js";

export default function Login() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage(null);
    setSending(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/request-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), event: params.get("event") ?? undefined,
          next: safeSignInDestination(params.get("next")) ?? undefined }),
      });
      if (!response.ok) throw new Error("Sign-in link unavailable");
      setMessage({ text: "If your email is eligible, we sent you a sign-in link. Check your inbox and spam folder." });
    } catch {
      setMessage({ error: true, text: "We couldn’t send a sign-in link. Please try again." });
    } finally {
      setSending(false);
    }
  }

  return <main className="ltg-page login-page">
    <header className="ltg-banner">
      <Link to="/">The Lumber Yard</Link>
      <h1>Sign in</h1>
    </header>
    <div className="login">
      <p>Use the email address associated with your league. We’ll send you a one-time sign-in link.</p>
      <form onSubmit={handleSubmit}>
        <label>Email
          <input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
        </label>
        <button type="submit" disabled={sending}>{sending ? "Sending…" : "Send sign-in link"}</button>
      </form>
      {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
    </div>
  </main>;
}
