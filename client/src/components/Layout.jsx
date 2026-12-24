import { Link, Navigate, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useNow } from "../hooks/useNow.js";
import { formatDuration } from "../utils/time.js";

export function Logo() {
  return (
    <span className="logo">
      <img src="/icon.svg" alt="" width="28" height="28" />
      PulseCheck
    </span>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p>
        This free site checks in the background about every 15 minutes. While you have PulseCheck
        open, checks run on time.
      </p>
      <a href="https://github.com/Akash-75-76/pulsecheck">Source code</a>
      <a href="https://akash-deshmukh.vercel.app">Made by Akash Deshmukh</a>
    </footer>
  );
}

function GuestNote({ expiresAt }) {
  const now = useNow(30_000);
  const left = new Date(expiresAt).getTime() - now;
  return (
    <p className="guest-note">
      <span>You're a guest. Your monitors are deleted in {formatDuration(left)}.</span>
      <Link to="/signup">Sign up to keep them</Link>
    </p>
  );
}

export function Layout() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <>
      <header className="site-header">
        <Link to="/" className="logo-link">
          <Logo />
        </Link>
        {user && !user.isGuest && <span className="account">{user.email}</span>}
        {user && (
          <button
            className="button button-quiet"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            {user.isGuest ? "Leave the demo" : "Log out"}
          </button>
        )}
      </header>
      {user?.isGuest && <GuestNote expiresAt={user.expiresAt} />}
      <main className="page">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
