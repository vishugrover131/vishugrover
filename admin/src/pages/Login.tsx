import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { session, adminRole, notAnAdmin, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (session && adminRole) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const errMessage = await signIn(email, password);
    setSubmitting(false);
    if (errMessage) setError(errMessage);
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: "var(--radius-sm)",
              background:
                "linear-gradient(135deg, var(--color-primary), var(--color-secondary))",
              color: "white",
              fontWeight: 700,
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            PM
          </span>
          <span style={{ fontWeight: 700, fontSize: 16 }}>PlayMatch Admin</span>
        </div>
        <h1 className="login-title">Sign in</h1>
        <p className="login-subtitle">
          Use your PlayMatch admin account credentials.
        </p>

        {notAnAdmin && (
          <div className="login-error">
            This account is not an admin. Contact an engineer to be added to
            the admin_users table.
          </div>
        )}
        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 6 }}
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
