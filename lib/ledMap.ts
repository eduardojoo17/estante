import { CM_PER_LED, SHELVES } from "./config";
import type { LedSegment, ShelfConfig } from "./types";

/** Quantidade de posições (LEDs) de uma prateleira. */
export function shelfSize(shelf: ShelfConfig): number {
  return shelf.ledEnd - shelf.ledStart + 1;
}

export function getShelf(shelfId: number, shelves: readonly ShelfConfig[] = SHELVES): ShelfConfig {
  const shelf = shelves.find((s) => s.id === shelfId);
  if (!shelf) throw new Error(`Prateleira ${shelfId} não existe`);
  return shelf;
}

/**
 * LEDs necessários para um comprimento ao longo da prateleira.
 * O epsilon evita que erro de ponto flutuante transforme, por ex., 3,2857142857/1,6428571 = 2,0000000001
 * em 3 LEDs.
 */
export function ledsNeeded(lengthCm: number, cmPerLed: number = CM_PER_LED): number {
  if (!Number.isFinite(lengthCm) || lengthCm <= 0) {
    throw new RangeError(`Comprimento inválido: ${lengthCm}`);
  }
  return Math.ceil(lengthCm / cmPerLed - 1e-9);
}

/**
 * Converte a posição lógica na prateleira (0 = extremidade esquerda, lado da saída)
 * no número REAL do LED na fita (1-based).
 *
 * Ponto crítico: como a fita está dobrada em "S", em prateleiras `reversed` a posição 0
 * fica no ledEnd e as posições crescem em direção ao ledStart.
 */
export function positionToLed(shelf: ShelfConfig, pos: number): number {
  const size = shelfSize(shelf);
  if (!Number.isInteger(pos) || pos < 0 || pos >= size) {
    throw new RangeError(`Posição ${pos} fora da prateleira ${shelf.id} (0..${size - 1})`);
  }
  return shelf.reversed ? shelf.ledEnd - pos : shelf.ledStart + pos;
}

/** Inverso de positionToLed. Retorna null se o LED não pertence à prateleira. */
export function ledToPosition(shelf: ShelfConfig, led: number): number | null {
  if (!Number.isInteger(led) || led < shelf.ledStart || led > shelf.ledEnd) return null;
  return shelf.reversed ? shelf.ledEnd - led : led - shelf.ledStart;
}

/** Converte um intervalo de posições em intervalo de LEDs, garantindo from ≤ to. */
export function positionRangeToLeds(
  shelf: ShelfConfig,
  startPos: number,
  endPos: number,
): { ledFrom: number; ledTo: number } {
  const a = positionToLed(shelf, startPos);
  const b = positionToLed(shelf, endPos);
  return { ledFrom: Math.min(a, b), ledTo: Math.max(a, b) };
}

/** O LED pertence a alguma faixa útil? */
export function isUsableLed(led: number, shelves: readonly ShelfConfig[] = SHELVES): boolean {
  return shelves.some((s) => led >= s.ledStart && led <= s.ledEnd);
}

/** Todos os LEDs úteis em ordem crescente. */
export function usableLeds(shelves: readonly ShelfConfig[] = SHELVES): number[] {
  const leds: number[] = [];
  for (const s of shelves) for (let l = s.ledStart; l <= s.ledEnd; l++) leds.push(l);
  return leds.sort((x, y) => x - y);
}

/**
 * Compacta um mapa LED→cor em segmentos {from,to,color}, juntando LEDs consecutivos
 * de mesma cor. LEDs fora das faixas úteis são descartados (o app nunca os envia).
 */
export function ledColorsToSegments(
  colors: ReadonlyMap<number, string>,
  shelves: readonly ShelfConfig[] = SHELVES,
): LedSegment[] {
  const segments: LedSegment[] = [];
  let current: LedSegment | null = null;
  for (const led of usableLeds(shelves)) {
    const color = colors.get(led);
    if (color && current && current.color === color && current.to === led - 1) {
      current.to = led;
      continue;
    }
    if (current) segments.push(current);
    current = color ? { from: led, to: led, color } : null;
  }
  if (current) segments.push(current);
  return segments;
}
