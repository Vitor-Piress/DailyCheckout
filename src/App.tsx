import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./auth/AuthGuard";
import { AuthProvider } from "./auth/AuthProvider";
import { RoleGuard } from "./auth/RoleGuard";
import { ForgotPassword } from "./auth/ForgotPassword";
import { Login } from "./auth/Login";
import { ResetPassword } from "./auth/ResetPassword";
import { AppShell } from "./components/layout/AppShell";
import { LoadingMessage } from "./components/ui/LoadingMessage";
import { DailyOperation } from "./features/operation/DailyOperation";
import { ClientsAndPacks } from "./features/clients/ClientsAndPacks";
import { DailyManagement } from "./features/management/DailyManagement";
import { Management } from "./features/management/Management";
import { ExpenseManagement } from "./features/management/ExpenseManagement";
import { PeriodicManagement } from "./features/management/PeriodicManagement";
import { ProductCatalogManagement } from "./features/products/ProductCatalogManagement";

const DemoProvider = lazy(() => import("./demo/DemoProvider"));

function RealAuthScope() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

function DemoRouteFallback() {
  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[34rem] content-center gap-3 px-4 py-8 sm:px-6">
      <LoadingMessage variant="cards">
        Carregando ambiente de demonstração...
      </LoadingMessage>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        element={
          <Suspense fallback={<DemoRouteFallback />}>
            <DemoProvider />
          </Suspense>
        }
        path="/demo"
      >
        <Route element={<AppShell />}>
          <Route element={<DailyOperation />} index />
          <Route element={<ClientsAndPacks />} path="clientes" />
          <Route element={<Management />} path="gestao">
            <Route element={<Navigate replace to="diario" />} index />
            <Route element={<DailyManagement />} path="diario" />
            <Route
              element={
                <RoleGuard
                  allowedRole="admin"
                  redirectTo="/demo/gestao/diario"
                />
              }
            >
              <Route element={<ProductCatalogManagement />} path="produtos" />
              <Route element={<ExpenseManagement />} path="despesas" />
              <Route element={<PeriodicManagement />} path="relatorios" />
            </Route>
            <Route element={<Navigate replace to="diario" />} path="*" />
          </Route>
          <Route
            element={
              <RoleGuard allowedRole="admin" redirectTo="/demo/gestao/diario" />
            }
          >
            <Route
              element={<Navigate replace to="/demo/gestao/produtos" />}
              path="produtos"
            />
            <Route
              element={<Navigate replace to="/demo/gestao/despesas" />}
              path="despesas"
            />
            <Route
              element={<Navigate replace to="/demo/gestao/relatorios" />}
              path="relatorios/periodicos"
            />
          </Route>
          <Route element={<Navigate replace to="/demo" />} path="*" />
        </Route>
      </Route>

      <Route element={<RealAuthScope />}>
        <Route element={<Login />} path="/login" />
        <Route element={<ForgotPassword />} path="/auth/forgot-password" />
        <Route element={<ResetPassword />} path="/auth/reset-password" />
        <Route element={<AuthGuard />}>
          <Route element={<AppShell />}>
            <Route element={<DailyOperation />} path="/" />
            <Route element={<ClientsAndPacks />} path="/clientes" />
            <Route element={<Management />} path="/gestao">
              <Route element={<Navigate replace to="diario" />} index />
              <Route element={<DailyManagement />} path="diario" />
              <Route
                element={
                  <RoleGuard allowedRole="admin" redirectTo="/gestao/diario" />
                }
              >
                <Route element={<ProductCatalogManagement />} path="produtos" />
                <Route element={<ExpenseManagement />} path="despesas" />
                <Route element={<PeriodicManagement />} path="relatorios" />
              </Route>
              <Route element={<Navigate replace to="diario" />} path="*" />
            </Route>
            <Route element={<RoleGuard allowedRole="admin" />}>
              <Route
                element={<Navigate replace to="/gestao/produtos" />}
                path="/produtos"
              />
              <Route
                element={<Navigate replace to="/gestao/despesas" />}
                path="/despesas"
              />
              <Route
                element={<Navigate replace to="/gestao/relatorios" />}
                path="/relatorios/periodicos"
              />
            </Route>
          </Route>
        </Route>
        <Route element={<Navigate replace to="/" />} path="*" />
      </Route>
    </Routes>
  );
}
