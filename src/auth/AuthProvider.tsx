import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, warmUpApi } from "../api/client";
import { getCurrentUserProfile } from "../api/dailyCheckoutApi";
import { queryClient } from "../api/queryClient";
import type { UserProfile } from "../api/types";
import { isUserRole, type UserRole } from "./roles";
import { authClient } from "./authClient";
import { AuthContext } from "./authContext";
import type { AuthUser } from "./authClient";

const PROFILE_CACHE_KEY = "dailycheckout.profile-cache";
const PROFILE_CACHE_TTL_MS = 30 * 60_000;

function readCachedProfile(authUserId: string): UserProfile | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.cachedAt !== "number" ||
      Date.now() - record.cachedAt > PROFILE_CACHE_TTL_MS
    ) {
      window.sessionStorage.removeItem(PROFILE_CACHE_KEY);
      return null;
    }
    const profile = record.profile;
    if (typeof profile !== "object" || profile === null) {
      return null;
    }
    const p = profile as Record<string, unknown>;
    if (
      typeof p.id !== "string" ||
      typeof p.authUserId !== "string" ||
      typeof p.name !== "string" ||
      !isUserRole(p.role) ||
      p.authUserId !== authUserId
    ) {
      return null;
    }
    return {
      id: p.id,
      authUserId: p.authUserId,
      name: p.name,
      role: p.role,
    };
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: UserProfile): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(
      PROFILE_CACHE_KEY,
      JSON.stringify({ profile, cachedAt: Date.now() }),
    );
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

function clearCachedProfile(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    setRoleLoading(true);
    try {
      const nextProfile = await getCurrentUserProfile();
      writeCachedProfile(nextProfile);
      setProfile(nextProfile);
      setRole(nextProfile.role);
    } finally {
      setRoleLoading(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const { data, error } = await authClient.getSession();
    if (error) {
      clearCachedProfile();
      setUser(null);
      throw error;
    }
    const nextUser = data?.user ?? null;
    setUser(nextUser);
    if (!nextUser) {
      clearCachedProfile();
      setProfile(null);
      setRole(null);
      setRoleLoading(false);
      return;
    }
    setProfile(null);
    setRole(null);
    await refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    let active = true;

    warmUpApi();

    void authClient
      .getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          clearCachedProfile();
          setUser(null);
          throw error;
        }
        const nextUser = data?.user ?? null;
        setUser(nextUser);
        if (!nextUser) {
          clearCachedProfile();
          setProfile(null);
          setRole(null);
          return;
        }

        const cachedProfile = readCachedProfile(nextUser.id);
        if (cachedProfile) {
          setProfile(cachedProfile);
          setRole(cachedProfile.role);
          setLoading(false);
          setRoleLoading(false);

          void getCurrentUserProfile()
            .then((freshProfile) => {
              if (!active) return;
              writeCachedProfile(freshProfile);
              setProfile(freshProfile);
              setRole(freshProfile.role);
            })
            .catch((cause: unknown) => {
              if (!active) return;
              if (
                cause instanceof ApiError &&
                (cause.status === 401 || cause.status === 403)
              ) {
                clearCachedProfile();
                setProfile(null);
                setRole(null);
                setSessionMessage(
                  "Não foi possível validar seu perfil de acesso. Tente novamente.",
                );
              }
            });
          return;
        }

        setRole(null);
        const freshProfile = await getCurrentUserProfile();
        if (active) {
          writeCachedProfile(freshProfile);
          setProfile(freshProfile);
          setRole(freshProfile.role);
        }
      })
      .catch((cause: unknown) => {
        console.error("Não foi possível restaurar a sessão:", cause);
        if (active) {
          setRole(null);
          setSessionMessage(
            "Não foi possível carregar seu perfil de acesso. Tente novamente.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRoleLoading(false);
        }
      });

    function handleSessionExpired() {
      clearCachedProfile();
      queryClient.clear();
      setUser(null);
      setProfile(null);
      setRole(null);
      setRoleLoading(false);
      setSessionMessage("Sua sessão expirou. Faça login novamente.");
    }

    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () => {
      active = false;
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, []);

  const signOut = useCallback(async () => {
    clearCachedProfile();
    queryClient.clear();
    await authClient.signOut();
    setUser(null);
    setProfile(null);
    setRole(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      role,
      profile,
      roleLoading,
      loading,
      sessionMessage,
      clearSessionMessage: () => setSessionMessage(null),
      refreshProfile,
      refreshSession,
      signOut,
    }),
    [
      loading,
      profile,
      refreshProfile,
      refreshSession,
      role,
      roleLoading,
      sessionMessage,
      signOut,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
