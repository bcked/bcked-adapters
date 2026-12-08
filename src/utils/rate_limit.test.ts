import { describe, expect, it } from "bun:test";
import { isRateLimited } from "./rate_limit";

const wrap = (message: string, cause: unknown) => new Error(message, { cause });

describe("isRateLimited", () => {
    it("finds a rate limit in the cause chain", () => {
        // As the crawler reports it: asset error, supply query error, RPC error.
        const error = wrap(
            "Error for query of supply of bsc:0x0Bb150DFa86EA5d7742F07FEfCD8E8edA81D64eF.",
            wrap(
                "Error for query of supply of bsc:0x0Bb150DFa86EA5d7742F07FEfCD8E8edA81D64eF.",
                new Error(
                    'missing response for request (value=[ { "error": { "code": -32005, "message": "method eth_call in batch triggered rate limit" } } ])'
                )
            )
        );
        expect(isRateLimited(error)).toBe(true);
    });

    it("recognizes the answers of Solana, TronGrid, Alchemy and axios", () => {
        expect(isRateLimited(new Error("SolanaError: HTTP error (429): Too Many Requests"))).toBe(
            true
        );
        expect(isRateLimited(new Error("request credit rate exceeded the allowed_credit"))).toBe(
            true
        );
        expect(
            isRateLimited(new Error("Your app has exceeded its compute units per second capacity"))
        ).toBe(true);
        expect(isRateLimited({ message: "Request failed", response: { status: 429 } })).toBe(true);
    });

    it("leaves other errors alone, also with 429 inside an address", () => {
        expect(isRateLimited(new Error("Error for query of supply of bsc:0x4290abc."))).toBe(false);
        expect(isRateLimited(wrap("Error for call of ilk", new Error("execution reverted")))).toBe(
            false
        );
        expect(isRateLimited(null)).toBe(false);
    });
});
