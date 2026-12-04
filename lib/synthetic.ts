import { SPOTS } from "./spots";
import type { Observation, Session, Symptom, Product } from "./types";

/** ~400 synthetic sessions over the last 12 months so the console has something to show. Marked synthetic. */
export function syntheticSessions(n = 400): Session[] {
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const out: Session[] = [];
  const now = Date.now();
  for (let i = 0; i < n; i++) {
    const daysAgo = Math.floor(rnd() * 365);
    const start = new Date(now - daysAgo * 86400000);
    start.setHours(7 + Math.floor(rnd() * 11), Math.floor(rnd() * 60), 0, 0);
    const month = start.getMonth();
    const winter = month <= 3 || month >= 9;
    const dur = 45 + Math.floor(rnd() * (winter ? 90 : 120));
    const rain = winter ? Math.round(rnd() * 30) : Math.round(rnd() * 12);
    const rainAlert = rain >= 10;
    const products: Product[] = rnd() < (winter ? 0.15 : 0.7) ? ["sunscreen"] : [];
    if (rnd() < 0.1) products.push(pick(["perfume", "moisturizer", "cigarette"] as const));
    const obs: Observation = {
      duration_min: dur,
      bathers: winter ? Math.floor(rnd() * 3) : Math.floor(rnd() * 60),
      watersports: 2 + Math.floor(rnd() * (winter ? 12 : 40)),
      boats_fishing: Math.floor(rnd() * 3), boats_leisure: winter ? 0 : Math.floor(rnd() * 5), boats_sail: Math.floor(rnd() * 2),
      trash_level: Math.min(3, Math.floor(rnd() * (rainAlert ? 4 : 2.5))),
      pollution: rainAlert && rnd() < 0.5 ? ["foam", "color"] : rnd() < 0.1 ? ["plastic"] : [],
      products, notes: null,
    };
    const answered = rnd() < 0.7;
    const sick = rnd() < (rainAlert ? 0.28 : 0.09);
    const symptoms: Symptom[] = sick ? [pick(["ear", "gastro", "skin", "ear"] as const)] : ["none"];
    const end = new Date(start.getTime() + dur * 60000);
    out.push({
      id: `syn-${i}`, user_id: `syn-user-${i % 60}`, spot_id: pick(SPOTS).id, activity: rnd() < 0.85 ? "surf" : pick(["kite", "bodyboard"] as const),
      start_at: start.toISOString(), end_at: end.toISOString(), source: "manual",
      conditions: null, rain_alert: rainAlert, synthetic: true, observation: obs, ai_confidence: null,
      health: answered && daysAgo >= 2 ? { symptoms, answered_at: new Date(end.getTime() + 2 * 86400000).toISOString() } : null,
    });
  }
  return out;
}
