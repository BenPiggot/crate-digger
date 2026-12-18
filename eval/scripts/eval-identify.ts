import { readFile } from "node:fs/promises";
import { settingsFromEnv } from "../../src/core/config.js";
import { CrateDigger } from "../../src/core/service.js";
import type { PressingClues } from "../../src/core/identify.js";
import type { PressingTarget } from "../../src/core/models.js";

interface EvalCase {
    name: string;
    target: PressingTarget;
    clues: PressingClues;
    expected_release_id: number;
}

const record = process.argv.includes("--record");
const FOREVER = 24 * 365 * 100; // hours

const settings = {
    ...settingsFromEnv(process.env, { loadDotenv: true }),
    cacheDir: "eval/fixtures",
    versionsTtlHours: FOREVER,
    releasesTtlHours: FOREVER,
    statsTtlHours: FOREVER,
};

if (!record) {
    globalThis.fetch = (input) =>
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        Promise.reject(new Error(`Not recorded: ${String(input)}. Run eval:record first.`));
}

const cases: EvalCase[] = JSON.parse(await readFile("eval/pressings.json", "utf-8")) as EvalCase[];
const digger = new CrateDigger(settings);

let top1 = 0;
let top2 = 0;
let confidentAndWrong = 0;
const misses: string[] = [];

for (const c of cases) {
    const result = await digger.identifyPressing(c.target, c.clues);
    const ids = result.matches.map((m) => m.release.id);
    const rank = ids.indexOf(c.expected_release_id);
    if (rank === 0) top1++;
    if (rank === 0 || rank === 1) top2++;
    if (result.confident && rank !== 0) confidentAndWrong++;
    if (rank !== 0) {
        misses.push(
            `${c.name}: expected ${c.expected_release_id}, got [${ids.join(", ")}]` +
                (rank === -1 ? " (not in top 3)" : ` (ranked ${rank + 1})`),
        );
    }
}

const pct = (n: number) => `${((100 * n) / cases.length).toFixed(0)}%`;
console.group(`${cases.length} cases`);
console.log(`Top 1: ${top1} ${pct(top1)}`);
console.log(`Top 2: ${top2} ${pct(top2)}`);
console.log(`Confident but Wrong: ${confidentAndWrong} ${pct(confidentAndWrong)}`);
if (misses.length > 0) {
    console.log(`\nMisses:\n ${misses.join("\n ")}`);
}
