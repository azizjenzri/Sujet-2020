import { computeStats } from "@/lib/stats";
import { getStore } from "@/lib/store";
import { json } from "@/lib/user";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const f = { spot: u.searchParams.get("spot") || undefined, from: u.searchParams.get("from") || undefined, to: u.searchParams.get("to") || undefined };
  return json(computeStats(await getStore().listAll(), f));
}
