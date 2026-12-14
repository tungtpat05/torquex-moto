import { CheckoutSessionState } from "../types/order";

const CHECKOUT_SESSION_KEY = "torquex_checkout_session_v1";

export function saveCheckoutSession(session: CheckoutSessionState): void {
  try {
    sessionStorage.setItem(CHECKOUT_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / restricted mode errors; router state remains primary
  }
}

export function loadCheckoutSession(routerState: unknown): CheckoutSessionState | null {
  const fromRouter = routerState as CheckoutSessionState | null | undefined;
  if (fromRouter && Array.isArray(fromRouter.items) && fromRouter.items.length > 0) {
    return fromRouter;
  }
  try {
    const raw = sessionStorage.getItem(CHECKOUT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CheckoutSessionState;
    if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function clearCheckoutSession(): void {
  try {
    sessionStorage.removeItem(CHECKOUT_SESSION_KEY);
  } catch {
    // Ignore
  }
}
