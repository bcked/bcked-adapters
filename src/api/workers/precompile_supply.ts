import { parentPort } from "worker_threads";
import { FILES, PATHS } from "../../constants";
import { sendErrorReport } from "../../watcher/bot";

import { existsSync } from "fs";
import path from "path";
import { readCSV, writeToCsv } from "../../utils/csv";
import { remove } from "../../utils/files";

/**
 * The supply amount of a record: the first positive of circulating, total, issued and max.
 * Circulating comes first, because the total can include unbacked tokens, e.g. tokens held in the
 * issuer's treasury. Empty CSV cells are read as empty strings, so only numbers count. A record whose
 * numbers are all 0 has a supply of 0, e.g. after every token on a chain was redeemed (JTRSY on
 * Arbitrum in November 2026). Null without any number.
 */
export function supplyAmount(entry: bcked.asset.Supply): number | null {
    const values = [entry.circulating, entry.total, entry.issued, entry.max].filter(
        (value): value is number => typeof value === "number"
    );
    return values.find((value) => value > 0) ?? (values.includes(0) ? 0 : null);
}

async function* computeSupplyFallback(
    id: bcked.asset.Id
): AsyncIterableIterator<bcked.asset.SupplyAmount> {
    const supplyCsv = path.join(PATHS.assets, id, PATHS.records, FILES.csv.supply);

    if (!existsSync(supplyCsv)) return;

    const supplyEntries = readCSV<bcked.asset.Supply>(supplyCsv);

    for await (const supplyEntry of supplyEntries) {
        const amount = supplyAmount(supplyEntry);
        if (amount === null) continue;

        yield {
            ...supplyEntry,
            amount,
        };
    }
}

parentPort?.on("message", async (id: bcked.asset.Id) => {
    console.log(`Precompiling supply amount for asset ${id}`);
    const filePath = path.join(PATHS.assets, id, PATHS.records, FILES.csv.supplyAmount);
    try {
        // Delete file if it already exists
        // TODO Later change this to start at the current date and only append changes
        await remove(filePath);

        const entries = computeSupplyFallback(id);
        await writeToCsv(filePath, entries, "timestamp");

        parentPort?.postMessage(null);
    } catch (error) {
        console.error(`/${PATHS.assets}/${id}`, error);
        await sendErrorReport(`/${PATHS.assets}/${id}`, error);
        parentPort?.postMessage(null);
    }
});
