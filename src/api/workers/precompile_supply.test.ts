import { describe, expect, it } from "bun:test";
import { supplyAmount } from "./precompile_supply";

const row = (values: Partial<bcked.asset.Supply>) =>
    ({
        timestamp: "2026-12-01T00:00:00.000Z",
        circulating: "",
        total: "",
        issued: "",
        max: "",
        burned: "",
        ...values,
    }) as unknown as bcked.asset.Supply;

describe("supplyAmount", () => {
    it("takes circulating first, then the other fields", () => {
        expect(supplyAmount(row({ circulating: 5, total: 7 }))).toBe(5);
        expect(supplyAmount(row({ total: 7, issued: 9 }))).toBe(7);
    });

    it("keeps a measured supply of zero", () => {
        expect(supplyAmount(row({ circulating: 0 }))).toBe(0);
    });

    it("prefers a positive field over a zero", () => {
        expect(supplyAmount(row({ circulating: 0, total: 7 }))).toBe(7);
    });

    it("has no amount without numbers", () => {
        expect(supplyAmount(row({}))).toBeNull();
    });
});
