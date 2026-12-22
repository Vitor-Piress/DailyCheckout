import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  ManagementPrivacyContext,
  type ManagementPrivacyContextValue,
} from "./privacyContext";

const PRIVACY_STORAGE_KEY = "dailycheckout.management-privacy";

function readInitialPrivacyPreference(): boolean {
  try {
    return window.localStorage.getItem(PRIVACY_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function ManagementPrivacyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [hideMonetaryValues, setHideMonetaryValues] = useState<boolean>(
    readInitialPrivacyPreference,
  );

  const toggleHideMonetaryValues = useCallback(() => {
    setHideMonetaryValues((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota or private browsing errors.
      }
      return next;
    });
  }, []);

  const value = useMemo<ManagementPrivacyContextValue>(
    () => ({ hideMonetaryValues, toggleHideMonetaryValues }),
    [hideMonetaryValues, toggleHideMonetaryValues],
  );

  return (
    <ManagementPrivacyContext.Provider value={value}>
      {children}
    </ManagementPrivacyContext.Provider>
  );
}
