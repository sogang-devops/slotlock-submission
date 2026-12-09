import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import { explainError } from "../lib/messages";

const SLOT_MINUTE_OPTIONS = [30, 60];
function slotLabel(minutes) {
  return minutes % 60 === 0 ? `${minutes / 60}시간` : `${minutes}분`;
}

// 저장된 값이 선택지에 없더라도 변경 과정에서 유실되지 않게 한다.
function withCurrentValue(options, current) {
  const n = Number(current);
  return options.includes(n) ? options : [...options, n].sort((a, b) => a - b);
}

export default function AdminSettingsPage() {
  const { token } = useAuth();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);

  function loadSettings() {
    setLoading(true);
    setError(null);
    api
      .settings(token)
      .then(setForm)
      .catch((e) => setError(explainError(e, "settings")))
      .finally(() => setLoading(false));
  }

  useEffect(loadSettings, [token]);

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMsg(null);
    try {
      const saved = await api.updateSettings(
        {
          daily_reservation_limit_minutes:
            form.daily_reservation_limit_minutes === null
              ? null
              : Number(form.daily_reservation_limit_minutes),
          slot_minutes: Number(form.slot_minutes),
          checkin_grace_minutes: Number(form.checkin_grace_minutes),
        },
        token
      );
      setForm(saved);
      setMsg({
        kind: "success",
        title: "설정을 저장했어요",
        message: "바꾼 예약 규칙이 저장됐어요.",
        actions: [{ label: "예약 현황 보기", to: "/admin/reservations" }],
      });
    } catch (err) {
      setError(explainError(err, "settings"));
    } finally {
      setSaving(false);
    }
  }

  const slotOptions = form ? withCurrentValue(SLOT_MINUTE_OPTIONS, form.slot_minutes) : SLOT_MINUTE_OPTIONS;

  return (
    <div>
      <div className="hero">
        <span className="eyebrow">관리자</span>
        <h1>예약 규칙 설정</h1>
        <p className="muted" style={{ margin: 0 }}>
          일일 예약 한도, 슬롯 단위, 입장 유예 시간을 조정합니다.
        </p>
      </div>

      {loading && <p className="muted">불러오는 중…</p>}
      <Notice notice={msg} onDismiss={() => setMsg(null)} />
      <Notice notice={error} onRetry={loadSettings} onDismiss={() => setError(null)} />

      {form && (
        <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: "1.1rem", maxWidth: 480 }}>
          <label>
            일일 예약 한도 (분)
            <input
              type="number"
              min="30"
              max="1440"
              step="30"
              value={form.daily_reservation_limit_minutes ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  daily_reservation_limit_minutes: e.target.value === "" ? null : e.target.value,
                })
              }
              placeholder="비워 두면 제한 없음"
            />
          </label>
          <label>
            슬롯 단위
            <select
              value={form.slot_minutes}
              onChange={(e) => setForm({ ...form, slot_minutes: e.target.value })}
            >
              {slotOptions.map((m) => (
                <option key={m} value={m}>
                  {slotLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <label>
            입장 유예 시간 (분)
            <input
              type="number"
              min="0"
              max="180"
              step="1"
              value={form.checkin_grace_minutes}
              onChange={(e) => setForm({ ...form, checkin_grace_minutes: e.target.value })}
              required
            />
          </label>

          <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
            비워 두면 일일 예약 시간에 제한을 두지 않습니다.
          </p>

          <button type="submit" disabled={saving}>
            {saving ? "저장 중…" : "저장"}
          </button>
        </form>
      )}
    </div>
  );
}
