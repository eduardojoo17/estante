import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "SGE - Estante Inteligente",
  description: "Endereçamento de estoque com LEDs",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">
        <header className="no-print sticky top-0 z-40 bg-slate-900 text-white">
          <nav className="mx-auto flex max-w-xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/" className="mr-auto font-bold">
              SGE · Estante
            </Link>
            <Link href="/etiquetas" className="text-slate-300 hover:text-white">
              Etiquetas
            </Link>
            <Link href="/calibracao" className="text-slate-300 hover:text-white">
              Calibração
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
