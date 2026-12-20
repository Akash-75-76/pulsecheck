import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signup as signupRequest } from "../api/auth.js";
import { describeApiError } from "../utils/formErrors.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function SignupPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    if (!email.trim()) errors.email = "Email is required";
    if (password.length < 8) errors.password = "Password must be at least 8 characters";
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await signupRequest(email.trim(), password);
      login(res.token);
      navigate("/");
    } catch (err) {
      const described = describeApiError(err);
      setFormError(described.formError);
      setFieldErrors(described.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <h1>Sign up</h1>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
          />
        </label>
        {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        {fieldErrors.password && <p className="field-error">{fieldErrors.password}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "Signing up…" : "Sign up"}
        </button>
        <p>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
