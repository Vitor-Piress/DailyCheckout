import { createContext, useContext } from "react";

export type ManagementPrivacyContextValue = {
  hideMonetaryValues: boolean;
  toggleHideMonetaryValues: () => void;
};

const defaultContextValue: ManagementPrivacyContextValue = {
  hideMonetaryValues: false,
  toggleHideMonetaryValues: () => {},
};

export const ManagementPrivacyContext =
  createContext<ManagementPrivacyContextValue>(defaultContextValue);

export function useManagementPrivacy(): ManagementPrivacyContextValue {
  return useContext(ManagementPrivacyContext);
}
