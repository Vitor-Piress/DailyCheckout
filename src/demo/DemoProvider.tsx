import { useCallback, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { queryClient } from "../api/queryClient";
import type { AuthUser } from "../auth/authClient";
import { AuthContext, type AuthContextValue } from "../auth/authContext";
import type { UserRole } from "../auth/roles";
import { DemoContext, type DemoContextValue } from "./demoContext";
import {
  getDemoActiveRole,
  getDemoUserAccount,
  resetDemoStore,
  setDemoActiveRole,
} from "./demoStore";
import { DemoToolbar } from "./DemoToolbar";

function getInitialCleanMode(search: string): boolean {
  return new URLSearchParams(search).get("clean") === "1";
}

function getRequestedRoleFromSearch(search: string): UserRole | null {
  const role = new URLSearchParams(search).get("role");
  if (role === "admin") return "admin";
  if (role === "daily_operator" || role === "operator") {
    return "daily_operator";
  }
  return null;
}

const DEMO_USER_TIMESTAMP = new Date("2026-01-01T12:00:00.000Z");

export default function DemoProvider() {
  const location = useLocation();
  const navigate = useNavigate();

  const [demoRole, setDemoRoleState] = useState<UserRole>(() => {
    const requestedRole = getRequestedRoleFromSearch(location.search);
    if (requestedRole) {
      setDemoActiveRole(requestedRole);
      return requestedRole;
    }
    return getDemoActiveRole();
  });
  const [resetVersion, setResetVersion] = useState(0);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const [cleanMode] = useState(() => getInitialCleanMode(location.search));

  const setDemoRole = useCallback((nextRole: UserRole) => {
    setDemoActiveRole(nextRole);
    setDemoRoleState(nextRole);
  }, []);

  const resetDemo = useCallback(() => {
    resetDemoStore(true);
    setResetVersion((current) => current + 1);
    void queryClient.invalidateQueries();
  }, []);

  const demoContextValue = useMemo<DemoContextValue>(
    () => ({
      isDemo: true,
      basePath: "/demo",
      demoRole,
      setDemoRole,
      resetDemo,
      resetVersion,
      toolbarHidden,
      setToolbarHidden,
      cleanMode,
    }),
    [cleanMode, demoRole, resetDemo, resetVersion, setDemoRole, toolbarHidden],
  );

  const account = getDemoUserAccount(demoRole);

  const authContextValue = useMemo<AuthContextValue>(() => {
    const mockUser: AuthUser = {
      id: account.authUserId,
      createdAt: DEMO_USER_TIMESTAMP,
      updatedAt: DEMO_USER_TIMESTAMP,
      email: account.email,
      emailVerified: true,
      name: account.name,
      image: null,
    };

    return {
      user: mockUser,
      role: account.role,
      profile: {
        id: account.id,
        authUserId: account.authUserId,
        name: account.name,
        role: account.role,
      },
      roleLoading: false,
      loading: false,
      sessionMessage: null,
      clearSessionMessage: () => {},
      refreshProfile: async () => {},
      refreshSession: async () => {},
      signOut: async () => {
        navigate("/login", { replace: true });
      },
    };
  }, [account, navigate]);

  return (
    <DemoContext.Provider value={demoContextValue}>
      <AuthContext.Provider value={authContextValue}>
        <div className="flex min-h-dvh flex-col">
          <DemoToolbar />
          <Outlet key={resetVersion} />
        </div>
      </AuthContext.Provider>
    </DemoContext.Provider>
  );
}
