import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import * as auth from "../api/auth.js";
import { Field } from "../components/Field.jsx";
import { Footer, Logo } from "../components/Layout.jsx";
import { Trace } from "../components/Trace.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { describeApiError } from "../utils/formErrors.js";

const EXAMPLE = Array.from({ length: 44 }, (_, i) => ({
  ok: i < 19 || i > 28,
  ms: i === 17 || i === 18 ? 780 : 120 + 70 * Math.abs(Math.sin(i * 1.9)),
}));

const TEXT = {
  login: { title: "Log in", button: "Log in", busy: "Logging in…" },
  signup: { title: "Create an account", button: "Sign up", busy: "Signing up…" },
};

// Log in and sign up are one page with a different form title.
export default function WelcomePage({ mode }) {
  const { startSession, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(""); // "" | "form" | "guest"
  const isSignup = mode === "signup";
  const isGuest = Boolean(user?.isGuest);

  if (isAuthenticated && user && !isGuest) return <Navigate to="/" replace />;

  async function open(kind, request) {
    setFormError("");
    setFieldErrors({});
    setBusy(kind);
    try {
      startSession(await request());
      navigate("/");
    } catch (err) {
      const described = describeApiError(err);
      setFieldErrors(described.fieldErrors);
      if (Object.keys(described.fieldErrors).length === 0) setFormError(described.formError);
      setBusy("");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!email.trim()) errors.email = "Enter your email";
    if (!password) errors.password = "Enter your password";
    else if (isSignup && password.length < 8) errors.password = "Use at least 8 characters";
    if (Object.keys(errors).length > 0) return setFieldErrors(errors);
    return open("form", () => auth[mode](email.trim(), password));
  }

  return (
    <>
      <main className="welcome">
        <div className="welcome-intro">
          <Logo />
          <h1>When your site flatlines, you should be the first to know</h1>
          <p>
            PulseCheck calls your websites and APIs on a schedule. Two failed checks in a row open an
            incident, and the page keeps what caused it and what fixed it.
          </p>
          <figure>
            <Trace checks={EXAMPLE} label="Example: a site is up, fails ten checks, and recovers" />
            <figcaption>One beat is one check. The red line is an outage.</figcaption>
          </figure>
          {!isGuest && (
            <div className="actions">
              <button
                className="button button-main button-large"
                onClick={() => open("guest", auth.startGuest)}
                disabled={busy !== ""}
              >
                {busy === "guest" ? "Setting up your monitors…" : "Try it without an account"}
              </button>
            </div>
          )}
        </div>

        <form className="welcome-form" onSubmit={handleSubmit} noValidate>
          <h2>{TEXT[mode].title}</h2>
          {isGuest && isSignup && <p>Your monitors and their history move to your account.</p>}
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <Field label="Email" error={fieldErrors.email}>
            {(props) => (
              <input
                {...props}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            )}
          </Field>
          <Field label="Password" error={fieldErrors.password} hint={isSignup ? "At least 8 characters" : undefined}>
            {(props) => (
              <input
                {...props}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignup ? "new-password" : "current-password"}
              />
            )}
          </Field>
          <button className="button button-wide" type="submit" disabled={busy !== ""}>
            {busy === "form" ? TEXT[mode].busy : TEXT[mode].button}
          </button>
          <p className="switch">
            {isSignup ? "Already have an account? " : "New here? "}
            <Link to={isSignup ? "/login" : "/signup"}>{isSignup ? "Log in" : "Create an account"}</Link>
            {isGuest && (
              <>
                {" or "}
                <Link to="/">go back to the demo</Link>
              </>
            )}
          </p>
        </form>
      </main>
      <Footer />
    </>
  );
}
