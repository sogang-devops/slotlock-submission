import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { SESSION_EXPIRED_FLAG, useAuth } from "../context/AuthContext";
import AuthIntro from "../components/AuthIntro";
import Notice from "../components/Notice";
import { explainError } from "../lib/messages";

// 사용 중 로그인이 만료돼 이 화면으로 온 경우 한 번만 안내한다.
function readExpiredNotice() {
  try {
    if (!sessionStorage.getItem(SESSION_EXPIRED_FLAG)) return null;
  } catch {
    return null;
  }
  return {
    kind: "confirm",
    title: "로그인이 만료됐어요",
    message: "안전을 위해 자동으로 로그아웃했어요. 다시 로그인해 주세요.",
  };
}

export default function LoginPage() {
  const { login, token } = useAuth();
  const nav = useNavigate();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [expiredNotice, setExpiredNotice] = useState(readExpiredNotice);
  const [busy, setBusy] = useState(false);

  // 안내는 한 번만 보여 준다. (StrictMode에서 초기값 함수가 두 번 불려도 문구가 남도록 지우기는 여기서 한다.)
  useEffect(() => {
    try {
      sessionStorage.removeItem(SESSION_EXPIRED_FLAG);
    } catch {
      // 무시
    }
  }, []);

  if (token) return <Navigate to="/" replace />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await login(loginId, password);
      nav("/");
    } catch (err) {
      setError(explainError(err, "login"));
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
        <h1 className="visually-hidden">로그인</h1>
        <form onSubmit={onSubmit} className="auth-form">
          <label>
            아이디
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              type="text"
              placeholder="아이디를 입력하세요"
              required
              autoComplete="username"
            />
          </label>
          <label>
            비밀번호
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              placeholder="비밀번호를 입력하세요"
              required
              autoComplete="current-password"
            />
          </label>
          <Notice notice={expiredNotice} onDismiss={() => setExpiredNotice(null)} />
          <Notice notice={error} onRetry={submit} onDismiss={() => setError(null)} />
          <button type="submit" disabled={busy}>
            {busy ? "로그인 중…" : "로그인"}
          </button>
        </form>
        <p className="muted auth-switch">
          계정이 없으신가요? <Link to="/register">회원가입</Link>
        </p>
      </div>
    </div>
  );
}
