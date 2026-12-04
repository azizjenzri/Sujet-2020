"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Conditions, Spot } from "@/lib/types";

type SpotD = Spot & { dist_m: number | null };
const arrow = (deg: number | null) => (deg === null ? "" : ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(deg / 45) % 8]);

export default function Home() {
  const router = useRouter();
  const [spots, setSpots] = useState<SpotD[]>([]);
  const [spotId, setSpotId] = useState<string>("");
  const [c, setC] = useState<Conditions | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("ecume_spot");
    const load = (q = "") => fetch(`/api/spots${q}`).then((r) => r.json()).then((s: SpotD[]) => {
      setSpots(s);
      setSpotId((cur) => cur || (q ? s[0].id : saved ?? s[0].id));
    });
    load();
    navigator.geolocation?.getCurrentPosition((p) => load(`?lat=${p.coords.latitude}&lon=${p.coords.longitude}`), () => {}, { timeout: 5000 });
  }, []);

  useEffect(() => {
    if (!spotId) return;
    localStorage.setItem("ecume_spot", spotId);
    setC(null);
    fetch(`/api/conditions/${spotId}`).then((r) => r.json()).then(setC).catch(() => setErr("Conditions indisponibles"));
  }, [spotId]);

  async function start() {
    setBusy(true); setErr("");
    const r = await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ spot_id: spotId, activity: "surf" }) });
    if (!r.ok) { setBusy(false); setErr("Impossible de démarrer la session"); return; }
    const s = await r.json();
    router.push(`/session/${s.id}`);
  }

  const spot = spots.find((s) => s.id === spotId);
  return (
    <div>
      <section className="bg-sea text-foam px-4 pb-8 pt-4">
        <div className="mx-auto max-w-5xl">
          <label htmlFor="spot" className="text-sm opacity-80">Spot</label>
          <select id="spot" value={spotId} onChange={(e) => setSpotId(e.target.value)}
            className="block w-full max-w-md mt-1 rounded-lg bg-white/10 border border-white/30 px-3 py-3 text-lg">
            {spots.map((s) => <option key={s.id} value={s.id} className="text-black">{s.name}, {s.city}{s.dist_m !== null ? ` (${(s.dist_m / 1000).toFixed(0)} km)` : ""}</option>)}
          </select>
          <h1 className="text-5xl font-bold mt-5">{spot ? spot.name : "…"}</h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
            <Fig label="Houle" v={c?.swell_m} unit="m" sub={c?.period_s ? `${c.period_s} s ${arrow(c.swell_dir)}` : ""} big />
            <Fig label="Vent" v={c?.wind_kmh} unit="km/h" sub={arrow(c?.wind_dir ?? null)} />
            <Fig label="Eau" v={c?.water_c} unit="°C" sub={c?.air_c != null ? `air ${c.air_c} °C` : ""} />
            <Fig label="Pluie 48 h" v={c?.rain48h_mm} unit="mm" />
          </div>
          {c?.rain_alert && (
            <p role="alert" className="mt-5 rounded-lg bg-buoy text-white px-4 py-3 font-semibold max-w-2xl">
              {c.rain48h_mm} mm de pluie en 48 h : l&apos;eau peut être dégradée par le ruissellement. Évitez de boire la tasse, rincez-vous après.
            </p>
          )}
          {c?.stale && <p className="mt-3 text-sm opacity-80">Conditions non actualisées (réseau ou API indisponible).</p>}
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-4 py-6">
        <button onClick={start} disabled={busy || !spotId}
          className="w-full sm:w-auto sm:min-w-80 rounded-2xl bg-buoy text-white text-2xl font-display font-bold px-8 py-5 shadow-lg disabled:opacity-60">
          {busy ? "Démarrage…" : "À l'eau"}
        </button>
        {err && <p className="mt-3 text-buoy">{err}</p>}
        <p className="mt-4 text-mut max-w-xl">Un tap en entrant, un tap en sortant, 15 secondes de voix. Votre session devient une mesure que Surfrider ne peut pas obtenir autrement, surtout l&apos;hiver.</p>
      </section>
    </div>
  );
}

function Fig({ label, v, unit, sub, big }: { label: string; v: number | null | undefined; unit: string; sub?: string; big?: boolean }) {
  return (
    <div className="border-t-2 border-white/40 pt-2">
      <div className="text-sm opacity-80">{label}</div>
      <div className={`font-display font-bold ${big ? "text-5xl" : "text-4xl"} whitespace-nowrap`}>{v ?? "–"}<span className="text-xl font-semibold ml-1">{unit}</span></div>
      {sub && <div className="text-sm opacity-80">{sub}</div>}
    </div>
  );
}
