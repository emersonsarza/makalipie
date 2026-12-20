import assert from "node:assert/strict";
import test from "node:test";
import { checkoutDepth, dropFlow, reachableStep, regularFlow, withConfirmation } from "../src/components/checkout/navigation";
import { clearSubmittedCart, emptyCart, loadCart, saveCart, savedCartCount, type Cart, type PendingOrder } from "../src/components/checkout/state";
import { commonDates } from "../src/lib/orders/availability";

const items = { "keylime/small": { quantity: 1, price: 24000 } };
const cart: Cart = { ...emptyCart, date: "2026-12-24", slot: "13:00", items };
const confirmed = withConfirmation(emptyCart, cart, true);

test("a date filter or legacy cart cannot skip schedule confirmation", () => {
  assert.equal(reachableStep("details", regularFlow, cart), "schedule");
  assert.equal(reachableStep("details", regularFlow, confirmed), "details");
  assert.equal(reachableStep("schedule", regularFlow, emptyCart), "pies");
  assert.equal(reachableStep("details", regularFlow, emptyCart), "pies");
});

test("Forward after changing the schedule requires fresh confirmation", () => {
  for (const patch of [{ date: "", slot: "" }, { date: "2026-12-25" }, { method: "delivery" as const }, { slot: "14:00" }]) {
    const changed = withConfirmation(confirmed, { ...confirmed, ...patch });
    assert.equal(reachableStep("details", regularFlow, changed), "schedule");
  }
  assert.equal(withConfirmation(confirmed, { ...confirmed, items: {} }).confirmed, false);
});

test("quantity edits retain the saved date even when it is expired", () => {
  const edited = withConfirmation(confirmed, { ...confirmed, items: { "keylime/small": { quantity: 2, price: 24000 } } });
  assert.equal(edited.date, confirmed.date);
  assert.equal(edited.confirmed, true);
});

test("drops require a date before the lineup and items before details", () => {
  assert.equal(reachableStep("pies", dropFlow, emptyCart), "schedule");
  assert.equal(reachableStep("pies", dropFlow, { ...emptyCart, date: cart.date }), "pies");
  assert.equal(reachableStep("details", dropFlow, emptyCart), "schedule");
  assert.equal(reachableStep("details", dropFlow, { ...cart, slot: "" }), "details");
});

test("history depth is bounded by the current step and flow after reload", () => {
  const entry = { checkout: { first: "pies", step: "details", depth: 2 } };
  assert.equal(checkoutDepth(structuredClone(entry), "details", regularFlow), 2);
  assert.equal(checkoutDepth(entry, "details", dropFlow), 0);
  assert.equal(checkoutDepth(entry, "schedule", regularFlow), 0);
  assert.equal(checkoutDepth(null, "details", regularFlow), 0);
  assert.equal(checkoutDepth({ checkout: { ...entry.checkout, depth: 3 } }, "details", regularFlow), 0);
});

test("one unavailable selection prevents all shared dates", () => {
  assert.deepEqual(commonDates([cart.date], [[cart.date], []]), []);
});

test("successful checkout clears the matching dock count and preserves a newer cart", () => {
  const data = new Map<string, string>();
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  } });
  try {
    const attempt: PendingOrder = {
      channel: "regular", locationId: "cebu", fulfillment: "pickup", fulfillmentDate: cart.date,
      slotId: cart.slot, idempotencyKey: "ad4eb81e-d20c-403f-a09d-0aa413720c79",
      lines: [{ productId: "keylime", sizeId: "small", quantity: 1, unitPriceCentavos: 24000 }], addons: [],
    };
    saveCart("cebu", undefined, confirmed);
    assert.equal(reachableStep("details", regularFlow, loadCart("cebu")), "details");
    clearSubmittedCart(attempt);
    assert.equal(savedCartCount("cebu"), 0);
    saveCart("cebu", undefined, { ...confirmed, slot: "14:00" });
    clearSubmittedCart(attempt);
    assert.equal(savedCartCount("cebu"), 1);
  } finally {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
