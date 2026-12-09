// 브라우저 Web Push 구독 도우미. HTTPS 또는 localhost에서만 동작한다.
import { api } from "../api/client";

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// 이 브라우저에서 알림을 쓸 수 없는 이유를 돌려준다 (쓸 수 있으면 null).
export function pushUnsupportedReason() {
  if (!window.isSecureContext) return "알림은 HTTPS 주소에서만 켤 수 있어요.";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "이 브라우저는 알림을 지원하지 않아요.";
  }
  return null;
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js");
}

export async function currentSubscription() {
  if (pushUnsupportedReason()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function enablePush(token) {
  const cfg = await api.pushConfig();
  if (!cfg.enabled) throw new Error("서버에 알림 키가 설정되지 않았어요.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("브라우저 알림 권한이 거부되었어요. 주소창의 사이트 설정에서 허용해 주세요.");
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.public_key),
    });
  }
  await api.pushSubscribe(sub.toJSON(), token);
  return cfg;
}

export async function disablePush(token) {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await api.pushUnsubscribe(sub.endpoint, token);
  } finally {
    await sub.unsubscribe();
  }
}
