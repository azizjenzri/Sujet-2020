import { getStore } from "@/lib/store";
import { HealthInput } from "@/lib/types";
import { bad, json, userId } from "@/lib/user";

/** J+2 follow-up: symptoms after the session, or "none". */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStore().get(id);
  if (!s || s.user_id !== (await userId())) return bad("Session introuvable", 404);
  const p = HealthInput.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("Réponse invalide");
  const symptoms = p.data.symptoms.includes("none") && p.data.symptoms.length > 1 ? p.data.symptoms.filter((x) => x !== "none") : p.data.symptoms;
  return json(await getStore().update(id, { health: { symptoms, answered_at: new Date().toISOString() } }));
}
