import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import { explainError } from "../lib/messages";

function todayKST() {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date());
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

function slotClassName(slot, isSelected, isMine) {
  if (isSelected) return "slot slot-selected";
  if (isMine) return "slot slot-mine";
  if (slot.available) return "slot slot-available";
  return "slot slot-booked";
}

const KST_HOUR_FORMAT = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Seoul",
});

function isAfternoon(iso) {
  return Number(KST_HOUR_FORMAT.format(new Date(iso))) >= 12;
}

function formatClock(iso) {
  return new Date(iso).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  });
}

// 시작 칸을 고른 뒤 길이를 한 번에 정하는 버튼 (베타 피드백 ③)
const QUICK_DURATIONS = [60, 90, 120];

function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

function displaySpaceName(name) {
  const romanNumbers = { I: "1", II: "2", III: "3", IV: "4" };
  return name?.replace(/\b(IV|III|II|I)\b/g, (roman) => romanNumbers[roman]) || "공간";
}

export default function SpaceDetailPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const isAdmin = !!user?.is_admin;
  const [space, setSpace] = useState(null);
  const [date, setDate] = useState(todayKST());
  const [slots, setSlots] = useState([]);
  const [mineStarts, setMineStarts] = useState(new Set());
  const [selected, setSelected] = useState([]);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [partySize, setPartySize] = useState(1);
  const [blockReason, setBlockReason] = useState("");
  const [blocking, setBlocking] = useState(false);
  const isSeat = space?.space_type === "SEAT";

  function load() {
    setError(null);
    Promise.all([api.space(id, token), api.slots(id, date, token), api.mine(token).catch(() => [])])
      .then(([sp, sl, mine]) => {
        setSpace(sp);
        setPartySize((prev) => Math.min(prev, sp.capacity));
        const list = sl.slots || [];
        setSlots(list);
        setSelected([]);
        const mineSet = new Set();
        const dayMine = (mine || []).filter(
          (r) =>
            String(r.space_id) === String(id) &&
            (r.status === "confirmed" || r.status === "checked_in")
        );
        for (const slot of list) {
          const s0 = new Date(slot.start_at).getTime();
          const s1 = new Date(slot.end_at).getTime();
          for (const r of dayMine) {
            const r0 = new Date(r.start_at).getTime();
            const r1 = new Date(r.end_at).getTime();
            if (overlaps(s0, s1, r0, r1)) {
              mineSet.add(slot.start_at);
              break;
            }
          }
        }
        setMineStarts(mineSet);
      })
      .catch((e) => setError(explainError(e, "space")));
  }

  useEffect(load, [id, date, token]);

  useEffect(() => {
    if (space?.space_type === "SEAT" && date !== todayKST()) {
      setDate(todayKST());
    }
  }, [space?.space_type, date]);

  // 선택한 슬롯은 시간순으로 연속되어 있으므로 첫·마지막 항목이 예약 범위의 경계다.
  const selectedRange = useMemo(() => {
    if (!selected.length) return null;
    const first = slots.find((s) => s.start_at === selected[0]);
    const last = slots.find((s) => s.start_at === selected[selected.length - 1]);
    if (!first || !last) return null;
    return { start_at: first.start_at, end_at: last.end_at };
  }, [selected, slots]);

  const morningSlots = useMemo(() => slots.filter((s) => !isAfternoon(s.start_at)), [slots]);
  const afternoonSlots = useMemo(() => slots.filter((s) => isAfternoon(s.start_at)), [slots]);

  // 슬롯 길이는 서버가 반환한 값으로 계산한다.
  const slotMinutes = slots.length
    ? (new Date(slots[0].end_at) - new Date(slots[0].start_at)) / 60000
    : 30;

  // 시작·끝 슬롯을 클릭하면 그 사이의 연속된 슬롯을 한 번에 선택한다.
  function toggle(slot) {
    setMsg(null);

    if (selected.includes(slot.start_at)) {
      setError(null);
      const idx = selected.indexOf(slot.start_at);
      if (idx === 0) {
        setSelected(selected.slice(1));
      } else if (idx === selected.length - 1) {
        setSelected(selected.slice(0, -1));
      } else {
        setSelected([]);
      }
      return;
    }

    if (!slot.available) return;

    if (selected.length === 0) {
      setError(null);
      setSelected([slot.start_at]);
      return;
    }

    const anchorIndex = slots.findIndex((s) => s.start_at === selected[0]);
    const targetIndex = slots.findIndex((s) => s.start_at === slot.start_at);
    const [lo, hi] = anchorIndex < targetIndex ? [anchorIndex, targetIndex] : [targetIndex, anchorIndex];
    const range = slots.slice(lo, hi + 1);

    if (range.some((s) => !s.available)) {
      setError({
        kind: "error",
        title: "이 구간은 선택할 수 없어요",
        message: "선택한 구간 안에 이미 예약됐거나 지난 시간이 들어 있어요. 이어서 예약 가능한 시간만 골라 주세요.",
      });
      return;
    }
    setError(null);
    setSelected(range.map((s) => s.start_at));
  }

  // 첫 번째로 고른 칸을 시작으로 두고, 정한 길이만큼 이어지는 칸을 한 번에 고른다.
  function selectDuration(minutes) {
    if (!selected.length) return;
    setMsg(null);
    const startIndex = slots.findIndex((s) => s.start_at === selected[0]);
    const count = Math.round(minutes / slotMinutes);
    const range = slots.slice(startIndex, startIndex + count);
    if (startIndex < 0 || range.length < count || range.some((s) => !s.available)) {
      setError({
        kind: "error",
        title: `${formatClock(selected[0])}부터 ${durationLabel(minutes)}은 예약할 수 없어요`,
        message: "중간에 이미 예약된 시간이 있거나 운영시간을 넘어가요. 더 짧게 고르거나 시작 시간을 바꿔 주세요.",
      });
      return;
    }
    setError(null);
    setSelected(range.map((s) => s.start_at));
  }

  function renderSlot(slot) {
    const label = new Date(slot.start_at).toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Seoul",
    });
    const isSel = selected.includes(slot.start_at);
    const isMine = mineStarts.has(slot.start_at);

    return (
      <button
        key={slot.start_at}
        type="button"
        className={slotClassName(slot, isSel, isMine)}
        onClick={() => toggle(slot)}
        disabled={!slot.available && !isSel}
        title={isMine ? "내 예약" : slot.available ? "예약 가능" : "예약 불가"}
      >
        {label}
      </button>
    );
  }

  async function book() {
    if (!selectedRange) return;
    const range = selectedRange;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const created = await api.book(
        {
          space_id: Number(id),
          start_at: range.start_at,
          end_at: range.end_at,
          party_size: partySize,
        },
        token
      );
      setMsg({
        kind: "success",
        title: "예약이 완료됐어요",
        message: "이용 시간이 되면 내 예약에서 입장 처리를 해 주세요.",
        actions: [
          { label: "내 예약 보기", to: "/mine" },
          { label: "방금 예약 취소", tone: "danger", onClick: () => askCancelBooked(created) },
        ],
      });
      load();
    } catch (err) {
      setError(explainError(err, "book"));
    } finally {
      setBusy(false);
    }
  }

  // 예약 직후 잘못 잡은 경우 내 예약 화면까지 가지 않고 바로 취소한다 (베타 피드백 ①).
  function askCancelBooked(reservation) {
    setError(null);
    setMsg({
      kind: "confirm",
      title: "방금 한 예약을 취소할까요?",
      message: `${formatClock(reservation.start_at)} ~ ${formatClock(reservation.end_at)} 예약이 취소돼요. 취소한 예약은 되돌릴 수 없어요.`,
      dismissLabel: "돌아가기",
      actions: [{ label: "예약 취소하기", tone: "danger", onClick: () => cancelBooked(reservation.id) }],
    });
  }

  async function cancelBooked(reservationId) {
    setMsg(null);
    setError(null);
    try {
      await api.cancel(reservationId, token);
      setMsg({
        kind: "success",
        title: "예약을 취소했어요",
        message: "다시 시간을 골라 예약할 수 있어요.",
      });
      load();
    } catch (err) {
      setError(explainError(err, "cancel"));
    }
  }

  async function blockSelection() {
    if (!selectedRange) return;
    setBlocking(true);
    setError(null);
    setMsg(null);
    try {
      await api.createBlock(
        {
          space_id: Number(id),
          start_at: selectedRange.start_at,
          end_at: selectedRange.end_at,
          reason: blockReason || null,
        },
        token
      );
      setMsg({
        kind: "success",
        title: "선택한 시간을 차단했어요",
        message: "차단한 시간에는 아무도 이 공간을 예약할 수 없어요. 차단을 풀려면 예약 현황에서 취소해 주세요.",
        actions: [{ label: "예약 현황 보기", to: "/admin/reservations" }],
      });
      setBlockReason("");
      load();
    } catch (err) {
      setError(explainError(err, "block"));
    } finally {
      setBlocking(false);
    }
  }

  return (
    <div>
      <p style={{ marginBottom: "0.5rem" }}>
        <Link to="/">← 공간 목록</Link>
      </p>
      <div className="hero">
        <h1>{displaySpaceName(space?.name)}</h1>
        {space && (
          <p className="muted" style={{ margin: 0 }}>
            운영시간 {space.open_time?.slice(0, 5)}–{space.close_time?.slice(0, 5)}
          </p>
        )}
      </div>

      <div className="toolbar">
        {isSeat ? (
          <div className="realtime-seat-notice">
            <strong>실시간 좌석 예약</strong>
            <span>오늘의 시작 시간과 종료 시간을 선택해 주세요.</span>
          </div>
        ) : (
          <label style={{ minWidth: 160 }}>
            날짜 (KST)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        {!isSeat && (
          <label style={{ minWidth: 110 }}>
            이용 인원
            <input
              type="number"
              min="1"
              max={space?.capacity || 1}
              value={partySize}
              onChange={(e) => setPartySize(Number(e.target.value) || 1)}
            />
          </label>
        )}
        <button type="button" className="ghost" onClick={load}>
          새로고침
        </button>
        <button type="button" className="book-button" onClick={book} disabled={!selectedRange || busy}>
          {busy ? "예약 중…" : `선택 예약 (${selected.length * slotMinutes}분)`}
        </button>
      </div>
      {isAdmin && (
        <div className="toolbar" style={{ marginTop: "-0.5rem" }}>
          <label style={{ minWidth: 220, flex: 1 }}>
            차단 사유 (예: 기관 사전 예약)
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="선택 사항"
            />
          </label>
          <button
            type="button"
            className="ghost"
            onClick={blockSelection}
            disabled={!selectedRange || blocking}
          >
            {blocking ? "차단 중…" : "선택 구간 차단"}
          </button>
        </div>
      )}

      <Notice notice={msg} onDismiss={() => setMsg(null)} />
      <Notice notice={error} onRetry={load} onDismiss={() => setError(null)} />

      <div className="slot-legend">
        <span>
          <i className="legend-available" />
          예약 가능
        </span>
        <span>
          <i className="legend-selected" />
          선택됨
        </span>
        <span>
          <i className="legend-mine" />
          내 예약
        </span>
        <span>
          <i className="legend-booked" />
          예약됨/지난 시간
        </span>
      </div>
      <p style={{ fontSize: "0.95rem", fontWeight: 600, margin: "0.95rem 0 0.9rem" }}>
        {selectedRange
          ? `선택한 시간: ${formatClock(selectedRange.start_at)} ~ ${formatClock(selectedRange.end_at)} (${
              selected.length * slotMinutes
            }분)`
          : "시작 시간과 종료 시간을 선택해 주세요."}
      </p>
      {selected.length > 0 ? (
        <div className="duration-picker">
          <span className="muted">{formatClock(selected[0])}부터</span>
          {QUICK_DURATIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className={selected.length * slotMinutes === minutes ? "" : "ghost"}
              onClick={() => selectDuration(minutes)}
            >
              {durationLabel(minutes)}
            </button>
          ))}
        </div>
      ) : (
        slots.length > 0 && (
          <p className="muted slot-hint">
            시작 칸을 누른 뒤 끝 칸을 누르면 사이 시간이 한 번에 선택돼요. 시작 칸만 누르고 길이 버튼을 써도 돼요.
          </p>
        )
      )}

      {morningSlots.length > 0 && (
        <div className="slot-section">
          <h2 className="slot-section-title">오전</h2>
          <div className="slot-grid">{morningSlots.map((slot) => renderSlot(slot))}</div>
        </div>
      )}
      {afternoonSlots.length > 0 && (
        <div className="slot-section">
          <h2 className="slot-section-title">오후</h2>
          <div className="slot-grid">{afternoonSlots.map((slot) => renderSlot(slot))}</div>
        </div>
      )}
      {slots.length === 0 && !error && <p className="muted">이 날짜에 표시할 슬롯이 없습니다.</p>}
    </div>
  );
}
