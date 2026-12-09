import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { currentSubscription, disablePush, enablePush, pushUnsupportedReason } from "../lib/push";

// 내 예약 화면 상단: 예약 종료 30·10분 전 브라우저 알림 켜기/끄기
export default function EndReminderToggle() {
  const { token } = useAuth();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [minutes, setMinutes] = useState([30, 10]);
  const unsupported = pushUnsupportedReason();

  useEffect(() => {
    if (unsupported) return;
    currentSubscription().then((s) => setOn(Boolean(s) && Notification.permission === "granted"));
    api.pushConfig().then((c) => c?.reminder_minutes?.length && setMinutes(c.reminder_minutes)).catch(() => {});
  }, [unsupported]);

  async function toggle() {
    setBusy(true);
    setNote(null);
    try {
      if (on) {
        await disablePush(token);
        setOn(false);
        setNote({ kind: "muted", text: "퇴실 알림을 껐어요." });
      } else {
        await enablePush(token);
        setOn(true);
        setNote({ kind: "success", text: "퇴실 알림을 켰어요." });
      }
    } catch (e) {
      setNote({ kind: "error", text: e.message || "알림 설정에 실패했어요." });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setNote(null);
    try {
      await api.pushTest(token);
      setNote({ kind: "success", text: "시험 알림을 보냈어요. 화면 구석의 알림을 확인해 보세요." });
    } catch (e) {
      setNote({ kind: "error", text: e.message || "시험 알림을 보내지 못했어요." });
    }
  }

  const label = minutes.join("분·") + "분";
  return (
    <div className="card" data-testid="end-reminder" style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.75rem" }}>
      <div style={{ flex: "1 1 16rem" }}>
        <strong>퇴실 알림</strong>
        <div className="muted" style={{ fontSize: "0.9rem" }}>
          {unsupported || `예약이 끝나기 ${label} 전에 브라우저 알림으로 알려드려요.`}
        </div>
        {note && (
          <div role="status" className={note.kind === "error" ? undefined : "muted"} style={{ fontSize: "0.88rem", marginTop: "0.25rem", color: note.kind === "error" ? "var(--color-error)" : undefined }}>
            {note.text}
          </div>
        )}
      </div>
      {!unsupported && (
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {on && (
            <button className="ghost" type="button" onClick={sendTest}>
              시험 알림
            </button>
          )}
          <button className={on ? "ghost" : "success"} type="button" onClick={toggle} disabled={busy} aria-pressed={on}>
            {busy ? "설정 중…" : on ? "알림 끄기" : "알림 켜기"}
          </button>
        </div>
      )}
    </div>
  );
}
