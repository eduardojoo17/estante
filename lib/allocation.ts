import {
  CLASS_SIDE,
  CM_PER_LED,
  GAP_LEDS,
  SHELF_DEPTH_CM,
  SHELF_HEIGHT_CM,
  SHELF_PRIORITY,
  SHELVES,
} from "./config";
import { getShelf, ledsNeeded, positionRangeToLeds, shelfSize } from "./ledMap";
import type {
  AbcClass,
  AllocationResult,
  Dimensions,
  Orientation,
  Placement,
  ShelfConfig,
  SlotAddress,
} from "./types";

// ---------------------------------------------------------------------------
// Orientação
// ---------------------------------------------------------------------------

export interface OrientationLimits {
  maxHeightCm: number;
  maxDepthCm: number;
}

const DEFAULT_LIMITS: OrientationLimits = {
  maxHeightCm: SHELF_HEIGHT_CM,
  maxDepthCm: SHELF_DEPTH_CM,
};

/** As 6 permutações das 3 dimensões como (ao longo, profundidade, altura). */
export function allOrientations(d: Dimensions): Orientation[] {
  const [a, b, c] = [d.lengthCm, d.widthCm, d.heightCm];
  const perms: Array<[number, number, number]> = [
    [a, b, c],
    [a, c, b],
    [b, a, c],
    [b, c, a],
    [c, a, b],
    [c, b, a],
  ];
  return perms.map(([alongCm, depthCm, heightCm]) => ({ alongCm, depthCm, heightCm }));
}

/**
 * Escolhe a orientação válida (altura ≤ 5, profundidade ≤ 4) que ocupa o MENOR
 * comprimento ao longo da prateleira. Empate: prefere a mais baixa (mais estável).
 * Retorna null se nenhuma orientação couber fisicamente.
 */
export function bestOrientation(
  d: Dimensions,
  limits: OrientationLimits = DEFAULT_LIMITS,
): Orientation | null {
  const valid = allOrientations(d).filter(
    (o) => o.heightCm <= limits.maxHeightCm && o.depthCm <= limits.maxDepthCm,
  );
  if (valid.length === 0) return null;
  valid.sort((x, y) => x.alongCm - y.alongCm || x.heightCm - y.heightCm || x.depthCm - y.depthCm);
  return valid[0] ?? null;
}

// ---------------------------------------------------------------------------
// Ocupação
// ---------------------------------------------------------------------------

/** Vetor de ocupação de uma prateleira: true = posição ocupada. */
export function occupancyOf(
  shelf: ShelfConfig,
  placements: readonly Pick<Placement, "shelfId" | "startPos" | "endPos">[],
): boolean[] {
  const occ = new Array<boolean>(shelfSize(shelf)).fill(false);
  for (const p of placements) {
    if (p.shelfId !== shelf.id) continue;
    for (let i = p.startPos; i <= p.endPos; i++) {
      if (i >= 0 && i < occ.length) occ[i] = true;
    }
  }
  return occ;
}

export interface FreeRun {
  /** Primeira posição livre (inclusiva). */
  start: number;
  /** Última posição livre (inclusiva). */
  end: number;
}

/** Trechos contíguos de posições livres. */
export function freeRuns(occ: readonly boolean[]): FreeRun[] {
  const runs: FreeRun[] = [];
  let start = -1;
  for (let i = 0; i <= occ.length; i++) {
    const free = i < occ.length && !occ[i];
    if (free && start < 0) start = i;
    if (!free && start >= 0) {
      runs.push({ start, end: i - 1 });
      start = -1;
    }
  }
  return runs;
}

/**
 * Parte de um trecho livre que pode receber produto, descontando a folga apenas
 * nos lados que encostam em outro produto (nas extremidades da prateleira não há folga).
 * Retorna null se a folga consumir o trecho inteiro.
 */
export function usableWindow(run: FreeRun, shelfLen: number, gap: number): FreeRun | null {
  const start = run.start > 0 ? run.start + gap : run.start;
  const end = run.end < shelfLen - 1 ? run.end - gap : run.end;
  return end >= start ? { start, end } : null;
}

// ---------------------------------------------------------------------------
// Alocação
// ---------------------------------------------------------------------------

export interface AllocationOptions {
  shelves?: readonly ShelfConfig[];
  priority?: Record<AbcClass, readonly number[]>;
  gap?: number;
  cmPerLed?: number;
  limits?: OrientationLimits;
}

/**
 * Procura o melhor lugar em UMA prateleira (best-fit):
 * entre os trechos que comportam o produto + folga, escolhe o de menor sobra.
 * Empate de sobra: o mais próximo do lado preferido da classe.
 * Dentro do trecho, encosta o produto no lado preferido (A/B esquerda, C direita).
 */
export function findSlotInShelf(
  shelf: ShelfConfig,
  placements: readonly Pick<Placement, "shelfId" | "startPos" | "endPos">[],
  needed: number,
  side: "left" | "right",
  gap: number = GAP_LEDS,
): { startPos: number; endPos: number } | null {
  const len = shelfSize(shelf);
  const windows = freeRuns(occupancyOf(shelf, placements))
    .map((r) => usableWindow(r, len, gap))
    .filter((w): w is FreeRun => w !== null && w.end - w.start + 1 >= needed);

  if (windows.length === 0) return null;

  windows.sort((x, y) => {
    const leftoverDiff = x.end - x.start - (y.end - y.start);
    if (leftoverDiff !== 0) return leftoverDiff;
    return side === "left" ? x.start - y.start : y.end - x.end;
  });

  const w = windows[0]!;
  return side === "left"
    ? { startPos: w.start, endPos: w.start + needed - 1 }
    : { startPos: w.end - needed + 1, endPos: w.end };
}

/**
 * Calcula o endereço para 1 unidade do produto.
 * Percorre as prateleiras na ordem de prioridade da classe e devolve o primeiro encaixe.
 */
export function allocate(
  dimensions: Dimensions,
  abcClass: AbcClass,
  placements: readonly Pick<Placement, "shelfId" | "startPos" | "endPos">[],
  opts: AllocationOptions = {},
): AllocationResult {
  const shelves = opts.shelves ?? SHELVES;
  const priority = opts.priority ?? SHELF_PRIORITY;
  const gap = opts.gap ?? GAP_LEDS;
  const cmPerLed = opts.cmPerLed ?? CM_PER_LED;

  const orientation = bestOrientation(dimensions, opts.limits ?? DEFAULT_LIMITS);
  if (!orientation) {
    return { ok: false, reason: "NAO_CABE_FISICAMENTE", orientation: null, ledsNeeded: null };
  }

  const needed = ledsNeeded(orientation.alongCm, cmPerLed);
  const maxLen = Math.max(...shelves.map(shelfSize));
  if (needed > maxLen) {
    return { ok: false, reason: "MAIOR_QUE_PRATELEIRA", orientation, ledsNeeded: needed };
  }

  const side = CLASS_SIDE[abcClass];
  for (const shelfId of priority[abcClass]) {
    const shelf = getShelf(shelfId, shelves);
    const pos = findSlotInShelf(shelf, placements, needed, side, gap);
    if (pos) {
      const slot: SlotAddress = {
        shelfId,
        ...pos,
        ...positionRangeToLeds(shelf, pos.startPos, pos.endPos),
      };
      return { ok: true, slot, orientation, ledsNeeded: needed };
    }
  }

  return { ok: false, reason: "SEM_ESPACO", orientation, ledsNeeded: needed };
}
