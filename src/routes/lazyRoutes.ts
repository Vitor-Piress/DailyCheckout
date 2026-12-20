import { lazy } from "react";
import {
  loadClientsAndPacks,
  loadDailyManagement,
  loadExpenseManagement,
  loadForgotPassword,
  loadLogin,
  loadManagement,
  loadManagementInsights,
  loadPeriodicManagement,
  loadProductCatalogManagement,
  loadResetPassword,
} from "./routeLoaders";

export const ClientsAndPacksPage = lazy(loadClientsAndPacks);
export const ManagementPage = lazy(loadManagement);
export const DailyManagementPage = lazy(loadDailyManagement);
export const ManagementInsightsPage = lazy(loadManagementInsights);
export const PeriodicManagementPage = lazy(loadPeriodicManagement);
export const ExpenseManagementPage = lazy(loadExpenseManagement);
export const ProductCatalogManagementPage = lazy(loadProductCatalogManagement);
export const LoginPage = lazy(loadLogin);
export const ForgotPasswordPage = lazy(loadForgotPassword);
export const ResetPasswordPage = lazy(loadResetPassword);
