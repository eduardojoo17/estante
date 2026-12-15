"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { ABC_BY_CODE, CATALOG } from "@/data/catalog";
import type { Product } from "@/lib/types";

/** Etiquetas EAN-13 do catálogo fictício, prontas para imprimir e escanear na demonstração. */
export default function EtiquetasPage() {
  return (
    <main className="mx-auto max-w-4xl p-4">
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Etiquetas do catálogo</h1>
          <p className="text-sm text-slate-500">
            Imprima em 100% de escala. O item marcado com ⚠ não cabe na estante (demonstra o erro).
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white"
        >
          Imprimir
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
        {CATALOG.map((p) => (
          <Label key={p.code} product={p} />
        ))}
      </div>
    </main>
  );
}

function Label({ product }: { product: Product }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    JsBarcode(svgRef.current, product.code, {
      format: "EAN13",
      width: 2,
      height: 60,
      fontSize: 16,
      margin: 8,
      background: "#ffffff",
    });
  }, [product.code]);

  const d = product.dimensions;
  const tooBig = product.code === "7891020300125";

  return (
    <div className="break-inside-avoid rounded-lg border border-dashed border-slate-400 bg-white p-2 text-center">
      <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-tight">
        {tooBig && "⚠ "}
        {product.name}
      </p>
      <svg ref={svgRef} className="mx-auto h-auto w-full max-w-[220px]" />
      <p className="text-[11px] text-slate-500">
        {d.lengthCm}×{d.widthCm}×{d.heightCm} cm · classe {ABC_BY_CODE[product.code]} · giro{" "}
        {product.monthlyTurnover}/mês
      </p>
    </div>
  );
}
