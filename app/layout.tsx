import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-barlow" });
const barlowC = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow-condensed" });

export const metadata: Metadata = { title: "Écume", description: "Chaque session de surf devient une mesure de la qualité de l'eau, toute l'année." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#04466b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={`${barlow.variable} ${barlowC.variable} font-sans antialiased min-h-dvh flex flex-col`}>
        <header className="bg-sea text-foam">
          <nav className="mx-auto max-w-5xl flex items-center gap-1 px-4 py-2 overflow-x-auto">
            <Link href="/" className="font-display text-2xl font-bold mr-auto pr-4">Écume</Link>
            <Link href="/" className="px-3 py-2 rounded-lg hover:bg-white/10">Spot</Link>
            <Link href="/carnet" className="px-3 py-2 rounded-lg hover:bg-white/10">Carnet</Link>
            <Link href="/console" className="px-3 py-2 rounded-lg hover:bg-white/10">Console Surfrider</Link>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="text-sm text-mut px-4 py-6 text-center">Données de conditions : Open-Meteo. Prototype Nuit de l&apos;Info.</footer>
      </body>
    </html>
  );
}
