"use client";

import { SHELVES } from "@/lib/config";
import { positionToLed, shelfSize } from "@/lib/ledMap";
import type { Placement, SlotAddress } from "@/lib/types";

interface ShelfViewProps {
  placements: readonly Placement[];
  target?: SlotAddress | null;
  /** Destaca as posições livres em vermelho (sem espaço / não cabe). */
  error?: boolean;
  onRemove?: (id: string) => void;
}

/**
 * Desenha as 3 prateleiras com 14 células cada.
 * A posição 0 fica sempre à ESQUERDA (saída); o número real do LED aparece em cada célula,
 * o que ajuda a conferir a calibração do sentido (prateleira 2 aparece decrescente).
 */
export default function ShelfView({ placements, target, error, onRemove }: ShelfViewProps) {
  return (
    <div className="space-y-3">
      {SHELVES.map((shelf) => {
        const size = shelfSize(shelf);
        const onShelf = placements.filter((p) => p.shelfId === shelf.id);
        const occupied = new Set<number>();
        onShelf.forEach((p) => {
          for (let i = p.startPos; i <= p.endPos; i++) occupied.add(i);
        });
        const tgt = target && target.shelfId === shelf.id ? target : null;

        return (
          <div key={shelf.id}>
            <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Prateleira {shelf.id}</span>
              <span>
                {occupied.size}/{size} LEDs ocupados
              </span>
            </div>
            <div className="flex items-stretch gap-1">
              <span className="flex w-5 items-center justify-center text-[10px] font-semibold uppercase leading-none text-slate-400 [writing-mode:vertical-rl] rotate-180">
                saída
              </span>
              {/* Uma grade de 14 colunas: células na camada de baixo, produtos sobrepostos na mesma linha */}
              <div
                className="grid flex-1 rounded-lg border-b-4 border-amber-800 bg-amber-50 p-1"
                style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: size }, (_, pos) => {
                  const free = !occupied.has(pos);
                  return (
                    <div
                      key={`c${pos}`}
                      style={{ gridColumn: pos + 1, gridRow: 1 }}
                      className={`mx-px flex h-14 items-end justify-center rounded-sm pb-0.5 text-[9px] ${
                        error && free ? "bg-red-200 text-red-700" : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {positionToLed(shelf, pos)}
                    </div>
                  );
                })}

                {onShelf.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.productName} (${p.productCode})`}
                    onClick={onRemove ? () => onRemove(p.id) : undefined}
                    disabled={!onRemove}
                    style={{ gridColumn: `${p.startPos + 1} / ${p.endPos + 2}`, gridRow: 1 }}
                    className="z-10 mx-px mb-4 overflow-hidden rounded-md bg-blue-900 px-1 text-left text-[10px] font-medium leading-tight text-blue-50"
                  >
                    <span className="line-clamp-2">{p.productName}</span>
                  </button>
                ))}

                {tgt && (
                  <div
                    style={{ gridColumn: `${tgt.startPos + 1} / ${tgt.endPos + 2}`, gridRow: 1 }}
                    className="z-20 mx-px mb-4 flex animate-pulse items-center justify-center rounded-md bg-green-500 text-xs font-bold text-white ring-4 ring-green-300"
                  >
                    AQUI
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-600">
        <Legend className="bg-blue-900" label="Ocupado" />
        <Legend className="bg-green-500" label="Destino" />
        <Legend className="bg-slate-100 ring-1 ring-slate-300" label="Livre" />
        {error && <Legend className="bg-red-200" label="Sem espaço" />}
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`inline-block h-3 w-3 rounded-sm ${className}`} />
      {label}
    </span>
  );
}
