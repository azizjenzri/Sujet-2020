import { SPOTS } from "./spots";
import { durationMin, type Session } from "./types";

/** EU bathing-water monitoring covers the summer bathing season; we treat June to September as "monitored". */
export const isMonitoredMonth = (m: number) => m >= 5 && m <= 8;

export function computeStats(all: Session[], f: { spot?: string; from?: string; to?: string } = {}) {
  const s = all.filter((x) => x.end_at && (!f.spot || x.spot_id === f.spot) && (!f.from || x.start_at >= f.from) && (!f.to || x.start_at <= f.to));
  const hours = (xs: Session[]) => xs.reduce((a, x) => a + (durationMin(x) ?? 0), 0) / 60;
  const totalH = hours(s);
  const offH = hours(s.filter((x) => !isMonitoredMonth(new Date(x.start_at).getMonth())));

  const rate = (xs: Session[]) => {
    const answered = xs.filter((x) => x.health);
    const sick = answered.filter((x) => x.health!.symptoms.some((y) => y !== "none"));
    return { answered: answered.length, sick: sick.length, per100: answered.length ? Math.round((sick.length / answered.length) * 1000) / 10 : null };
  };

  const now = new Date();
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const xs = s.filter((x) => { const t = new Date(x.start_at); return t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth(); });
    return { month: d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }), hours: Math.round(hours(xs) * 10) / 10, monitored: isMonitoredMonth(d.getMonth()) };
  });

  const bySpot = SPOTS.map((sp) => {
    const xs = s.filter((x) => x.spot_id === sp.id);
    return { ...sp, sessions: xs.length, hours: Math.round(hours(xs)), symptomsPer100: rate(xs).per100 };
  }).filter((x) => x.sessions > 0);

  const symptomCounts: Record<string, number> = {};
  for (const x of s) for (const y of x.health?.symptoms ?? []) if (y !== "none") symptomCounts[y] = (symptomCounts[y] ?? 0) + 1;

  return {
    sessions: s.length,
    synthetic: s.filter((x) => x.synthetic).length,
    hours: Math.round(totalH),
    offSeasonShare: totalH ? Math.round((offH / totalH) * 100) : 0,
    health: rate(s),
    rainAlert: rate(s.filter((x) => x.rain_alert)),
    noRainAlert: rate(s.filter((x) => !x.rain_alert)),
    monthly, bySpot, symptomCounts,
  };
}
export type Stats = ReturnType<typeof computeStats>;
