import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, setSessionHandlers } from "../api/client";

export const SESSION_EXPIRED_FLAG = "slotlock:session-expired";

const AuthContext = createContext(null);

let bootRefresh = null;

function getCsrfToken() {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("csrf_token="))
    ?.split("=")[1];
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function establishSession(accessToken) {
    const nextUser = await api.me(accessToken);
    setToken(accessToken);
    setUser(nextUser);
  }

  // 사용 중 액세스 토큰이 만료되면 client.js가 이 refresh로 조용히 연장한다.
  // refresh 토큰까지 만료됐으면 로그아웃 상태로 바꿔 로그인 화면으로 보낸다.
  useEffect(() => {
    setSessionHandlers({
      async refresh() {
        const csrfToken = getCsrfToken();
        if (!csrfToken) return null;
        const { access_token } = await api.refresh(csrfToken);
        setToken(access_token);
        return access_token;
      },
      onExpired() {
        try {
          sessionStorage.setItem(SESSION_EXPIRED_FLAG, "1");
        } catch {
          // 저장소를 못 쓰면 안내 문구만 빠진다.
        }
        setToken(null);
        setUser(null);
      },
    });
    return () => setSessionHandlers(null);
  }, []);

  useEffect(() => {
    const csrfToken = getCsrfToken();
    if (!csrfToken) {
      setLoading(false);
      return;
    }
    // 개발 모드(StrictMode)는 이 effect를 두 번 실행한다. refresh 토큰은 한 번 쓰면 바뀌므로
    // 두 번째 요청이 401로 실패해 잠깐 로그아웃 상태가 되지 않게 같은 요청을 함께 쓴다.
    bootRefresh ||= api.refresh(csrfToken).finally(() => {
      setTimeout(() => {
        bootRefresh = null;
      }, 0);
    });
    bootRefresh
      .then(({ access_token }) => establishSession(access_token))
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      async login(loginId, password) {
        const { access_token } = await api.login(loginId, password);
        await establishSession(access_token);
      },
      async register(payload) {
        await api.register(payload);
        const { access_token } = await api.login(payload.email, payload.password);
        await establishSession(access_token);
      },
      async logout() {
        const csrfToken = getCsrfToken();
        try {
          if (csrfToken) await api.logout(csrfToken);
        } finally {
          setToken(null);
          setUser(null);
        }
      },
    }),
    [token, user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
