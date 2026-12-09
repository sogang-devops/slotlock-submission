import { Navigate, Route, Routes, Link, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import SpacesPage from "./pages/SpacesPage";
import SpaceDetailPage from "./pages/SpaceDetailPage";
import MyReservationsPage from "./pages/MyReservationsPage";
import AdminSettingsPage from "./pages/AdminSettingsPage";
import AdminReservationsPage from "./pages/AdminReservationsPage";

function Shell({ children }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const bare = pathname === "/login" || pathname === "/register";
  return (
    <div className="app-shell">
      {!bare && (
      <header className="app-header">
        <div className="container app-header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">SL</span>
            <div className="brand-text">
              <strong>SlotLock</strong>
              <span>서강대학교 공간 예약 시스템</span>
            </div>
          </Link>
          <nav className="app-nav">
            {user && (
              <>
                {!user.is_admin && <Link to="/">공간 목록</Link>}
                {!user.is_admin && <Link to="/mine">내 예약</Link>}
                {user.is_admin && <Link to="/admin/reservations">예약 현황</Link>}
                {user.is_admin && <Link to="/admin/settings">관리자 설정</Link>}
                <span className="muted app-header-username" style={{ fontSize: "0.88rem" }}>
                  {user.full_name}
                </span>
                <button className="ghost" type="button" onClick={logout}>
                  로그아웃
                </button>
              </>
            )}
          </nav>
        </div>
      </header>
      )}
      <main className={bare ? "app-main-bare" : "container"}>{children}</main>
      {!bare && (
      <footer className="app-footer">
        <div className="container">
          서강대학교 공간 예약 시스템
        </div>
      </footer>
      )}
    </div>
  );
}

function Private({ children }) {
  const { token, loading } = useAuth();
  if (loading) return <p className="muted">불러오는 중…</p>;
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function AdminOnly({ children }) {
  const { user } = useAuth();
  if (!user?.is_admin) return <Navigate to="/" replace />;
  return children;
}

function ReservationUserOnly({ children }) {
  const { user } = useAuth();
  if (user?.is_admin) return <Navigate to="/admin/reservations" replace />;
  return children;
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/"
          element={
            <Private>
              <ReservationUserOnly>
                <SpacesPage />
              </ReservationUserOnly>
            </Private>
          }
        />
        <Route
          path="/spaces/:id"
          element={
            <Private>
              <ReservationUserOnly>
                <SpaceDetailPage />
              </ReservationUserOnly>
            </Private>
          }
        />
        <Route
          path="/mine"
          element={
            <Private>
              <ReservationUserOnly>
                <MyReservationsPage />
              </ReservationUserOnly>
            </Private>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <Private>
              <AdminOnly>
                <AdminSettingsPage />
              </AdminOnly>
            </Private>
          }
        />
        <Route
          path="/admin/reservations"
          element={
            <Private>
              <AdminOnly>
                <AdminReservationsPage />
              </AdminOnly>
            </Private>
          }
        />
      </Routes>
    </Shell>
  );
}
