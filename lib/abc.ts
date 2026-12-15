import { ABC_THRESHOLDS } from "./config";
import type { AbcClass } from "./types";

export interface TurnoverItem {
  code: string;
  monthlyTurnover: number;
}

/**
 * Curva ABC (Pareto) a partir do giro mensal.
 *
 * Ordena por giro decrescente e olha o percentual acumulado ANTES do item:
 * - se o acumulado anterior ainda está abaixo de 80%, o item é A
 *   (assim o item que "cruza" os 80% também é A e a classe A nunca fica vazia);
 * - abaixo de 95%, é B;
 * - caso contrário, C.
 */
export function computeAbc(
  items: readonly TurnoverItem[],
  thresholds: { A: number; B: number } = ABC_THRESHOLDS,
): Record<string, AbcClass> {
  const result: Record<string, AbcClass> = {};
  const total = items.reduce((s, i) => s + Math.max(0, i.monthlyTurnover), 0);
  if (total === 0) {
    for (const i of items) result[i.code] = "C";
    return result;
  }

  const sorted = [...items].sort((a, b) => b.monthlyTurnover - a.monthlyTurnover);
  let cumulative = 0;
  for (const item of sorted) {
    const before = cumulative / total;
    result[item.code] = before < thresholds.A ? "A" : before < thresholds.B ? "B" : "C";
    cumulative += Math.max(0, item.monthlyTurnover);
  }
  return result;
}

/** Percentual de giro acumulado por item (útil para exibir). */
export function cumulativeShare(items: readonly TurnoverItem[]): Record<string, number> {
  const total = items.reduce((s, i) => s + Math.max(0, i.monthlyTurnover), 0);
  const sorted = [...items].sort((a, b) => b.monthlyTurnover - a.monthlyTurnover);
  const out: Record<string, number> = {};
  let cum = 0;
  for (const i of sorted) {
    cum += Math.max(0, i.monthlyTurnover);
    out[i.code] = total === 0 ? 0 : cum / total;
  }
  return out;
}
