import { z } from "zod";

export const ACTIVITIES = ["surf", "kite", "bodyboard", "swim", "other"] as const;
export const PRODUCTS = ["sunscreen", "perfume", "moisturizer", "makeup", "fuel", "cigarette", "pesticide", "paint", "other"] as const;
export const POLLUTION = ["foam", "odor", "color", "hydrocarbon", "plastic", "algae"] as const;
export const SYMPTOMS = ["ear", "gastro", "skin", "eyes", "none"] as const;

export const LABELS: Record<string, string> = {
  surf: "Surf", kite: "Kitesurf", bodyboard: "Bodyboard", swim: "Nage", other: "Autre",
  sunscreen: "Crème solaire", perfume: "Parfum / déodorant", moisturizer: "Crème hydratante",
  makeup: "Maquillage", fuel: "Essence", cigarette: "Cigarette", pesticide: "Engrais / pesticides", paint: "Peintures",
  foam: "Mousse", odor: "Odeur", color: "Eau colorée", hydrocarbon: "Hydrocarbures", plastic: "Plastiques", algae: "Algues",
  ear: "Otite", gastro: "Gastro", skin: "Irritation peau", eyes: "Yeux irrités", none: "Rien",
};

export type Activity = (typeof ACTIVITIES)[number];
export type Product = (typeof PRODUCTS)[number];
export type Symptom = (typeof SYMPTOMS)[number];

export interface Spot { id: string; name: string; city: string; lat: number; lon: number }

export interface Conditions {
  swell_m: number | null; period_s: number | null; swell_dir: number | null;
  wind_kmh: number | null; wind_dir: number | null; water_c: number | null; air_c: number | null;
  rain48h_mm: number | null; rain_alert: boolean; fetched_at: string; stale?: boolean;
}

/** Surfrider sheet fields: what the debrief fills and the surfer validates. */
export const Observation = z.object({
  duration_min: z.number().int().min(0).max(600).nullable(),
  bathers: z.number().int().min(0).nullable(),
  watersports: z.number().int().min(0).nullable(),
  boats_fishing: z.number().int().min(0).nullable(),
  boats_leisure: z.number().int().min(0).nullable(),
  boats_sail: z.number().int().min(0).nullable(),
  trash_level: z.number().int().min(0).max(3).nullable(),
  pollution: z.array(z.enum(POLLUTION)),
  products: z.array(z.enum(PRODUCTS)),
  notes: z.string().max(1000).nullable(),
});
export type Observation = z.infer<typeof Observation>;

export const EMPTY_OBS: Observation = {
  duration_min: null, bathers: null, watersports: null, boats_fishing: null, boats_leisure: null,
  boats_sail: null, trash_level: null, pollution: [], products: [], notes: null,
};

export interface Session {
  id: string; user_id: string; spot_id: string; activity: Activity;
  start_at: string; end_at: string | null; source: "live" | "manual" | "voice";
  conditions: Conditions | null; rain_alert: boolean; synthetic?: boolean;
  observation: Observation | null; ai_confidence: Record<string, "high" | "low"> | null;
  health: { symptoms: Symptom[]; answered_at: string } | null;
}

export const NewSession = z.object({
  spot_id: z.string().min(1),
  activity: z.enum(ACTIVITIES).default("surf"),
  start_at: z.string().datetime().optional(),
  end_at: z.string().datetime().optional(),
});

export const HealthInput = z.object({ symptoms: z.array(z.enum(SYMPTOMS)).min(1) });
export const DebriefInput = z.object({ session_id: z.string().min(1), transcript: z.string().min(3).max(4000) });

/** Exposure time: the duration the surfer confirmed on the sheet, else the timer. */
export function durationMin(s: Pick<Session, "start_at" | "end_at"> & { observation?: Observation | null }): number | null {
  if (!s.end_at) return null;
  if (s.observation?.duration_min != null) return s.observation.duration_min;
  return Math.max(0, Math.round((Date.parse(s.end_at) - Date.parse(s.start_at)) / 60000));
}
