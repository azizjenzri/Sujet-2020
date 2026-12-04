import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { syntheticSessions } from "./synthetic";
import type { Session, Observation, Symptom } from "./types";

/** One data API for the routes. In-memory by default (works with zero setup), Supabase when configured. */
export interface Store {
  create(s: Session): Promise<Session>;
  get(id: string): Promise<Session | null>;
  update(id: string, patch: Partial<Session>): Promise<Session | null>;
  listByUser(userId: string): Promise<Session[]>;
  listAll(): Promise<Session[]>;
}

const g = globalThis as unknown as { __ecumeMem?: Map<string, Session> };

class MemoryStore implements Store {
  private m: Map<string, Session>;
  constructor() {
    g.__ecumeMem ??= new Map(syntheticSessions().map((s) => [s.id, s]));
    this.m = g.__ecumeMem;
  }
  async create(s: Session) { this.m.set(s.id, s); return s; }
  async get(id: string) { return this.m.get(id) ?? null; }
  async update(id: string, patch: Partial<Session>) {
    const cur = this.m.get(id); if (!cur) return null;
    const next = { ...cur, ...patch }; this.m.set(id, next); return next;
  }
  async listByUser(u: string) { return [...this.m.values()].filter((s) => s.user_id === u).sort((a, b) => b.start_at.localeCompare(a.start_at)); }
  async listAll() { return [...this.m.values()]; }
}

type Row = Omit<Session, "health"> & { health_reports: { symptoms: Symptom[]; answered_at: string } | null };
const fromRow = ({ health_reports, ...r }: Row): Session => ({ ...r, health: health_reports ?? null });

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}
  private sel = "id,user_id,spot_id,activity,start_at,end_at,source,conditions,rain_alert,synthetic,observation,ai_confidence,health_reports(symptoms,answered_at)";
  async create(s: Session) {
    const { health, ...row } = s; void health;
    const { data, error } = await this.db.from("sessions").insert(row).select(this.sel).single();
    if (error) throw error; return fromRow(data as unknown as Row);
  }
  async get(id: string) {
    const { data, error } = await this.db.from("sessions").select(this.sel).eq("id", id).maybeSingle();
    if (error) throw error; return data ? fromRow(data as unknown as Row) : null;
  }
  async update(id: string, patch: Partial<Session>) {
    const { health, ...row } = patch;
    if (health) {
      const { error } = await this.db.from("health_reports").upsert({ session_id: id, ...health });
      if (error) throw error;
    }
    if (Object.keys(row).length) {
      const { error } = await this.db.from("sessions").update(row).eq("id", id);
      if (error) throw error;
    }
    return this.get(id);
  }
  async listByUser(u: string) {
    const { data, error } = await this.db.from("sessions").select(this.sel).eq("user_id", u).order("start_at", { ascending: false });
    if (error) throw error; return (data as unknown as Row[]).map(fromRow);
  }
  async listAll() {
    const { data, error } = await this.db.from("sessions").select(this.sel).not("end_at", "is", null).limit(10000);
    if (error) throw error; return (data as unknown as Row[]).map(fromRow);
  }
}

let store: Store | null = null;
export function getStore(): Store {
  if (store) return store;
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  store = url && key ? new SupabaseStore(createClient(url, key, { auth: { persistSession: false } })) : new MemoryStore();
  return store;
}

export const isSupabase = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export type { Observation };
