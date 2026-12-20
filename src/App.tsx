import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./auth/AuthGuard";
import { AuthProvider } from "./auth/AuthProvider";
import { RoleGuard } from "./auth/RoleGuard";
import { AppShell } from "./components/layout/AppShell";
import { AppToaster } from "./components/ui/AppToaster";
import { LoadingMessage } from "./components/ui/LoadingMessage";
import { DailyOperation } from "./features/operation/DailyOperation";
import { useAppUpdatePrompt } from "./lib/useAppUpdatePrompt";
import {
  ClientsAndPacksPage,
  DailyManagementPage,
  ExpenseManagementPage,
  ForgotPasswordPage,
  LoginPage,
  ManagementInsightsPage,
  ManagementPage,
  PeriodicManagementPage,
  ProductCatalogManagementPage,
  ResetPasswordPage,
} from "./routes/lazyRoutes";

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

function RouteFallback() {
  return (
    <div className="mx-auto w-full max-w-[42rem] py-4">
      <LoadingMessage variant="cards">Carregando tela...</LoadingMessage>
    </div>
  );
}

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export default function App() {
  useAppUpdatePrompt();

  return (
    <>
      <AppToaster />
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
          <Route
            element={
              <LazyRoute>
                <ClientsAndPacksPage />
              </LazyRoute>
            }
            path="clientes"
          />
          <Route
            element={
              <LazyRoute>
                <ManagementPage />
              </LazyRoute>
            }
            path="gestao"
          >
            <Route element={<Navigate replace to="diario" />} index />
            <Route
              element={
                <LazyRoute>
                  <DailyManagementPage />
                </LazyRoute>
              }
              path="diario"
            />
            <Route
              element={
                <RoleGuard
                  allowedRole="admin"
                  redirectTo="/demo/gestao/diario"
                />
              }
            >
              <Route
                element={
                  <LazyRoute>
                    <ManagementInsightsPage />
                  </LazyRoute>
                }
                path="insights"
              />
              <Route
                element={
                  <LazyRoute>
                    <ProductCatalogManagementPage />
                  </LazyRoute>
                }
                path="produtos"
              />
              <Route
                element={
                  <LazyRoute>
                    <ExpenseManagementPage />
                  </LazyRoute>
                }
                path="despesas"
              />
              <Route
                element={
                  <LazyRoute>
                    <PeriodicManagementPage />
                  </LazyRoute>
                }
                path="relatorios"
              />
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
        <Route
          element={
            <LazyRoute>
              <LoginPage />
            </LazyRoute>
          }
          path="/login"
        />
        <Route
          element={
            <LazyRoute>
              <ForgotPasswordPage />
            </LazyRoute>
          }
          path="/auth/forgot-password"
        />
        <Route
          element={
            <LazyRoute>
              <ResetPasswordPage />
            </LazyRoute>
          }
          path="/auth/reset-password"
        />
        <Route element={<AuthGuard />}>
          <Route element={<AppShell />}>
            <Route element={<DailyOperation />} path="/" />
            <Route
              element={
                <LazyRoute>
                  <ClientsAndPacksPage />
                </LazyRoute>
              }
              path="/clientes"
            />
            <Route
              element={
                <LazyRoute>
                  <ManagementPage />
                </LazyRoute>
              }
              path="/gestao"
            >
              <Route element={<Navigate replace to="diario" />} index />
              <Route
                element={
                  <LazyRoute>
                    <DailyManagementPage />
                  </LazyRoute>
                }
                path="diario"
              />
              <Route
                element={
                  <RoleGuard allowedRole="admin" redirectTo="/gestao/diario" />
                }
              >
                <Route
                  element={
                    <LazyRoute>
                      <ManagementInsightsPage />
                    </LazyRoute>
                  }
                  path="insights"
                />
                <Route
                  element={
                    <LazyRoute>
                      <ProductCatalogManagementPage />
                    </LazyRoute>
                  }
                  path="produtos"
                />
                <Route
                  element={
                    <LazyRoute>
                      <ExpenseManagementPage />
                    </LazyRoute>
                  }
                  path="despesas"
                />
                <Route
                  element={
                    <LazyRoute>
                      <PeriodicManagementPage />
                    </LazyRoute>
                  }
                  path="relatorios"
                />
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
    </>
  );
}
