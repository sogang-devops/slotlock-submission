import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// 오류, 완료, 확인 안내를 한 모양으로 보여준다.
//   notice    { kind: "error" | "success" | "confirm", title, message, actions, dismissLabel }
//   onRetry   actions 중 { retry: true } 버튼을 눌렀을 때 실행
//   onDismiss "확인" 버튼을 눌렀을 때 실행 (알림을 닫는다)
export default function Notice({ notice, onRetry, onDismiss }) {
  const ref = useRef(null);
  const nav = useNavigate();
  const { logout } = useAuth();

  // 긴 화면에서 알림이 시야 밖에 생기지 않도록 보이는 위치로 옮긴다.
  useEffect(() => {
    if (!notice) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [notice]);

  if (!notice) return null;

  const kind = notice.kind || "error";
  const actions = notice.actions || [];

  async function relogin() {
    try {
      await logout();
    } catch {
      // 로그아웃 요청이 실패해도 화면에서는 로그아웃 상태가 된다.
    }
    nav("/login");
  }

  function renderAction(action, index) {
    if (action.to) {
      return (
        <Link
          key={index}
          className={index === 0 ? "notice-link" : "notice-link is-quiet"}
          to={action.to}
          onClick={onDismiss}
        >
          {action.label}
        </Link>
      );
    }
    const onClick = action.logout ? relogin : action.retry ? () => { onDismiss?.(); onRetry?.(); } : action.onClick;
    return (
      <button
        key={index}
        type="button"
        className={action.tone === "danger" ? "danger" : index === 0 ? "" : "ghost"}
        onClick={onClick}
      >
        {action.label}
      </button>
    );
  }

  return (
    <div
      ref={ref}
      className={`notice notice-${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      <p className="notice-title">{notice.title}</p>
      {notice.message && <p className="notice-message">{notice.message}</p>}
      <div className="notice-actions">
        {actions.map(renderAction)}
        {onDismiss && (
          <button type="button" className="ghost" onClick={onDismiss}>
            {notice.dismissLabel || "확인"}
          </button>
        )}
      </div>
    </div>
  );
}
