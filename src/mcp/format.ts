import type { PressingClues } from "../core/identify.js";
import type { SellerScanSummary } from "../core/listing-source.js";
import type {
    Copy,
    MarketStats,
    PressingForSale,
    PressingMatch,
    Release,
    ReleaseSearchResult,
} from "../core/models.js";
import type { FindPressingsForSaleResult, IdentifyPressingResult } from "../core/service.js";

export function formatReleases(releases: ReleaseSearchResult[]): string {
    if (releases.length === 0) {
        return "No releases found.";
    }

    const lines = releases.map(
        (r) =>
            `${r.release_id} - ${r.title} (${r.year ?? "?"}, ${r.country ?? "?"}) - ${r.label ?? "?"} ${r.catno ?? "?"}`,
    );

    return `${releases.length} releases:\n${lines.join("\n")}`;
}

export function formatMarketOverview(
    releaseId: number,
    release: Release,
    discogs_market: MarketStats,
): string {
    if (!release) {
        return `Release ${releaseId} not found.`;
    }

    if (!discogs_market) {
        return `Release ${releaseId}: ${release.title} (${release.year ?? "?"}, ${release.country ?? "?"}) - ${release.label ?? "?"} ${release.catno ?? "?"}\nDiscogs Market: not found.`;
    }

    const releaseInfo = `Release ${releaseId}: ${release.title} (${release.year ?? "?"}, ${release.country ?? "?"}) - ${release.label ?? "?"} ${release.catno ?? "?"}`;
    const marketInfo = `Discogs Market: ${discogs_market.num_for_sale} copies for sale, lowest price: ${discogs_market.lowest_price ?? "?"} ${discogs_market.currency ?? "?"}`;
    return `${releaseInfo}\n${marketInfo}`;
}

export function formatCopies(
    copies: Copy[],
    sellers: SellerScanSummary[] = [],
    note: string = "",
): string {
    // Sellers whose scan failed or was cut short, so "no copies" may not mean "none for sale".
    const problems = sellers
        .filter((s) => s.error || s.truncated)
        .map((s) =>
            s.error
                ? `- ${s.seller}: scan failed (${s.error})`
                : `- ${s.seller}: scan stopped early, so results may be incomplete`,
        );

    const sections: string[] = [];
    if (note) {
        sections.push(note);
    }

    if (copies.length === 0) {
        sections.push(
            "No copies for sale from the checked sellers. Try refresh=true or other sellers.",
        );
    } else {
        const copyLines = copies.map((c) =>
            [
                `${c.seller ?? "?"} (rating ${c.seller_rating ?? "?"}), listing ${c.item_id}`,
                `Media Grading: ${c.record_grading ?? "?"} | Sleeve Grading: ${c.sleeve_grading ?? "?"}`,
                `Price: ${c.price ?? "?"} ${c.currency ?? ""} | Shipping: ${c.shipping_cost ?? "?"} | Total: ${c.total ?? "?"}`,
                `Ships from: ${c.ships_from ?? "?"}`,
                `${c.url ?? ""}`,
            ].join("\n"),
        );
        sections.push(
            `${copies.length} copies, exact matches first, cheapest first:\n${copyLines.join("\n\n")}`,
        );
    }

    if (problems.length > 0) {
        sections.push(`Seller scan problems:\n${problems.join("\n")}`);
    }

    return sections.join("\n\n");
}

export function formatSellerInventories(sellers: SellerScanSummary[]): string {
    if (sellers.length === 0) {
        return "No sellers scanned.";
    }

    const lines = sellers.map((s) =>
        [
            `${s.seller} - ${s.listings_scanned} items:`,
            `- Error: ${s.error ?? "none"}`,
            `- Truncated: ${s.truncated ? "yes" : "no"}`,
            `- Last Scanned: ${!s.error ? String(s.scanned_minutes_ago) + " minutes ago" : "never"}`,
        ].join("\n"),
    );

    return `${sellers.length} sellers scanned:\n${lines.join("\n\n")}`;
}

export function formatCopyDetails(copy: Copy): string {
    if (!copy) {
        return "Copy not found.";
    }

    return [
        `Copy details: Source: ${copy.source}`,
        `Seller: ${copy.seller ?? "?"}`,
        `Item ID: ${copy.item_id}`,
        `Title: ${copy.title}`,
        `Record Grading: ${copy.record_grading ?? "?"}`,
        `Sleeve Grading: ${copy.sleeve_grading ?? "?"}`,
        `Price: ${copy.price ?? "?"} ${copy.currency ?? "?"}`,
        `Shipping Cost: ${copy.shipping_cost ?? "?"} (${copy.shipping_type ?? "?"})`,
        `Total: ${copy.total ?? "?"}`,
        `Link: ${copy.url ?? "?"}`,
    ].join("\n");
}

export function formatPressingsForSale(pressingsResult: FindPressingsForSaleResult): string {
    const pressings = pressingsResult.pressings;
    const lines = pressings.map((p) =>
        [
            p.discogs_market?.num_for_sale === 0 ? "Checked: none for sale." : "",
            `Release ID: ${p.release.id}`,
            `Label: ${p.release.label ?? "?"} | Catno: ${p.release.catno ?? "?"}`,
            `Country: ${p.release.country ?? "?"} | Year: ${p.release.year ?? "?"} | Format: ${[...p.release.formats, p.release.format_description].filter(Boolean).join(", ")}`,
            p.discogs_market?.num_for_sale ? formatCopiesForSale(p) : "",
            `Link: ${p.sell_url}`,
        ].join("\n"),
    );

    const r = pressingsResult;

    const masterSummaryText = r.master_id
        ? `Master ${r.master_id} has ${r.total_versions} versions. `
        : `${r.release_id ? `Release ${r.release_id} has no master ` : ""}`;
    const summary: string[] = [
        `${masterSummaryText}Checked ${r.checked} pressings; ${filterCopiesForSale(r.pressings)}`,
    ];

    const asked = r.releases_for_sale > 0;

    summary.push(
        asked
            ? `Release ${r.release_id} (the one you asked about) has copies for sale.`
            : `Release ${r.release_id} (the one you asked about) has no copies for sale.`,
    );

    if (r.checked < r.matching_versions) {
        summary.push(
            `Checked only the ${r.checked} most common of ${r.matching_versions} matching pressings.`,
        );
    }
    if (r.stats_failed > 0) {
        summary.push(
            `Stats failed for ${r.stats_failed} pressing${r.stats_failed === 1 ? "" : "s"}.`,
        );
    }

    if (r.pressings.length === 0) {
        return [...summary, "No pressings for sale."].join("\n");
    }
    summary.push("Lowest prices exclude shipping; check sell_url for what ships to you");
    return `${summary.join("\n")}\n\n${lines.join("\n\n")}`;
}

export function formatPressingIdentification(
    identification: IdentifyPressingResult,
    clues: PressingClues,
): string {
    const i = identification;

    if (i.matching_versions === 0) {
        return formatNoMatchResponse(clues);
    }

    if (i?.matches[0] && i.matches[0].score <= 0) {
        const hasRankingClues = [clues.catno, clues.barcode, clues.runout, clues.details].some(
            (c) => c !== undefined,
        );
        if (hasRankingClues) {
            return formatNoMatchResponse(clues);
        } else {
            const lines = [`None of the pressings matched the clues provided.\n\n`];
            for (const match of i.matches) {
                lines.push(`${describeMatch(match).join("\n")}`);
            }
            lines.push(
                `Double-check the catalog number and runout, or the record may belong to a different master.`,
            );
            return lines.join("\n");
        }
    }

    const summary = `Master ${i.master_id}: ${i.total_versions} versions, ${i.matching_versions} after filters, ${i.checked} checked.`;

    if (i.confident) {
        const r = i.matches[0]?.release;
        const conflicts = i.matches[0]?.conflicts ?? [];
        const matched = i.matches[0]?.matched ?? [];
        const lines = [
            summary,
            `Most likely: ${r?.id ?? ""} (clear match)\n`,
            describeMatch(i.matches[0]!).join("\n"),
        ];
        if (matched.length > 0) lines.push(`  Matched: ${matched.join("; ")}`);
        if (conflicts.length > 0) lines.push(`  Conflicts: ${conflicts.join("; ")}`);
        lines.push(r?.url ?? "");

        if (i.matches.length > 1) {
            const runnerUp = i.matches[1]?.release;
            lines.push(
                `Runner-up: ${runnerUp?.id ?? ""}, ${runnerUp?.label ?? "?"} ${runnerUp?.catno ?? "?"} (${runnerUp?.country ?? "?"} ${runnerUp?.year ?? "?"}), [score: ${i.matches[1]?.score ?? "?"} vs ${i.matches[0]?.score ?? "?"}]`,
            );
        }
        return lines.join("\n");
    }

    if (!i.confident && i.next_check) {
        const lines = [summary, `Not sure yet. Two pressings are close matches.`];

        lines.push(`1: ${describeMatch(i.matches[0]!).join("\n")}`);
        lines.push(`2: ${describeMatch(i.matches[1]!).join("\n")}`);

        lines.push(`Next check: ${i.next_check ?? "?"}`);
        return lines.join("\n");
    }

    const lines = [
        `Discogs' data doesn't show a difference between the candidates that you could check on the record.`,
        `Compare your copy with the photos on each Discogs page\n\n`,
        `Top Candidates:`,
    ];

    lines.push(`1: ${describeMatch(i.matches[0]!).join("\n")}`);
    lines.push(`2: ${describeMatch(i.matches[1]!).join("\n")}`);
    return lines.join("\n");
}

function formatNoMatchResponse(clues: PressingClues, i?: IdentifyPressingResult): string {
    const parts = [
        clues.format ?? "vinyl", // the prefilter's default
        clues.country === undefined ? null : `from ${clues.country}`,
        clues.year === undefined ? null : `in ${clues.year}`,
    ].filter((p) => p !== null);

    const loosen = [
        clues.country === undefined ? null : "country",
        clues.year === undefined ? null : "year",
    ].filter((p) => p !== null);

    return [
        `None of the ${i?.matching_versions} pressings found for ${parts.join(" ")} .`,
        loosen.length > 0 ? `Try without the ${loosen.join(" or ")}.` : "",
    ]
        .filter(Boolean)
        .join("\n");
}

function describeMatch(m: PressingMatch): string[] {
    const r = m.release;
    return [
        `${r.id}: ${r.label ?? "?"} ${r.catno ?? "?"} (${r.country ?? "?"}, ${r.year ?? "?"}), ${r.formats.join(", ")}`,
        ...(m.matched.length > 0 ? [`  Matched: ${m.matched.join("; ")}`] : []),
        ...(m.conflicts.length > 0 ? [`  Conflicts: ${m.conflicts.join("; ")}`] : []),
        ...(r.runouts.length > 0 ? [`  Runouts: ${r.runouts.join(", ")}`] : []),
        ...(r.url !== null ? [`  ${r.url}`] : []),
    ];
}

function formatCopiesForSale(p: PressingForSale): string {
    return `Copies for sale: ${p.discogs_market?.num_for_sale ?? "?"} | Lowest price: ${p.discogs_market?.lowest_price ?? "?"} ${p.discogs_market?.currency ?? ""}`;
}

function filterCopiesForSale(pressings: PressingForSale[]): string {
    const forSale = pressings.filter((p) => (p.discogs_market?.num_for_sale ?? 0) > 0);
    return `${forSale.length} have copies for sale.`;
}
