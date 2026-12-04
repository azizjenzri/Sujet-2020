import { extract } from "@/lib/debrief";
import { getStore } from "@/lib/store";
import { DebriefInput, durationMin } from "@/lib/types";
import { bad, json, userId } from "@/lib/user";

const hits = new Map<string, number[]>();

/** Transcript -> pre-filled Surfrider sheet. Nothing is stored here: the surfer validates first. */
export async function POST(req: Request) {
  const p = DebriefInput.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("Débrief invalide");
  const uid = await userId();
  const s = await getStore().get(p.data.session_id);
  if (!s || s.user_id !== uid) return bad("Session introuvable", 404);

  const now = Date.now();
  const recent = (hits.get(uid) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= 20) return bad("Trop de débriefs cette heure-ci", 429);
  hits.set(uid, [...recent, now]);

  return json(await extract(p.data.transcript, { duration_min: durationMin(s) }));
}
