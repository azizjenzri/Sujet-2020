import { cookies } from "next/headers";

/** Pseudonymous device id set by middleware.ts. Swap for Supabase Auth (magic link) when time allows. */
export async function userId(): Promise<string> {
  return (await cookies()).get("ecume_uid")?.value ?? "anonymous";
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const bad = (msg: string, status = 400) => Response.json({ error: msg }, { status });
