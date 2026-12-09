import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import AuthIntro from "../components/AuthIntro";
import Notice from "../components/Notice";
import { explainError } from "../lib/messages";

export default function RegisterPage() {
  const { login, token } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", full_name: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (token) return <Navigate to="/" replace />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.register(form);
      await login(form.email, form.password);
      nav("/");
    } catch (err) {
      setError(explainError(err, "register"));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    submit();
  }

  return (
    <div className="auth-stage">
      <AuthIntro />
      <div className="auth-form-side">
        <h1 className="visually-hidden">회원가입</h1>
        <form onSubmit={onSubmit} className="auth-form">
          <label>
            이름
            <input
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
              autoComplete="name"
            />
          </label>
          <label>
            이메일
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              autoComplete="email"
            />
          </label>
          <label>
            비밀번호
            <input
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="비밀번호를 입력하세요"
              required
              autoComplete="new-password"
            />
          </label>
          <Notice notice={error} onRetry={submit} onDismiss={() => setError(null)} />
          <button type="submit" disabled={busy}>
            {busy ? "가입 중…" : "계정 만들기"}
          </button>
        </form>
        <p className="muted auth-switch">
          이미 계정이 있으신가요? <Link to="/login">로그인</Link>
        </p>
      </div>
    </div>
  );
}
