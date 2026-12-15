import { COLORS, SHELVES } from "./config";
import { getShelf, ledColorsToSegments, positionToLed, shelfSize } from "./ledMap";
import { occupancyOf } from "./allocation";
import type { MqttCommand, Placement, ShelfConfig, SlotAddress } from "./types";

export interface FrameInput {
  placements: readonly Pick<Placement, "shelfId" | "startPos" | "endPos">[];
  /** Destino sugerido para o produto atual (verde). */
  target?: SlotAddress | null;
  /** Indicação de erro "sem espaço" / "não cabe" (vermelho). */
  error?: boolean;
}

/**
 * Monta o quadro COMPLETO da fita. O firmware substitui todo o estado a cada "show",
 * então ocupados + destino (+ erro) precisam ir sempre juntos.
 *
 * Erro: pinta de vermelho todas as posições livres; se a estante estiver cheia,
 * pinta todos os LEDs úteis de vermelho (senão o erro ficaria invisível).
 */
export function buildFrame(input: FrameInput, shelves: readonly ShelfConfig[] = SHELVES): MqttCommand {
  const colors = new Map<number, string>();

  for (const p of input.placements) {
    const shelf = getShelf(p.shelfId, shelves);
    for (let pos = p.startPos; pos <= p.endPos; pos++) {
      colors.set(positionToLed(shelf, pos), COLORS.occupied);
    }
  }

  if (input.error) {
    let anyFree = false;
    for (const shelf of shelves) {
      const occ = occupancyOf(shelf, input.placements);
      occ.forEach((busy, pos) => {
        if (!busy) {
          anyFree = true;
          colors.set(positionToLed(shelf, pos), COLORS.error);
        }
      });
    }
    if (!anyFree) {
      for (const shelf of shelves) {
        for (let pos = 0; pos < shelfSize(shelf); pos++) {
          colors.set(positionToLed(shelf, pos), COLORS.error);
        }
      }
    }
  }

  if (input.target) {
    // O destino sobrescreve qualquer outra cor naquele trecho.
    for (let led = input.target.ledFrom; led <= input.target.ledTo; led++) {
      colors.set(led, COLORS.target);
    }
  }

  const segments = ledColorsToSegments(colors, shelves);
  return segments.length === 0 ? { action: "clear" } : { action: "show", segments };
}

/** Quadro que acende uma prateleira inteira (calibração). */
export function frameWholeShelf(shelfId: number, color: string): MqttCommand {
  const s = getShelf(shelfId);
  return { action: "show", segments: [{ from: s.ledStart, to: s.ledEnd, color }] };
}

/**
 * Calibração do sentido: posição 0 em verde e última posição em vermelho
 * (de uma prateleira ou de todas). Verde deve aparecer na ESQUERDA (saída).
 */
export function frameEnds(shelfId?: number): MqttCommand {
  const colors = new Map<number, string>();
  const targets = shelfId === undefined ? SHELVES : [getShelf(shelfId)];
  for (const s of targets) {
    colors.set(positionToLed(s, 0), COLORS.target);
    colors.set(positionToLed(s, shelfSize(s) - 1), COLORS.error);
  }
  return { action: "show", segments: ledColorsToSegments(colors) };
}

/** Calibração: todos os LEDs úteis numa cor. */
export function frameAll(color: string): MqttCommand {
  return {
    action: "show",
    segments: SHELVES.map((s) => ({ from: s.ledStart, to: s.ledEnd, color })),
  };
}
