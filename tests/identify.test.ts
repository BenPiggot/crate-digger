/** PressingIdentifier: ranking candidates against clues, and picking the follow-up question. Pure logic, no network. */

import { describe, expect, it } from "vitest";
import type { RawRelease } from "../src/core/discogs.js";
import {
    PressingIdentifier,
    type Candidate,
    type PressingClues,
    type RankedCandidate,
} from "../src/core/identify.js";

interface ReleaseSpec {
    catnos?: string[];
    barcodes?: string[];
    runouts?: string[];
    descriptions?: string[];
    notes?: string;
}

/** A full Discogs release with just the fields the identifier reads. */
function release(id: number, spec: ReleaseSpec = {}): RawRelease {
    return {
        id,
        title: "Some Album",
        labels: (spec.catnos ?? []).map((catno) => ({ name: "Some Label", catno })),
        formats: [{ name: "Vinyl", descriptions: spec.descriptions ?? ["LP", "Album"] }],
        identifiers: [
            ...(spec.barcodes ?? []).map((value) => ({ type: "Barcode", value })),
            ...(spec.runouts ?? []).map((value) => ({ type: "Matrix / Runout", value })),
        ],
        ...(spec.notes !== undefined ? { notes: spec.notes } : {}),
    };
}

function candidate(id: number, spec: ReleaseSpec = {}): Candidate {
    return { version: { id }, release: release(id, spec) };
}

/** distinguishingCheck only reads `release`, so the score fields don't matter here. */
function ranked(id: number, spec: ReleaseSpec = {}): RankedCandidate {
    return { ...candidate(id, spec), score: 0, matched: [], conflicts: [] };
}

function rankOne(clues: PressingClues, spec: ReleaseSpec, identifier = new PressingIdentifier()) {
    const [result] = identifier.rank(clues, [candidate(1, spec)]);
    if (result === undefined) throw new Error("rank returned nothing");
    return result;
}

describe("PressingIdentifier.rank", () => {
    describe("catalog number", () => {
        it("matches ignoring case, spaces and punctuation", () => {
            const r = rankOne({ catno: "nodata-02" }, { catnos: ["NODATA 02"] });
            expect(r.score).toBe(3);
            expect(r.matched).toHaveLength(1);
            expect(r.conflicts).toEqual([]);
        });

        it("matches any of the release's labels", () => {
            const r = rankOne(
                { catno: "7243 8 55229 1 1" },
                { catnos: ["NODATA 02", "7243 8 55229 1 1"] },
            );
            expect(r.score).toBe(3);
        });

        it("subtracts when the catalog number doesn't match", () => {
            const r = rankOne({ catno: "XYZ 1" }, { catnos: ["NODATA 02"] });
            expect(r.score).toBe(-3);
            expect(r.conflicts).toHaveLength(1);
        });
    });

    describe("barcode", () => {
        it("matches on digits only", () => {
            const r = rankOne({ barcode: "724385522911" }, { barcodes: ["7 24385 52291 1"] });
            expect(r.score).toBe(5);
        });

        it("subtracts when the barcode doesn't match", () => {
            const r = rankOne({ barcode: "000000000000" }, { barcodes: ["7 24385 52291 1"] });
            expect(r.score).toBe(-5);
        });

        it("ignores the clue when Discogs has no barcode for the release", () => {
            const r = rankOne({ barcode: "724385522911" }, {});
            expect(r.score).toBe(0);
            expect(r.matched).toEqual([]);
            expect(r.conflicts).toEqual([]);
        });
    });

    describe("runout", () => {
        it("matches a clue that is one word of the etching", () => {
            const r = rankOne({ runout: "masterdisk" }, { runouts: ["BSK-3010-A Masterdisk"] });
            expect(r.score).toBe(5);
        });

        it("matches a clue that is the whole etching", () => {
            const r = rankOne(
                { runout: "BSK-3010-A Masterdisk" },
                { runouts: ["BSK-3010-A Masterdisk"] },
            );
            expect(r.score).toBe(5);
        });

        it("matches a multi-word clue given in a different order and spacing", () => {
            // People write down runouts loosely. Every word of the clue is in the etching.
            const r = rankOne(
                { runout: "Masterdisk BSK 3010" },
                { runouts: ["BSK-3010-A Masterdisk"] },
            );
            expect(r.score).toBe(5);
        });

        it("matches against any of the release's runout identifiers (side A or B)", () => {
            const r = rankOne(
                { runout: "BSK-3010-B" },
                { runouts: ["BSK-3010-A Masterdisk", "BSK-3010-B Masterdisk"] },
            );
            expect(r.score).toBe(5);
        });

        it("subtracts when a word of the clue isn't in the etching", () => {
            const r = rankOne({ runout: "Sterling" }, { runouts: ["BSK-3010-A Masterdisk"] });
            expect(r.score).toBe(-5);
            expect(r.conflicts).toHaveLength(1);
        });

        it("ignores the clue when Discogs has no runout for the release", () => {
            const r = rankOne({ runout: "Masterdisk" }, {});
            expect(r.score).toBe(0);
        });
    });

    describe("details", () => {
        it("adds a point when the details appear in the format descriptions", () => {
            const r = rankOne(
                { details: "white label" },
                { descriptions: ["LP", "Promo", "White Label"] },
            );
            expect(r.score).toBe(1);
        });

        it("also looks in the release notes", () => {
            const r = rankOne(
                { details: "hype sticker" },
                { notes: "Comes with a Hype Sticker on the shrink." },
            );
            expect(r.score).toBe(1);
        });

        it("never subtracts, since descriptions are often incomplete", () => {
            const r = rankOne({ details: "test pressing" }, { descriptions: ["LP", "Album"] });
            expect(r.score).toBe(0);
            expect(r.conflicts).toEqual([]);
        });
    });

    it("adds up several clues", () => {
        const r = rankOne(
            { catno: "BSK 3010", barcode: "075992301011", runout: "Masterdisk" },
            {
                catnos: ["BSK 3010"],
                barcodes: ["0 7599-23010-1 1"],
                runouts: ["BSK-3010-A Masterdisk"],
            },
        );
        expect(r.score).toBe(13);
        expect(r.matched).toHaveLength(3);
    });

    it("lets a matching clue and a conflicting clue cancel out", () => {
        const r = rankOne(
            { catno: "BSK 3010", runout: "Sterling" },
            { catnos: ["BSK 3010"], runouts: ["BSK-3010-A Masterdisk"] },
        );
        expect(r.score).toBe(3 - 5);
        expect(r.matched).toHaveLength(1);
        expect(r.conflicts).toHaveLength(1);
    });

    it("sorts candidates by score, highest first", () => {
        const result = new PressingIdentifier().rank({ catno: "BSK 3010", runout: "Masterdisk" }, [
            candidate(1, { catnos: ["92 30101"], runouts: ["BSK-3010-A"] }), // -3 -5
            candidate(2, { catnos: ["BSK 3010"], runouts: ["BSK-3010-A Masterdisk"] }), // +3 +5
            candidate(3, { catnos: ["BSK 3010"] }), // +3
        ]);
        expect(result.map((c) => c.version.id)).toEqual([2, 3, 1]);
        expect(result.map((c) => c.score)).toEqual([8, 3, -8]);
    });

    it("returns an empty list for no candidates", () => {
        expect(new PressingIdentifier().rank({ catno: "X" }, [])).toEqual([]);
    });

    it("uses custom weights", () => {
        const identifier = new PressingIdentifier({ weights: { catno: 10 } });
        const r = rankOne({ catno: "BSK 3010" }, { catnos: ["BSK 3010"] }, identifier);
        expect(r.score).toBe(10);
    });
});

describe("PressingIdentifier.distinguishingCheck", () => {
    const identifier = new PressingIdentifier();

    describe("runout", () => {
        it("asks about the extra etching when only the first candidate has it", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { runouts: ["BSK-3010-A Masterdisk"] }),
                ranked(2, { runouts: ["BSK-3010-A"] }),
            );
            expect(q).toBe(
                "Is 'BSK-3010-A Masterdisk' etched in the runout, or only 'BSK-3010-A'?",
            );
        });

        it("asks about the extra etching when only the second candidate has it", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { runouts: ["BSK-3010-A"] }),
                ranked(2, { runouts: ["BSK-3010-A Masterdisk"] }),
            );
            expect(q).toBe(
                "Is 'BSK-3010-A Masterdisk' etched in the runout, or only 'BSK-3010-A'?",
            );
        });

        it("asks which one when each candidate has words the other lacks", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { runouts: ["BSK-3010-A RL"] }),
                ranked(2, { runouts: ["BSK-3010-A Masterdisk"] }),
            );
            expect(q).toBe(
                "Which is etched in the runout: 'BSK-3010-A RL' or 'BSK-3010-A Masterdisk'?",
            );
        });

        it("treats etchings that differ only in spacing or case as the same", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { runouts: ["BSK-3010-A Masterdisk"] }),
                ranked(2, { runouts: ["bsk 3010 a MASTERDISK"] }),
            );
            expect(q).toBeNull();
        });

        it("skips the runout when the user already gave one", () => {
            const q = identifier.distinguishingCheck(
                { runout: "BSK-3010-A" },
                ranked(1, { runouts: ["BSK-3010-A Masterdisk"], catnos: ["BSK 3010"] }),
                ranked(2, { runouts: ["BSK-3010-A"], catnos: ["92 30101"] }),
            );
            expect(q).toBe("Which catalog number is printed on the record: BSK 3010 or 92 30101?");
        });

        it("skips the runout when only one candidate has runout data", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { runouts: ["BSK-3010-A Masterdisk"] }),
                ranked(2, {}),
            );
            expect(q).toBeNull();
        });
    });

    describe("catalog number", () => {
        it("asks which catalog number is printed", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { catnos: ["BSK 3010"] }),
                ranked(2, { catnos: ["92 30101"] }),
            );
            expect(q).toBe("Which catalog number is printed on the record: BSK 3010 or 92 30101?");
        });

        it("treats catalog numbers that differ only in formatting as the same", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { catnos: ["BSK-3010"] }),
                ranked(2, { catnos: ["bsk 3010"] }),
            );
            expect(q).toBeNull();
        });

        it("ignores 'none' and blank catalog numbers", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { catnos: ["BSK 3010", "none", ""] }),
                ranked(2, { catnos: ["BSK 3010"] }),
            );
            expect(q).toBeNull();
        });

        it("skips the catalog number when the user already gave one", () => {
            const q = identifier.distinguishingCheck(
                { catno: "BSK 3010" },
                ranked(1, { catnos: ["BSK 3010"], barcodes: ["075992301011"] }),
                ranked(2, { catnos: ["92 30101"], barcodes: ["075992301028"] }),
            );
            expect(q).toBe("Which barcode is on the sleeve: 075992301011 or 075992301028?");
        });
    });

    describe("barcode", () => {
        it("asks which barcode is on the sleeve, showing them as Discogs wrote them", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { barcodes: ["0 7599-23010-1 1"] }),
                ranked(2, { barcodes: ["0 7599-23010-2 8"] }),
            );
            expect(q).toBe("Which barcode is on the sleeve: 0 7599-23010-1 1 or 0 7599-23010-2 8?");
        });

        it("treats barcodes with the same digits as the same", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { barcodes: ["0 7599-23010-1 1"] }),
                ranked(2, { barcodes: ["075992301011"] }),
            );
            expect(q).toBeNull();
        });
    });

    describe("format descriptions", () => {
        it("asks about a description only one candidate has", () => {
            const q = identifier.distinguishingCheck(
                {},
                ranked(1, { descriptions: ["LP", "Album"] }),
                ranked(2, { descriptions: ["LP", "Album", "Promo"] }),
            );
            expect(q).toBe(
                "Is your copy described as: Promo? One of the two pressings is; the other is not.",
            );
        });

        it("skips descriptions when the user already gave details", () => {
            const q = identifier.distinguishingCheck(
                { details: "promo" },
                ranked(1, { descriptions: ["LP", "Album"] }),
                ranked(2, { descriptions: ["LP", "Album", "Promo"] }),
            );
            expect(q).toBeNull();
        });
    });

    it("prefers the runout over the catalog number, barcode and descriptions", () => {
        const q = identifier.distinguishingCheck(
            {},
            ranked(1, {
                runouts: ["BSK-3010-A RL"],
                catnos: ["BSK 3010"],
                barcodes: ["075992301011"],
                descriptions: ["LP"],
            }),
            ranked(2, {
                runouts: ["BSK-3010-A Masterdisk"],
                catnos: ["92 30101"],
                barcodes: ["075992301028"],
                descriptions: ["LP", "Promo"],
            }),
        );
        expect(q).toMatch(/^Which is etched in the runout/);
    });

    it("returns null when nothing tells the two candidates apart", () => {
        const spec: ReleaseSpec = {
            runouts: ["BSK-3010-A"],
            catnos: ["BSK 3010"],
            barcodes: ["075992301011"],
            descriptions: ["LP", "Album"],
        };
        expect(identifier.distinguishingCheck({}, ranked(1, spec), ranked(2, spec))).toBeNull();
    });
});

describe("PressingIdentifier.isConfident", () => {
    const identifier = new PressingIdentifier(); // margin 3
    const withScore = (id: number, score: number): RankedCandidate => ({ ...ranked(id), score });

    it("is not confident with no candidates", () => {
        expect(identifier.isConfident([])).toBe(false);
    });

    it("is confident in a single candidate with a positive score", () => {
        expect(identifier.isConfident([withScore(1, 1)])).toBe(true);
    });

    it("is not confident when the top score is zero or below", () => {
        expect(identifier.isConfident([withScore(1, 0)])).toBe(false);
    });

    it("needs the top score to lead by at least the margin", () => {
        expect(identifier.isConfident([withScore(1, 8), withScore(2, 5)])).toBe(true);
        expect(identifier.isConfident([withScore(1, 8), withScore(2, 6)])).toBe(false);
    });

    it("uses a custom margin", () => {
        const strict = new PressingIdentifier({ confidenceMargin: 10 });
        expect(strict.isConfident([withScore(1, 8), withScore(2, 0)])).toBe(false);
    });
});
