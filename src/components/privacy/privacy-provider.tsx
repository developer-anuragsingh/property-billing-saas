"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { formatINR } from "@/lib/billing-math";

export const MASKED_INR_TEXT = "₹ •••••";
export const MASKED_COMPACT_TEXT = "₹•••";

interface PrivacyContextValue {
  hideAmounts: boolean;
  toggleHideAmounts: () => void;
  setHideAmounts: (hidden: boolean) => void;
  maskINR: (amount: number, decimals?: number) => string;
  maskCompactINR: (formatted: string) => string;
}

const DEFAULT_PRIVACY_CONTEXT: PrivacyContextValue = {
  hideAmounts: false,
  toggleHideAmounts: () => {},
  setHideAmounts: () => {},
  maskINR: (amount: number, decimals = 0) => formatINR(amount, decimals),
  maskCompactINR: (formatted: string) => formatted,
};

const PrivacyContext = createContext<PrivacyContextValue>(
  DEFAULT_PRIVACY_CONTEXT
);

export function PrivacyProvider({
  children,
  defaultHidden = true,
}: {
  children: ReactNode;
  defaultHidden?: boolean;
}) {
  // Always resets to `defaultHidden` (true) on page load / refresh so financial
  // amounts are never exposed accidentally when starting a demo or screen share.
  const [hideAmounts, setHideAmounts] = useState<boolean>(defaultHidden);

  const toggleHideAmounts = useCallback(() => {
    setHideAmounts((prev) => !prev);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "h" || e.key === "H")) {
        e.preventDefault();
        toggleHideAmounts();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleHideAmounts]);

  const maskINR = useCallback(
    (amount: number, decimals = 0) =>
      hideAmounts ? MASKED_INR_TEXT : formatINR(amount, decimals),
    [hideAmounts]
  );

  const maskCompactINR = useCallback(
    (formatted: string) => (hideAmounts ? MASKED_COMPACT_TEXT : formatted),
    [hideAmounts]
  );

  return (
    <PrivacyContext.Provider
      value={{
        hideAmounts,
        toggleHideAmounts,
        setHideAmounts,
        maskINR,
        maskCompactINR,
      }}
    >
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy(): PrivacyContextValue {
  return useContext(PrivacyContext);
}
