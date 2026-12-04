import { EMPTY_OBS, type Observation } from "./types";

/** Offline fallback: keyword + number extraction from a French debrief. Deliberately simple; measured by scripts/eval.ts. */
const WORDS: Record<string, number> = {
  zero: 0, "zéro": 0, aucun: 0, aucune: 0, pas: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7,
  huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50,
  dizaine: 10, douzaine: 12, quinzaine: 15, vingtaine: 20, trentaine: 30, cinquantaine: 50, centaine: 100,
};
const NUM = `(\\d+|${Object.keys(WORDS).join("|")})`;
const toNum = (w: string) => (/^\d+$/.test(w) ? Number(w) : WORDS[w] ?? null);

function count(t: string, nouns: string): number | null {
  const m = t.match(new RegExp(`${NUM}\\s+(?:de\\s+|d')?(?:\\w+\\s+){0,1}(?:${nouns})`));
  return m ? toNum(m[1]) : null;
}

export function ruleExtract(transcript: string): { fields: Observation; missing: string[] } {
  const t = transcript.toLowerCase().normalize("NFC");
  const o: Observation = { ...EMPTY_OBS, pollution: [], products: [] };

  const h = t.match(/(\d+|une|deux|trois)\s*(?:heures?|h)\s*(?:et\s*)?(demie|\d+)?/);
  const mn = t.match(/(\d+)\s*(?:min|minutes)/);
  if (h) o.duration_min = (toNum(h[1]) ?? 0) * 60 + (h[2] === "demie" ? 30 : h[2] ? Number(h[2]) : 0);
  else if (/heure et demie/.test(t)) o.duration_min = 90;
  else if (mn) o.duration_min = Number(mn[1]);

  o.watersports = count(t, "surfeurs?|surfeuses?|pratiquants?|kites?|bodyboarders?|riders?");
  o.bathers = count(t, "baigneurs?|nageurs?|personnes dans l'eau");
  o.boats_fishing = count(t, "bateaux? de p[eê]che|p[eê]cheurs?");
  o.boats_leisure = count(t, "bateaux? de loisirs?|jet-?skis?|zodiacs?");
  o.boats_sail = count(t, "voiliers?|bateaux? à voiles?");
  if (/pas de bateaux?|aucun bateau/.test(t)) { o.boats_fishing ??= 0; o.boats_leisure ??= 0; o.boats_sail ??= 0; }

  const P: [RegExp, Observation["products"][number]][] = [
    [/cr[eè]me solaire|solaire|spf/, "sunscreen"], [/parfum|d[ée]o/, "perfume"], [/cr[eè]me hydratante|hydratant/, "moisturizer"],
    [/maquillage|mascara/, "makeup"], [/essence|carburant/, "fuel"], [/cigarette|clope|fum[ée]/, "cigarette"],
    [/engrais|pesticide/, "pesticide"], [/peinture/, "paint"],
  ];
  if (!/pas de cr[eè]me|rien mis|aucun produit/.test(t)) for (const [re, p] of P) if (re.test(t)) o.products.push(p);

  const Q: [RegExp, Observation["pollution"][number]][] = [
    [/mousse/, "foam"], [/odeur|[cç]a sentait|puait/, "odor"], [/marron|eau (?:trouble|colorée|verte)|couleur/, "color"],
    [/hydrocarbure|gasoil|irisé|film gras/, "hydrocarbon"], [/plastique|bouteille|sac/, "plastic"], [/algue/, "algae"],
  ];
  for (const [re, p] of Q) if (re.test(t)) o.pollution.push(p);

  if (/beaucoup de d[ée]chets|plein de d[ée]chets|tr[eè]s sale/.test(t)) o.trash_level = 3;
  else if (/quelques d[ée]chets|un peu de d[ée]chets|d[ée]chets/.test(t)) o.trash_level = /pas de d[ée]chets|aucun d[ée]chet/.test(t) ? 0 : 1;
  else if (/propre/.test(t)) o.trash_level = 0;

  const missing = (["duration_min", "watersports", "bathers", "boats_fishing", "trash_level"] as const).filter((k) => o[k] === null);
  return { fields: o, missing };
}
