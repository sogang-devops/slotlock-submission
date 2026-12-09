// 백엔드 없이 화면을 확인하기 위한 개발용 mock API.
// `npm run dev:mock`(VITE_USE_MOCK=true)일 때만 src/api/client.js가 이 모듈을 쓴다.
// 응답 모양은 backend/app/schemas 와 같고, 예약·취소·입장 같은 상태는 브라우저 localStorage에 저장한다.

const KST = "Asia/Seoul";
const STORAGE_KEY = "slotlock-mock-v1";
const ROLE_KEY = "slotlock-mock-role";
const OPEN_MIN = 6 * 60;
const CLOSE_MIN = 23 * 60;

const USERS = {
  student: { id: 1, email: "student", full_name: "Demo Student", is_admin: false },
  admin: { id: 2, email: "admin", full_name: "SlotLock Admin", is_admin: true },
};
const OTHER_USER = { id: 99, full_name: "다른 학생" };

// ---------- 시간 도구 (모두 KST 기준) ----------

function kstNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: KST,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const pad = (n) => String(n).padStart(2, "0");

function isoAt(dateStr, minutes) {
  return `${dateStr}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00+09:00`;
}

function toKstIso(ms) {
  const d = new Date(ms + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 19)}+09:00`;
}

function kstMinutesOf(iso) {
  const ms = new Date(iso).getTime() + 9 * 3600 * 1000;
  const d = new Date(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

const kstDateOf = (iso) => toKstIso(new Date(iso).getTime()).slice(0, 10);
const overlaps = (aS, aE, bS, bE) => aS < bE && aE > bS;

// ---------- 공간 데이터 (backend/app/scripts/seed.py 와 같은 구성) ----------

const STUDY_LOCATIONS = [
  ["로욜라", "만레사존"],
  ["로욜라", "인벤툼"],
];
const READING_ROOMS = [
  ["로욜라", "인벤툼 I", 113],
  ["로욜라", "인벤툼 II", 102],
  ["K관", "열람실", 311],
  ["PA관", "열람실", 101],
  ["J관", "일반열람실", 207],
  ["J관", "노트북전용실", 92],
  ["MA관", "열람실", 174],
];

const SPACES = (() => {
  const list = [];
  let id = 1;
  const push = (building, detail, label, type, capacity) => {
    list.push({
      id: id++,
      building_name: building,
      location_detail: detail,
      space_label: label,
      space_type: type,
      name: `${building} ${detail} ${label}`,
      description: null,
      capacity,
      status: "ACTIVE",
      seat_layout: null,
      location: `${building} ${detail}`,
      open_time: "06:00:00",
      close_time: "23:00:00",
      is_active: true,
    });
  };
  for (const [building, detail] of STUDY_LOCATIONS) {
    for (let n = 1; n <= 4; n += 1) push(building, detail, `스터디룸 ${n}`, "STUDY_ROOM", 10);
  }
  for (const [building, detail, count] of READING_ROOMS) {
    for (let n = 1; n <= count; n += 1) push(building, detail, `좌석 ${pad3(n)}`, "SEAT", 1);
  }
  return list;
})();

function pad3(n) {
  return String(n).padStart(3, "0");
}

const spaceById = (id) => SPACES.find((s) => s.id === Number(id));

// ---------- 상태 (localStorage) ----------

function seedReservations(nextIdRef) {
  const now = kstNow();
  const today = now.date;
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);
  const out = [];
  const add = (spaceId, date, startMin, endMin, extra = {}) => {
    const space = spaceById(spaceId);
    const user = extra.user || OTHER_USER;
    out.push({
      id: nextIdRef.value++,
      user_id: user.id,
      space_id: spaceId,
      start_at: isoAt(date, startMin),
      end_at: isoAt(date, endMin),
      status: extra.status || "confirmed",
      party_size: extra.party_size || 4,
      is_admin_block: !!extra.block,
      note: extra.note || null,
      checked_in_at: null,
      created_at: toKstIso(Date.now() - 3600 * 1000),
      space_name: space.name,
      user_name: user.full_name,
    });
  };

  // 다른 학생의 예약: 슬롯 격자에 "예약됨"이 보이도록
  add(1, today, 13 * 60, 15 * 60, { party_size: 6 });
  add(2, today, 16 * 60, 17 * 60 + 30, { party_size: 3 });
  add(5, today, 10 * 60, 12 * 60, { party_size: 8 });
  add(1, tomorrow, 10 * 60, 12 * 60, { party_size: 5 });
  add(3, tomorrow, 14 * 60, 16 * 60, { party_size: 2 });
  add(6, today, 9 * 60, 11 * 60, { block: true, user: USERS.admin, note: "기관 사전 예약", party_size: 1 });

  // 지금 사용 중인 좌석: 좌석 배치도에 "이용 불가"가 보이도록
  const start = Math.max(OPEN_MIN, Math.floor((now.minutes - 60) / 30) * 30);
  const end = Math.min(CLOSE_MIN, start + 180);
  if (end > start && now.minutes < CLOSE_MIN) {
    for (const seat of SPACES.filter((s) => s.space_type === "SEAT")) {
      const n = Number(seat.space_label.replace(/\D/g, ""));
      if (n % 7 === 5 || n % 11 === 3) add(seat.id, today, start, end, { party_size: 1 });
    }
  }

  // 데모 학생의 예약: "내 예약" 화면에 상태별로 보이도록
  add(4, tomorrow, 15 * 60, 16 * 60 + 30, { user: USERS.student, party_size: 4 });
  add(8, yesterday, 14 * 60, 16 * 60, { user: USERS.student, status: "completed", party_size: 5 });
  add(7, yesterday, 11 * 60, 12 * 60, { user: USERS.student, status: "cancelled", party_size: 2 });
  return out;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // 저장소를 못 읽으면 새로 만든다.
  }
  const nextIdRef = { value: 1 };
  const reservations = seedReservations(nextIdRef);
  return {
    reservations,
    nextId: nextIdRef.value,
    settings: { daily_reservation_limit_minutes: null, slot_minutes: 30, checkin_grace_minutes: 15 },
  };
}

let state = loadState();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 저장 실패는 무시한다. 이번 탭에서는 메모리 상태로 계속 동작한다.
  }
}

// ---------- 공통 ----------

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const later = (value) => new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), 120));
const laterFail = (err) => new Promise((_, reject) => setTimeout(() => reject(err), 120));

function currentUser(token) {
  const role = token === "mock-admin" ? "admin" : "student";
  return USERS[role];
}

function isActive(r) {
  return r.status === "confirmed" || r.status === "checked_in";
}

function spaceConflict(spaceId, startMs, endMs, exceptId) {
  return state.reservations.some(
    (r) =>
      r.space_id === spaceId &&
      r.id !== exceptId &&
      isActive(r) &&
      overlaps(startMs, endMs, new Date(r.start_at).getTime(), new Date(r.end_at).getTime())
  );
}

function withListFields(space) {
  const nowMs = Date.now();
  const busy = state.reservations.some(
    (r) =>
      r.space_id === space.id &&
      isActive(r) &&
      new Date(r.start_at).getTime() <= nowMs &&
      new Date(r.end_at).getTime() > nowMs
  );
  return { ...space, is_currently_available: !busy };
}

// ---------- API ----------

export const mockApi = {
  async register(body) {
    if (!body?.email) return laterFail(fail(422, "email is required"));
    if (["student", "admin"].includes(String(body.email).toLowerCase())) {
      return laterFail(fail(400, "Email already registered"));
    }
    return later({ id: 3, email: body.email, full_name: body.full_name, is_admin: false });
  },

  async login(loginId, password) {
    if (!loginId || !password) return laterFail(fail(422, "field required"));
    // 오류 화면을 눈으로 확인하기 위한 데모용 입력
    //   아이디 error → 서버 오류(500), 아이디 offline → 연결 실패, 비밀번호 wrong → 로그인 실패(401)
    if (loginId === "error") return laterFail(fail(500, "Internal Server Error"));
    if (loginId === "offline") {
      const err = fail(0, "Network error");
      err.network = true;
      return laterFail(err);
    }
    if (password === "wrong") return laterFail(fail(401, "이메일 또는 비밀번호가 올바르지 않습니다."));
    const role = String(loginId).toLowerCase() === "admin" ? "admin" : "student";
    try {
      localStorage.setItem(ROLE_KEY, role);
    } catch {
      // 역할 저장 실패 시 학생 계정으로 동작한다.
    }
    document.cookie = "csrf_token=mock; path=/";
    return later({ access_token: `mock-${role}`, token_type: "bearer" });
  },

  async refresh() {
    let role = "student";
    try {
      role = localStorage.getItem(ROLE_KEY) || "student";
    } catch {
      // 기본값 사용
    }
    return later({ access_token: `mock-${role}`, token_type: "bearer" });
  },

  async logout() {
    document.cookie = "csrf_token=; path=/; max-age=0";
    return later(null);
  },

  async me(token) {
    return later(currentUser(token));
  },

  async spaces() {
    return later(SPACES.map(withListFields));
  },

  async space(id) {
    const space = spaceById(id);
    if (!space) return laterFail(fail(404, "Space not found"));
    const operating_hours = Array.from({ length: 7 }, (_, day) => ({
      day_of_week: day,
      opened_at: "06:00:00",
      closed_at: "23:00:00",
    }));
    return later({ ...withListFields(space), operating_hours });
  },

  async slots(id, date) {
    const space = spaceById(id);
    if (!space) return laterFail(fail(404, "Space not found"));
    const step = state.settings.slot_minutes;
    const nowMs = Date.now();
    const slots = [];
    for (let m = OPEN_MIN; m + step <= CLOSE_MIN; m += step) {
      const start_at = isoAt(date, m);
      const end_at = isoAt(date, m + step);
      const s = new Date(start_at).getTime();
      const e = new Date(end_at).getTime();
      slots.push({ start_at, end_at, available: e > nowMs && !spaceConflict(space.id, s, e) });
    }
    return later({ space_id: space.id, date, slots });
  },

  async book(body, token) {
    const user = currentUser(token);
    const space = spaceById(body.space_id);
    if (!space) return laterFail(fail(404, "Space not found"));
    const s = new Date(body.start_at).getTime();
    const e = new Date(body.end_at).getTime();
    if (!(e > s)) return laterFail(fail(422, "end_at must be after start_at"));
    if (e <= Date.now()) return laterFail(fail(400, "종료된 시간대는 예약할 수 없습니다."));
    if (kstMinutesOf(body.start_at) < OPEN_MIN || kstMinutesOf(body.end_at) > CLOSE_MIN || kstMinutesOf(body.end_at) === 0) {
      return laterFail(fail(400, "Outside space operating hours"));
    }
    if (body.party_size > space.capacity) {
      return laterFail(fail(400, `party_size must be between 1 and this space's capacity (${space.capacity})`));
    }
    if (space.space_type === "SEAT" && kstDateOf(body.start_at) !== kstNow().date) {
      return laterFail(fail(400, "열람 좌석은 오늘만 예약할 수 있습니다."));
    }
    if (spaceConflict(space.id, s, e)) return laterFail(fail(409, "활성 예약 시간이 기존 예약 또는 사용자의 다른 예약과 겹칩니다"));

    const limit = state.settings.daily_reservation_limit_minutes;
    if (limit) {
      const day = kstDateOf(body.start_at);
      const used = state.reservations
        .filter((r) => r.user_id === user.id && isActive(r) && !r.is_admin_block && kstDateOf(r.start_at) === day)
        .reduce((sum, r) => sum + (new Date(r.end_at) - new Date(r.start_at)) / 60000, 0);
      if (used + (e - s) / 60000 > limit) {
        return laterFail(fail(400, "일일 예약 한도를 초과했습니다."));
      }
    }

    const reservation = {
      id: state.nextId++,
      user_id: user.id,
      space_id: space.id,
      start_at: body.start_at,
      end_at: body.end_at,
      status: "confirmed",
      party_size: body.party_size || 1,
      is_admin_block: false,
      note: body.note || null,
      checked_in_at: null,
      created_at: toKstIso(Date.now()),
      space_name: space.name,
      user_name: user.full_name,
    };
    state.reservations.push(reservation);
    save();
    return later(reservation);
  },

  async mine(token) {
    const user = currentUser(token);
    const rows = state.reservations
      .filter((r) => r.user_id === user.id && !r.is_admin_block)
      .sort((a, b) => new Date(b.start_at) - new Date(a.start_at));
    return later(rows);
  },

  async cancel(id, token) {
    const user = currentUser(token);
    const r = state.reservations.find((x) => x.id === Number(id));
    if (!r) return laterFail(fail(404, "Reservation not found"));
    if (r.user_id !== user.id && !user.is_admin) return laterFail(fail(403, "Not your reservation"));
    if (r.status !== "confirmed") return laterFail(fail(400, `Cannot cancel status=${r.status}`));
    r.status = "cancelled";
    save();
    return later(r);
  },

  async checkIn(id, token) {
    const user = currentUser(token);
    const r = state.reservations.find((x) => x.id === Number(id));
    if (!r || r.user_id !== user.id) return laterFail(fail(404, "Reservation not found"));
    if (r.status !== "confirmed") return laterFail(fail(400, `Cannot check in status=${r.status}`));
    const now = Date.now();
    const earliest = new Date(r.start_at).getTime() - state.settings.checkin_grace_minutes * 60000;
    if (now < earliest) return laterFail(fail(400, "Too early to check in"));
    if (now >= new Date(r.end_at).getTime()) return laterFail(fail(400, "Check-in window expired"));
    r.status = "checked_in";
    r.checked_in_at = toKstIso(now);
    save();
    return later(r);
  },

  async checkOut(id, token) {
    const user = currentUser(token);
    const r = state.reservations.find((x) => x.id === Number(id));
    if (!r || r.user_id !== user.id) return laterFail(fail(404, "Reservation not found"));
    if (r.status !== "checked_in") return laterFail(fail(400, `Cannot check out status=${r.status}`));
    r.status = "completed";
    r.end_at = toKstIso(Date.now());
    save();
    return later(r);
  },

  async settings() {
    return later(state.settings);
  },

  async updateSettings(body) {
    state.settings = { ...state.settings, ...body };
    save();
    return later({ ...state.settings, message: "설정을 저장했습니다." });
  },

  async adminReservations(date, spaceId) {
    const rows = state.reservations
      .filter((r) => kstDateOf(r.start_at) === date)
      .filter((r) => !spaceId || String(r.space_id) === String(spaceId))
      .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
    return later(rows);
  },

  async createBlock(body, token) {
    const user = currentUser(token);
    const space = spaceById(body.space_id);
    if (!space) return laterFail(fail(404, "Space not found"));
    const s = new Date(body.start_at).getTime();
    const e = new Date(body.end_at).getTime();
    if (spaceConflict(space.id, s, e)) return laterFail(fail(409, "활성 예약 시간이 기존 예약 또는 사용자의 다른 예약과 겹칩니다"));
    const block = {
      id: state.nextId++,
      user_id: user.id,
      space_id: space.id,
      start_at: body.start_at,
      end_at: body.end_at,
      status: "confirmed",
      party_size: 1,
      is_admin_block: true,
      note: body.reason || null,
      checked_in_at: null,
      created_at: toKstIso(Date.now()),
      space_name: space.name,
      user_name: user.full_name,
    };
    state.reservations.push(block);
    save();
    return later(block);
  },
};

// 여러 탭이 같은 서버를 쓰는 것처럼 보이도록, 호출할 때마다 저장된 상태를 다시 읽는다.
for (const name of Object.keys(mockApi)) {
  const original = mockApi[name];
  mockApi[name] = (...args) => {
    state = loadState();
    return original(...args);
  };
}

// 퇴실 알림(Web Push)은 실제 백엔드가 필요하다. mock 모드에서는 꺼진 상태로 보인다.
mockApi.pushConfig = () => later({ enabled: false, public_key: "", reminder_minutes: [30, 10] });
mockApi.pushSubscribe = () => laterFail(fail(503, "mock 모드에서는 알림을 켤 수 없습니다."));
mockApi.pushUnsubscribe = () => later({ deleted: false });
mockApi.pushTest = () => laterFail(fail(503, "mock 모드에서는 알림을 보낼 수 없습니다."));
