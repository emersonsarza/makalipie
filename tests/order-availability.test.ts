import assert from "node:assert/strict";
import test from "node:test";
import { availabilityNote, commonDates, datesLabel, weekdayLabel } from "../src/lib/orders/availability";
import { presentEligibility } from "../src/lib/storefront/present";
import type { StoreCatalog, StoreProduct, StoreSize } from "../src/lib/storefront/types";

const updatedAt = "2026-12-01T00:00:00.000Z";
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const size = (id: string, mode: StoreSize["mode"]): StoreSize => ({
  id, label: id, priceCentavos: 1000, mode, enabled: true, sortOrder: 0, image: null, themeImages: [], branchIds: ["cebu"],
});
const product = (id: string, sectionId: string, sizes: StoreSize[]): StoreProduct => ({
  id, name: id, shortDescription: "", description: "", allergens: [], sectionId, enabled: true, sortOrder: 0,
  image: { path: "/images/brand/x.webp", alt: id }, seasonStart: null, seasonEnd: null, themeImages: [], updatedAt, sizes,
});
const catalog = (overrides: StoreCatalog["overrides"] = []): StoreCatalog => ({
  revision: 1,
  settings: { theme: "christmas", bookingHorizonDays: 7, preorderLeadDays: 3, instagramUrl: "", instagramDmUrl: "", messengerUrl: "", updatedAt },
  locations: [{ id: "cebu", kind: "regular", name: "Cebu", address: "", mapUrl: "", hoursLabel: "", visible: true, pickupEnabled: true,
    deliveryEnabled: true, acceptingOrders: true, grabFoodUrl: "", foodpandaUrl: "", updatedAt }],
  sections: [
    { id: "classic", name: "Classic", note: "", sortOrder: 0, weekdays: everyDay, updatedAt },
    { id: "weekend", name: "Weekend", note: "", sortOrder: 1, weekdays: [5, 6, 0], updatedAt },
  ],
  products: [product("keylime", "classic", [size("4-inch", "regular"), size("10-inch", "preorder")]), product("buko", "weekend", [size("4-inch", "regular")])],
  addOns: [], overrides, featuredIds: [], popups: [],
  schedules: [{ locationId: "cebu", enabled: true, opens: "10:00", cutoff: "19:00", weekdays: everyDay, updatedAt }],
});
function at(time: string, overrides?: StoreCatalog["overrides"]) {
  const eligibility = presentEligibility(catalog(overrides), "cebu", new Date(`${time}:00+08:00`))!;
  return {
    open: eligibility.dates.map(day => day.date),
    of: (id: string, sizeId: string) => eligibility.products.find(item => item.id === id)?.sizes.find(item => item.id === sizeId)?.dates ?? [],
  };
}

test("an empty cart can use every open date", () => {
  assert.deepEqual(commonDates(["2026-12-21", "2026-12-22"], []), ["2026-12-21", "2026-12-22"]);
});

test("mixed pies offer only the dates they share", () => {
  const monday = at("2026-12-21T09:00");
  assert.deepEqual(commonDates(monday.open, [monday.of("buko", "4-inch"), monday.of("keylime", "10-inch")]),
    ["2026-12-25", "2026-12-26", "2026-12-27"]);
});

test("a weekend pie and a preorder conflict after Thursday's last slot", () => {
  const before = at("2026-12-24T17:30"), after = at("2026-12-24T18:30");
  assert.deepEqual(commonDates(before.open, [before.of("buko", "4-inch"), before.of("keylime", "10-inch")]), ["2026-12-27"]);
  assert.deepEqual(commonDates(after.open, [after.of("buko", "4-inch"), after.of("keylime", "10-inch")]), []);
  assert.equal(datesLabel(after.of("buko", "4-inch")), "Fri, Dec 25 – Sun, Dec 27");
});

test("a closed day is never offered and splits the date label", () => {
  const closed = at("2026-12-21T09:00", [{ locationId: "cebu", date: "2026-12-26", closed: true, opens: null, cutoff: null, updatedAt }] as StoreCatalog["overrides"]);
  assert.equal(closed.open.includes("2026-12-26"), false);
  assert.equal(datesLabel(closed.of("buko", "4-inch")), "Fri, Dec 25; Sun, Dec 27");
});

test("weekday labels handle runs across Sunday and separate days", () => {
  assert.equal(weekdayLabel([0, 5, 6]), "Fri–Sun");
  assert.equal(weekdayLabel([1, 3]), "Mon, Wed");
  assert.equal(weekdayLabel([6, 0]), "Sat, Sun");
  assert.equal(weekdayLabel(everyDay), "");
});

test("availability notes state only real restrictions", () => {
  const monday = at("2026-12-21T09:00"), saturday = at("2026-12-26T09:00");
  const note = (day: ReturnType<typeof at>, id: string, sizeId: string, mode: "regular" | "preorder", weekdays: number[]) =>
    availabilityNote({ dates: day.of(id, sizeId), openDates: day.open, mode, weekdays, leadDays: 3 });
  assert.equal(note(monday, "keylime", "4-inch", "regular", everyDay), undefined);
  assert.equal(note(monday, "buko", "4-inch", "regular", [5, 6, 0]), "Fri–Sun only · next Fri, Dec 25");
  assert.equal(note(saturday, "buko", "4-inch", "regular", [5, 6, 0]), "Fri–Sun only");
  assert.equal(note(monday, "keylime", "10-inch", "preorder", everyDay), "Needs 3 days · from Thu, Dec 24");
  assert.equal(availabilityNote({ dates: [], openDates: monday.open, mode: "regular", weekdays: everyDay, leadDays: 3 }), undefined);
});
