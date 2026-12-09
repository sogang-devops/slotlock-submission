import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import EndReminderToggle from "../components/EndReminderToggle";
import { explainError } from "../lib/messages";

const STATUS_LABELS = {
  confirmed: "확정",
  checked_in: "입장",
  cancelled: "취소",
  no_show: "미입장 취소",
  completed: "완료",
};

const CANCELLABLE_STATUSES = ["confirmed"];

// 취소·미입장 취소된 예약은 기본으로 접어 둔다 (베타 피드백 ④). 기록은 서버에 남는다.
const CLOSED_STATUSES = ["cancelled", "no_show"];
const SHOW_CLOSED_KEY = "slotlock:show-cancelled";

function readShowClosed() {
  try {
    return localStorage.getItem(SHOW_CLOSED_KEY) === "1";
  } catch {
    return false;
  }
}

function formatKST(iso) {
  return new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

export default function MyReservationsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [showClosed, setShowClosed] = useState(readShowClosed);

  const closedCount = rows.filter((r) => CLOSED_STATUSES.includes(r.status)).length;
  const visibleRows = showClosed ? rows : rows.filter((r) => !CLOSED_STATUSES.includes(r.status));

  function toggleShowClosed() {
    const next = !showClosed;
    setShowClosed(next);
    try {
      localStorage.setItem(SHOW_CLOSED_KEY, next ? "1" : "0");
    } catch {
      // 저장 못 해도 이번 화면에서는 동작한다.
    }
  }

  function load() {
    api
      .mine(token)
      .then(setRows)
      .catch((e) => setError(explainError(e, "mine")));
  }

  useEffect(load, [token]);

  // 취소는 되돌릴 수 없어서 바로 실행하지 않고 한 번 더 확인한다.
  function askCancel(r) {
    setMsg(null);
    setError(null);
    setConfirming({
      kind: "confirm",
      title: "이 예약을 취소할까요?",
      message: `${r.space_name || `공간 ${r.space_id}`}, ${formatKST(r.start_at)} 예약이 취소돼요. 취소한 예약은 되돌릴 수 없고, 그 시간은 다른 사람이 예약할 수 있게 열려요.`,
      dismissLabel: "돌아가기",
      actions: [{ label: "예약 취소하기", tone: "danger", onClick: () => cancel(r.id) }],
    });
  }

  async function cancel(id) {
    setConfirming(null);
    setError(null);
    try {
      await api.cancel(id, token);
      setMsg({
        kind: "success",
        title: "예약을 취소했습니다.",
        message: "다시 예약하려면 공간 목록에서 시간을 골라 주세요.",
        actions: [{ label: "공간 예약하러 가기", to: "/" }],
      });
      load();
    } catch (e) {
      setError(explainError(e, "cancel"));
    }
  }

  async function checkIn(id) {
    setMsg(null);
    setError(null);
    try {
      await api.checkIn(id, token);
      setMsg({
        kind: "success",
        title: "입장 처리가 완료됐어요",
        message: "이용을 시작해요. 예약 시간보다 일찍 끝나면 '조기 퇴실'을 눌러 주세요.",
      });
      load();
    } catch (e) {
      setError(explainError(e, "checkin"));
    }
  }

  async function checkOut(id) {
    setMsg(null);
    setError(null);
    try {
      await api.checkOut(id, token);
      setMsg({
        kind: "success",
        title: "퇴실 처리가 완료됐어요",
        message: "남은 시간은 다른 사람이 예약할 수 있게 열렸어요.",
      });
      load();
    } catch (e) {
      setError(explainError(e, "checkout"));
    }
  }

  return (
    <div>
      <div className="hero">
        <h1>내 예약</h1>
        <p className="muted" style={{ margin: 0 }}>
          예약을 확인하고 입장 처리하거나 취소할 수 있습니다.{" "}
          <Link to="/">공간 목록으로</Link>
        </p>
      </div>
      <EndReminderToggle />
      <Notice notice={confirming} onDismiss={() => setConfirming(null)} />
      <Notice notice={msg} onDismiss={() => setMsg(null)} />
      <Notice
        notice={error}
        onRetry={() => {
          setError(null);
          load();
        }}
        onDismiss={() => setError(null)}
      />
      {closedCount > 0 && (
        <div className="closed-toggle">
          <span className="muted">
            {showClosed ? `취소된 예약 ${closedCount}건을 함께 보고 있어요.` : `취소된 예약 ${closedCount}건은 숨겼어요.`}
          </span>
          <button type="button" className="ghost" onClick={toggleShowClosed}>
            {showClosed ? "취소된 예약 숨기기" : "취소된 예약 보기"}
          </button>
        </div>
      )}
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {rows.length > 0 && visibleRows.length === 0 && (
          <div className="empty-state">
            <p className="muted">진행 중인 예약이 없습니다.</p>
            <Link className="notice-link" to="/">
              공간 예약하러 가기
            </Link>
          </div>
        )}
        {rows.length === 0 && !error && (
          <div className="empty-state">
            <p className="muted">아직 예약이 없습니다.</p>
            <Link className="notice-link" to="/">
              공간 예약하러 가기
            </Link>
          </div>
        )}
        {visibleRows.map((r) => (
          <div
            key={r.id}
            className="card"
            style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}
          >
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                <strong>{r.space_name || `공간 ${r.space_id}`}</strong>
                <span className={`status-pill ${r.status}`}>{STATUS_LABELS[r.status] || r.status}</span>
              </div>
              <div className="muted" style={{ marginTop: "0.35rem", fontSize: "0.92rem" }}>
                {formatKST(r.start_at)} → {formatKST(r.end_at)} · 인원 {r.party_size}명
              </div>
              {r.status === "no_show" && (
                <div className="muted" style={{ marginTop: "0.25rem", fontSize: "0.85rem" }}>
                  입장 가능 시간 내 입장하지 않아 자동 취소되었습니다.
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {CANCELLABLE_STATUSES.includes(r.status) && (
                <button className="danger" type="button" onClick={() => askCancel(r)}>
                  취소
                </button>
              )}
              {r.status === "confirmed" && (
                <button className="success" type="button" onClick={() => checkIn(r.id)}>
                  입장
                </button>
              )}
              {r.status === "checked_in" && (
                <button className="ghost" type="button" onClick={() => checkOut(r.id)}>
                  조기 퇴실
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
