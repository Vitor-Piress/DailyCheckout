import { useEffect, useRef } from "react";
import { toast } from "sonner";

const MIN_CHECK_INTERVAL_MS = 30_000;
const POLL_INTERVAL_MS = 5 * 60_000;
const UPDATE_TOAST_ID = "app-update";

function extractBuildId(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "buildId" in payload &&
    typeof payload.buildId === "string"
  ) {
    const trimmed = payload.buildId.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

export function useAppUpdatePrompt() {
  const lastCheckAtRef = useRef(0);
  const updatePromptShownRef = useRef(false);

  useEffect(() => {
    if (import.meta.env.DEV) {
      return;
    }

    let active = true;

    function promptAppUpdate() {
      if (!active || updatePromptShownRef.current) {
        return;
      }
      updatePromptShownRef.current = true;
      toast("Nova atualização disponível", {
        id: UPDATE_TOAST_ID,
        duration: Infinity,
        description: "Toque em atualizar para carregar a versão mais recente.",
        action: {
          label: "Atualizar",
          onClick: () => {
            window.location.reload();
          },
        },
      });
    }

    async function checkForUpdate(force = false) {
      if (!active || updatePromptShownRef.current || !navigator.onLine) {
        return;
      }
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_INTERVAL_MS) {
        return;
      }
      lastCheckAtRef.current = now;

      try {
        const response = await fetch(`/version.json?t=${now}`, {
          cache: "no-store",
          headers: {
            "Cache-Control": "no-cache",
          },
        });
        if (!response.ok) {
          return;
        }
        const payload: unknown = await response.json();
        const remoteBuildId = extractBuildId(payload);
        if (remoteBuildId && remoteBuildId !== __APP_BUILD_ID__) {
          promptAppUpdate();
        }
      } catch (error) {
        console.debug("Falha ao verificar atualização do app:", error);
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void checkForUpdate();
      }
    }

    function handleFocus() {
      void checkForUpdate();
    }

    function handleOnline() {
      void checkForUpdate(true);
    }

    function handlePreloadError(event: Event) {
      event.preventDefault();
      promptAppUpdate();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);
    window.addEventListener("vite:preloadError", handlePreloadError);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkForUpdate();
      }
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("vite:preloadError", handlePreloadError);
      window.clearInterval(intervalId);
    };
  }, []);
}
