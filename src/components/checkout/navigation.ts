import type { Cart } from "./state";

export type Step = "pies" | "schedule" | "details";
export const regularFlow: Step[] = ["pies", "schedule", "details"];
export const dropFlow: Step[] = ["schedule", "pies", "details"];

export function reachableStep(step: Step | undefined, flow: Step[], cart: Cart): Step {
  if (!step) return flow[0];
  if (flow === dropFlow && !cart.date) return "schedule";
  if (!Object.keys(cart.items).length) return flow === dropFlow && step === "pies" ? "pies" : flow[0];
  if (step === "details" && flow === regularFlow && (!cart.confirmed || !cart.date || !cart.slot)) return "schedule";
  return step;
}

// Only traverse entries we actually pushed. A pasted fragment has no known predecessors.
export function checkoutDepth(state: unknown, step: Step, flow: Step[]): number {
  const marker = (state as { checkout?: { first?: Step; step?: Step; depth?: number } } | null)?.checkout;
  const depth = marker?.depth ?? 0;
  return marker?.first === flow[0] && marker.step === step && Number.isInteger(depth)
    && depth > 0 && depth <= flow.indexOf(step) ? depth : 0;
}

export function sameSchedule(a: Cart, b: Cart) {
  return a.date === b.date && a.slot === b.slot && a.method === b.method;
}

export function withConfirmation(previous: Cart, next: Cart, confirm = false): Cart {
  const complete = Boolean(next.date && next.slot && Object.keys(next.items).length);
  return { ...next, confirmed: complete && (confirm || Boolean(previous.confirmed && sameSchedule(previous, next))) };
}
