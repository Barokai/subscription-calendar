import { describe, expect, it } from "vitest";
import type { CardPurchase } from "../card-purchases";
import { getHealthRefunds } from "../health-refunds";
import { getShopRefunds } from "../purchase-categories";
import type { Subscription } from "../subscriptions";

const entry = (purchaseDate: string, description: string, amount: number, category: string | null = "health") =>
  ({ id: `${purchaseDate} ${description} ${amount}`, creditCardId: null, purchaseDate, description, amount, category }) as CardPurchase;
const contract = (name: string, amount: number, startDate = "2026-01-01") =>
  ({ name, amount, frequency: "monthly", dayOfMonth: 1, startDate, endDate: null }) as Subscription;
const get = (purchases: CardPurchase[], subs: Subscription[] = [], year = 2026) =>
  getHealthRefunds(purchases, subs, year, "2026-12-26");
const billsOf = (purchases: CardPurchase[]) =>
  get(purchases).bills.map((bill) => [bill.name, bill.refunds.map((r) => r.amount), Math.round(bill.refunded * 100) / 100]);

describe("getHealthRefunds", () => {
  it("compares refunds with the premiums of contracts named after the insurer", () => {
    const { insurers } = get(
      [entry("2026-02-01", "Careplus Insurance · 1", -100), entry("2026-03-01", "Careplus Insurance · 2", -20),
        entry("2026-03-01", "State Fund", -50), entry("2025-03-01", "Careplus Insurance", -999)],
      [contract("Health (Careplus)", 50), contract("Careplus, child", 10, "2026-12-01"), contract("Car insurance", 80)]
    );
    expect(insurers).toEqual([
      { name: "Careplus Insurance", premiums: 610, refunded: 120 },
      { name: "State Fund", premiums: 0, refunded: 50 },
    ]);
  });

  it("does not count contracts of others that share a word with the insurer", () => {
    const { insurers } = get(
      [entry("2026-02-01", "Wiener Städtische Versicherung AG", -100)],
      [contract("Wiener Städtische", 50), contract("Wiener Linien Jahreskarte", 39)]
    );
    expect(insurers).toEqual([{ name: "Wiener Städtische Versicherung", premiums: 600, refunded: 100 }]);
  });

  it("does not take a doctor written in two ways for an insurer", () => {
    const purchases = [entry("2026-04-01", "Dr. Huber", 100), entry("2026-05-01", "DR. HUBER", -100)];
    expect(get(purchases).insurers).toEqual([]);
    expect(getShopRefunds(purchases)).toHaveLength(1);
  });

  it("puts refunds of an insurer written in two ways together", () => {
    const purchases = [entry("2026-04-01", "Careplus", -100), entry("2026-05-01", "CAREPLUS", -10)];
    expect(get(purchases).insurers).toEqual([{ name: "Careplus", premiums: 0, refunded: 110 }]);
  });

  it("assigns two refunds that add up to an earlier bill", () => {
    expect(billsOf([
      entry("2026-02-20", "Dr. Miller", 160), entry("2026-02-25", "Dr. Smith", 200),
      entry("2026-03-01", "State Fund", -68.1), entry("2026-04-30", "Careplus", -91.9),
    ])).toEqual([["Dr. Miller", [68.1, 91.9], 160]]);
  });

  it("uses the day and the amount in the text, also for partial refunds", () => {
    expect(billsOf([
      entry("2026-04-20", "Dr. Miller", 150), entry("2026-04-20", "Pharmacy", 9), entry("2026-05-15", "Clinic", 230),
      entry("2026-07-10", "Careplus · 1, refund 20.04.2026-20.04.2026", -11.4),
      entry("2026-07-10", "Careplus · 2, refund 20.04.2026-20.04.2026", -93.6),
      entry("2026-05-27", "State Fund · bill 230,00 from 310326", -66.93), entry("2026-06-03", "Careplus · 31.03.2026", -163.07),
    ])).toEqual([["Dr. Miller", [11.4, 93.6], 105], ["Clinic", [66.93, 163.07], 230]]);
  });

  it("leaves other refunds unassigned", () => {
    const { bills, unassigned } = get([
      entry("2026-05-01", "Dr. Miller", 80), entry("2026-04-01", "Careplus", -80), entry("2026-06-01", "Careplus", -30),
      entry("2026-05-20", "Restaurant", 30, "restaurants"),
    ]);
    expect(bills).toEqual([]);
    expect(unassigned).toEqual({ count: 2, amount: 110 });
  });

  it("copes with payments to the insurer", () => {
    const purchases = [entry("2026-04-01", "Careplus", 40, "fees"), entry("2026-04-02", "Careplus", 5), entry("2026-05-01", "Careplus", -90)];
    expect(get(purchases).insurers).toEqual([{ name: "Careplus", premiums: 0, refunded: 90 }]);
    expect(getShopRefunds(purchases)).toEqual([]);
  });

  it("does not take a pharmacy for an insurer", () => {
    const purchases = [entry("2026-05-01", "Pharmacy", 80), entry("2026-05-02", "Pharmacy", -20), entry("2026-05-02", "Careplus", -10)];
    expect(get(purchases).insurers.map((insurer) => insurer.name)).toEqual(["Careplus"]);
    expect(getShopRefunds(purchases).map((shop) => shop.name)).toEqual(["Pharmacy"]);
  });
});
