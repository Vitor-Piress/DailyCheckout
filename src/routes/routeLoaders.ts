export const loadClientsAndPacks = () =>
  import("../features/clients/ClientsAndPacks").then((m) => ({
    default: m.ClientsAndPacks,
  }));

export const loadManagement = () =>
  import("../features/management/Management").then((m) => ({
    default: m.Management,
  }));

export const loadDailyManagement = () =>
  import("../features/management/DailyManagement").then((m) => ({
    default: m.DailyManagement,
  }));

export const loadManagementInsights = () =>
  import("../features/management/ManagementInsights").then((m) => ({
    default: m.ManagementInsights,
  }));

export const loadPeriodicManagement = () =>
  import("../features/management/PeriodicManagement").then((m) => ({
    default: m.PeriodicManagement,
  }));

export const loadExpenseManagement = () =>
  import("../features/management/ExpenseManagement").then((m) => ({
    default: m.ExpenseManagement,
  }));

export const loadProductCatalogManagement = () =>
  import("../features/products/ProductCatalogManagement").then((m) => ({
    default: m.ProductCatalogManagement,
  }));

export const loadLogin = () =>
  import("../auth/Login").then((m) => ({
    default: m.Login,
  }));

export const loadForgotPassword = () =>
  import("../auth/ForgotPassword").then((m) => ({
    default: m.ForgotPassword,
  }));

export const loadResetPassword = () =>
  import("../auth/ResetPassword").then((m) => ({
    default: m.ResetPassword,
  }));
