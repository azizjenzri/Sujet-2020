"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Stats } from "@/lib/stats";

/** Circles sized by exposure hours, coloured by symptoms per 100 answered sessions. */
export default function SpotMap({ spots }: { spots: Stats["bySpot"] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false }).setView([46.6, -1.5], 5);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);
      const maxH = Math.max(1, ...spots.map((s) => s.hours));
      for (const s of spots) {
        const r = s.symptomsPer100 ?? 0;
        const color = r >= 20 ? "#ff5a36" : r >= 12 ? "#f0a030" : "#0a6e9a";
        L.circleMarker([s.lat, s.lon], { radius: 6 + 18 * Math.sqrt(s.hours / maxH), color, fillColor: color, fillOpacity: 0.55, weight: 2 })
          .bindTooltip(`${s.name} (${s.city}) : ${s.hours} h, ${s.sessions} sessions, ${s.symptomsPer100 ?? "–"} symptômes / 100`)
          .addTo(map);
      }
    });
    return () => { cancelled = true; map?.remove(); };
  }, [spots]);
  return <div ref={el} className="h-80 sm:h-[420px] rounded-xl border border-line z-0" role="img" aria-label="Carte des spots : heures d'exposition et taux de symptômes" />;
}
