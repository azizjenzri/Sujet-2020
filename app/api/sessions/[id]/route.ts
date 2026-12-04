import { getStore } from "@/lib/store";
import { bad, json, userId } from "@/lib/user";
import { z } from "zod";

async function own(id: string) {
  const s = await getStore().get(id);
  return s && s.user_id === (await userId()) ? s : null;
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await own((await params).id);
  return s ? json(s) : bad("Session introuvable", 404);
}

/** End a session ("Je sors") or correct its times. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await own(id);
  if (!s) return bad("Session introuvable", 404);
  const p = z.object({ end_at: z.string().datetime().optional(), start_at: z.string().datetime().optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return bad("Requête invalide");
  const start_at = p.data.start_at ?? s.start_at;
  const end_at = p.data.end_at ?? new Date().toISOString();
  if (end_at < start_at) return bad("La fin est avant le début");
  return json(await getStore().update(id, { start_at, end_at }));
}
