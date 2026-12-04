/**
 * Measures the debrief extraction on eval/cases.json (written by the team; small and not representative).
 *   npm run eval            -> Claude if ANTHROPIC_API_KEY is set, else the rules fallback
 *   npm run eval -- rules   -> rules fallback only
 * Reports per-field accuracy and the invention rate (a value returned where the expected one is null).
 */
import { readFileSync } from "node:fs";
import { extract } from "../lib/debrief";
import { ruleExtract } from "../lib/rules";
import type { Observation } from "../lib/types";

type Case = { transcript: string; expected: Partial<Observation> };
const cases: Case[] = JSON.parse(readFileSync("eval/cases.json", "utf8"));
const rulesOnly = process.argv.includes("rules");

const same = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? [...a].sort().join() === [...b].sort().join() : a === b;

async function main() {
  const perField: Record<string, { ok: number; n: number }> = {};
  let invented = 0, nullChecks = 0, engine = "rules";
  for (const c of cases) {
    const got = rulesOnly ? { fields: ruleExtract(c.transcript).fields, engine: "rules" } : await extract(c.transcript, {});
    engine = got.engine;
    for (const [k, exp] of Object.entries(c.expected)) {
      const v = got.fields[k as keyof Observation];
      perField[k] ??= { ok: 0, n: 0 };
      perField[k].n++;
      if (same(v, exp)) perField[k].ok++;
      else console.log(`  ✗ ${k}: attendu ${JSON.stringify(exp)}, obtenu ${JSON.stringify(v)}  «${c.transcript.slice(0, 50)}…»`);
      if (exp === null) { nullChecks++; if (v !== null) invented++; }
    }
  }
  const tot = Object.values(perField).reduce((a, f) => ({ ok: a.ok + f.ok, n: a.n + f.n }), { ok: 0, n: 0 });
  console.log(`\nMoteur : ${engine} · ${cases.length} cas`);
  for (const [k, f] of Object.entries(perField)) console.log(`${k.padEnd(14)} ${f.ok}/${f.n}`);
  console.log(`\nExactitude globale : ${Math.round((tot.ok / tot.n) * 100)} % (${tot.ok}/${tot.n} champs)`);
  console.log(`Inventions : ${invented}/${nullChecks} champs attendus vides`);
}
main();
