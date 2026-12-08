/**
 * Recognises rate-limit answers of RPCs and APIs, also when another error wraps them as its cause.
 * The crawler retries these and the next crawl reads the value again, so they are not reported to
 * the logs channel (src/watcher/bot.ts). Stale data from repeated rate limits still fails the data
 * freshness check (src/api/freshness.ts).
 */

// The exact phrasings, so that a 429 inside an address or an amount does not count.
const PATTERNS = [
    /too many requests/i, // HTTP 429 (Solana web3.js, ethers, axios)
    /status code 429\b/i, // axios
    /HTTP error \(429\)/i, // Solana web3.js
    /credit rate exceeded/i, // TronGrid: "request credit rate exceeded the allowed_credit"
    /triggered rate limit/i, // BNB Chain RPC: "method eth_call in batch triggered rate limit"
    /compute units per second/i, // Alchemy: "exceeded its compute units per second capacity"
];

const MAX_DEPTH = 10;

/** Whether an error, or an error in its `cause` chain, is a rate-limit answer. */
export function isRateLimited(error: unknown): boolean {
    let current: unknown = error;
    for (let depth = 0; current != null && depth < MAX_DEPTH; depth++) {
        if (typeof current == "object") {
            const status = (current as { response?: { status?: unknown } }).response?.status;
            if (status === 429) return true;
        }
        const message = (current as { message?: unknown }).message;
        const text =
            typeof current == "string" ? current : typeof message == "string" ? message : "";
        if (PATTERNS.some((pattern) => pattern.test(text))) return true;
        current = current instanceof Error ? current.cause : undefined;
    }
    return false;
}
