import {
  getPushPublicKey,
  registerPushSubscription,
  unregisterPushSubscription,
} from "../api/dailyCheckoutApi";

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIosNonStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const navigatorWithStandalone = navigator as Navigator & {
    standalone?: boolean;
  };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigatorWithStandalone.standalone === true;
  return isIos && !isStandalone;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
  });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) {
    return null;
  }
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) {
    return null;
  }
  return registration.pushManager.getSubscription();
}

export type EnablePushResult =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "ios_pwa" | "denied" | "not_configured" | "error"; message: string };

export async function enablePushNotifications(): Promise<EnablePushResult> {
  if (isIosNonStandalone()) {
    return {
      ok: false,
      reason: "ios_pwa",
      message:
        "No iPhone/iPad, adicione o app à Tela de Início para ativar notificações push.",
    };
  }

  if (!isPushSupported()) {
    return {
      ok: false,
      reason: "unsupported",
      message: "Este navegador não suporta notificações push.",
    };
  }

  const keyInfo = await getPushPublicKey();
  if (!keyInfo.enabled || !keyInfo.publicKey) {
    return {
      ok: false,
      reason: "not_configured",
      message: "Notificações push ainda não estão configuradas no servidor.",
    };
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();

  if (permission !== "granted") {
    return {
      ok: false,
      reason: "denied",
      message:
        "Permissão de notificações bloqueada. Libere nas configurações do navegador.",
    };
  }

  const registration = await registerServiceWorker();
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey),
    }));

  const p256dh = arrayBufferToBase64Url(subscription.getKey("p256dh"));
  const auth = arrayBufferToBase64Url(subscription.getKey("auth"));

  if (!p256dh || !auth) {
    return {
      ok: false,
      reason: "error",
      message: "Não foi possível obter as chaves de criptografia do navegador.",
    };
  }

  await registerPushSubscription({
    endpoint: subscription.endpoint,
    keys: { p256dh, auth },
  });

  return { ok: true };
}

export async function disablePushNotifications(): Promise<void> {
  if (!isPushSupported()) {
    return;
  }
  const existing = await getExistingPushSubscription();
  if (!existing) {
    return;
  }
  const endpoint = existing.endpoint;
  try {
    await unregisterPushSubscription(endpoint);
  } finally {
    await existing.unsubscribe();
  }
}
