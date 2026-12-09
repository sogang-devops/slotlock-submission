// 서버 오류를 사용자가 이해할 수 있는 한국어 안내로 바꾼다.
// 반환값: { kind, title, message, actions }
//   title   무슨 일이 일어났는지
//   message 왜 그런지, 무엇을 하면 되는지
//   actions 바로 이동하거나 다시 시도하는 버튼 ({ label, to } | { label, retry } | { label, logout })

const HANGUL = /[가-힣]/;

const go = (label, to) => ({ label, to });
const retry = (label = "다시 시도") => ({ label, retry: true });
const relogin = () => ({ label: "다시 로그인", logout: true });

const error = (title, message, actions = []) => ({ kind: "error", title, message, actions });

function networkError() {
  return error(
    "서버에 연결할 수 없어요",
    "인터넷 연결을 확인한 뒤 다시 시도해 주세요. 계속되면 잠시 후에 다시 접속해 주세요.",
    [retry()]
  );
}

function serverError() {
  return error(
    "서버에 문제가 생겼어요",
    "잠시 후 다시 시도해 주세요. 계속되면 관리자에게 문의해 주세요.",
    [retry()]
  );
}

function sessionExpired() {
  return error(
    "로그인이 만료됐어요",
    "보안을 위해 일정 시간이 지나면 자동으로 로그아웃돼요. 다시 로그인하면 하던 일을 이어서 할 수 있어요.",
    [relogin()]
  );
}

function firstMatch(detail, rules) {
  for (const [pattern, build] of rules) {
    const m = detail.match(pattern);
    if (m) return build(m);
  }
  return null;
}

// 화면별로 서버 문구를 더 구체적으로 풀어쓴다.
const RULES = {
  login: [
    [/이메일 또는 비밀번호|invalid credentials/i, () =>
      error(
        "아이디 또는 비밀번호가 맞지 않아요",
        "입력한 내용을 다시 확인해 주세요. 아직 계정이 없다면 회원가입을 먼저 해 주세요.",
        [go("회원가입하기", "/register")]
      )],
    [/세션 서비스/, () =>
      error("지금은 로그인할 수 없어요", "로그인 서비스를 잠시 사용할 수 없어요. 잠시 후 다시 시도해 주세요.", [retry()])],
  ],
  register: [
    [/already registered/i, () =>
      error(
        "이미 가입된 이메일이에요",
        "같은 이메일로 만든 계정이 있어요. 로그인하거나 다른 이메일로 가입해 주세요.",
        [go("로그인하러 가기", "/login")]
      )],
    [/at least 6|min_length|6 characters/i, () =>
      error("비밀번호가 너무 짧아요", "비밀번호는 6자 이상으로 입력해 주세요.")],
    [/email/i, () =>
      error("이메일 형식이 올바르지 않아요", "이름@도메인 형식으로 입력해 주세요. 예: student@example.org")],
    [/at least 1|field required|required/i, () =>
      error("비어 있는 항목이 있어요", "이름, 이메일, 비밀번호를 모두 입력해 주세요.")],
  ],
  book: [
    [/겹칩니다|already (reserved|booked)|overlap/i, () =>
      error(
        "이미 예약된 시간이에요",
        "선택한 시간이 다른 사람의 예약, 또는 내 다른 예약과 겹쳐요. 시간표를 새로 불러온 뒤 다른 시간을 골라 주세요.",
        [retry("시간표 새로고침"), go("내 예약 확인", "/mine")]
      )],
    [/일일 예약 한도/, () =>
      error(
        "하루 예약 한도를 넘었어요",
        "하루에 예약할 수 있는 시간을 모두 사용했어요. 다른 날짜를 고르거나, 내 예약을 확인해 보세요.",
        [go("내 예약 확인", "/mine")]
      )],
    [/열람 좌석은 오늘만/, () =>
      error("좌석은 오늘만 예약할 수 있어요", "열람 좌석은 당일 실시간으로만 예약돼요. 오늘 시간표에서 선택해 주세요.", [retry("오늘 시간표 보기")])],
    [/종료된 시간대|지난 시간/, () =>
      error("이미 지난 시간이에요", "지금 이후 시간만 예약할 수 있어요. 시간표를 새로 불러온 뒤 다시 선택해 주세요.", [retry("시간표 새로고침")])],
    [/Outside space operating hours/i, () =>
      error("운영 시간이 아니에요", "이 공간은 운영 시간 안에서만 예약할 수 있어요. 시간표에 표시된 시간 중에서 선택해 주세요.", [retry("시간표 새로고침")])],
    [/closed on this day/i, () =>
      error("이날은 운영하지 않아요", "휴무일에는 예약할 수 없어요. 다른 날짜를 선택해 주세요.")],
    [/party_size must be between 1 and .*\((\d+)\)/i, (m) =>
      error("이용 인원이 맞지 않아요", `이 공간은 최대 ${m[1]}명까지 이용할 수 있어요. 인원을 1명에서 ${m[1]}명 사이로 입력해 주세요.`)],
    [/예약 시각은 (\d+)분 단위/, (m) =>
      error("예약 시간 단위가 맞지 않아요", `예약은 ${m[1]}분 단위로만 할 수 있어요. 시간표에서 다시 선택해 주세요.`, [retry("시간표 새로고침")])],
    [/same day/i, () =>
      error("하루를 넘겨서 예약할 수 없어요", "시작과 종료가 같은 날이어야 해요. 한 날짜 안에서 시간을 선택해 주세요.")],
    [/end_at must be after start_at/i, () =>
      error("시간을 다시 선택해 주세요", "종료 시간이 시작 시간보다 늦어야 해요.")],
  ],
  block: [
    [/겹칩니다|already (reserved|booked)|overlap/i, () =>
      error(
        "이미 예약이 있는 시간이에요",
        "이 시간에는 예약이 있어서 차단할 수 없어요. 예약 현황에서 해당 예약을 먼저 취소해 주세요.",
        [go("예약 현황 보기", "/admin/reservations")]
      )],
  ],
  cancel: [
    [/Cannot cancel/i, () =>
      error("취소할 수 없는 예약이에요", "이미 취소됐거나 끝난 예약이에요. 목록을 새로고침해서 현재 상태를 확인해 주세요.", [retry("목록 새로고침")])],
    [/Not your reservation/i, () =>
      error("내 예약이 아니에요", "본인이 만든 예약만 취소할 수 있어요.")],
  ],
  checkin: [
    [/Too early/i, () =>
      error("아직 입장할 수 없어요", "예약 시작 시간 직전부터 입장할 수 있어요. 시작 시간이 가까워지면 다시 눌러 주세요.")],
    [/window expired/i, () =>
      error(
        "입장 가능 시간이 지났어요",
        "시간 안에 입장하지 않으면 예약이 자동으로 취소돼요. 내 예약에서 현재 상태를 확인해 주세요.",
        [retry("목록 새로고침")]
      )],
    [/Cannot check in/i, () =>
      error("입장할 수 없는 예약이에요", "확정된 예약만 입장할 수 있어요. 목록을 새로고침해서 상태를 확인해 주세요.", [retry("목록 새로고침")])],
    [/Not your reservation/i, () =>
      error("내 예약이 아니에요", "본인이 만든 예약만 입장 처리할 수 있어요.")],
  ],
  checkout: [
    [/Cannot check out/i, () =>
      error("퇴실 처리할 수 없어요", "입장한 예약만 조기 퇴실할 수 있어요. 목록을 새로고침해서 상태를 확인해 주세요.", [retry("목록 새로고침")])],
    [/Not your reservation/i, () =>
      error("내 예약이 아니에요", "본인이 만든 예약만 퇴실 처리할 수 있어요.")],
  ],
  space: [
    [/not found/i, () =>
      error("찾을 수 없는 공간이에요", "삭제됐거나 주소가 잘못된 공간이에요. 공간 목록에서 다시 선택해 주세요.", [go("공간 목록으로", "/")])],
  ],
  settings: [
    [/30분 배수/, () =>
      error("슬롯 단위를 확인해 주세요", "예약 슬롯 단위는 30분의 배수(30분, 60분 등)여야 해요.")],
  ],
};

// 화면 이름 → 실패했을 때의 기본 제목과 재시도 여부
const CONTEXT_TITLES = {
  login: "로그인하지 못했어요",
  register: "가입하지 못했어요",
  spaces: "공간 목록을 불러오지 못했어요",
  space: "공간 정보를 불러오지 못했어요",
  book: "예약하지 못했어요",
  block: "시간을 차단하지 못했어요",
  mine: "내 예약을 불러오지 못했어요",
  cancel: "예약을 취소하지 못했어요",
  checkin: "입장 처리하지 못했어요",
  checkout: "퇴실 처리하지 못했어요",
  "admin-list": "예약 현황을 불러오지 못했어요",
  settings: "설정을 처리하지 못했어요",
};

export function explainError(err, context = "") {
  const status = err?.status ?? 0;
  const detail = typeof err?.message === "string" ? err.message : "";

  if (err?.network || status === 0) return networkError();

  // 로그인 화면의 401은 "세션 만료"가 아니라 "계정 정보가 틀림"이다.
  if (status === 401 && context !== "login" && context !== "register") return sessionExpired();

  const matched = firstMatch(detail, RULES[context] || []);
  if (matched) return matched;

  if (status === 401) {
    return error("아이디 또는 비밀번호가 맞지 않아요", "입력한 내용을 다시 확인해 주세요.", [go("회원가입하기", "/register")]);
  }
  if (status === 403) {
    if (/admin only/i.test(detail)) {
      return error("관리자만 사용할 수 있어요", "이 기능은 관리자 계정에서만 쓸 수 있어요.", [go("공간 목록으로", "/")]);
    }
    return error("권한이 없어요", "이 작업을 할 수 있는 계정이 아니에요. 계정을 확인해 주세요.");
  }
  if (status === 404) {
    return error("찾을 수 없어요", "요청한 정보가 없어요. 이미 삭제됐거나 주소가 잘못됐을 수 있어요.", [go("공간 목록으로", "/")]);
  }
  if (status >= 500) return serverError();

  const title = CONTEXT_TITLES[context] || "요청을 처리하지 못했어요";

  // 서버가 이미 한국어로 알려준 문구는 그대로 쓴다. (예: 서버가 혼잡해요)
  if (HANGUL.test(detail)) {
    const busy = /혼잡|사용할 수 없/.test(detail);
    return error(busy ? "지금은 서버가 혼잡해요" : title, detail, busy ? [retry()] : []);
  }

  if (status === 409) {
    return error("다른 요청과 충돌했어요", "방금 다른 변경이 있었어요. 화면을 새로고침한 뒤 다시 시도해 주세요.", [retry("새로고침")]);
  }
  if (status === 422 || status === 400) {
    return error(title, "입력한 내용을 확인한 뒤 다시 시도해 주세요.");
  }
  return error(title, "잠시 후 다시 시도해 주세요. 계속되면 관리자에게 문의해 주세요.", [retry()]);
}
