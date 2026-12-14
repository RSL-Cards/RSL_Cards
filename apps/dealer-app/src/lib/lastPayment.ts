import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "../stores/authStore";

/**
 * The payment method from the dealer's last saved purchase, and separately from
 * their last saved sale (a dealer may pay out in cash but get paid by Venmo).
 * Kept on this device per account; shown as "Last used" on the payment step.
 */
export type PaymentFlow = "buy" | "sell";

const key = (flow: PaymentFlow, userId: string) => `@rsl_last_payment:${flow}:${userId}`;

export async function rememberLastPayment(flow: PaymentFlow, userId: string | undefined, method: string | null | undefined) {
  if (!userId || !method) return;
  try {
    await AsyncStorage.setItem(key(flow, userId), method);
  } catch {
    // Only a convenience label; never block a saved deal on it.
  }
}

/** The remembered method for this flow, or null when there's none yet. */
export function useLastPayment(flow: PaymentFlow): string | null {
  const userId = useAuthStore((s) => s.user?.id);
  const [method, setMethod] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!userId) {
      setMethod(null);
      return;
    }
    AsyncStorage.getItem(key(flow, userId))
      .then((value) => {
        if (alive) setMethod(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [flow, userId]);

  return method;
}
