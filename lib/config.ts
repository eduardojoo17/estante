import type { AbcClass, ShelfConfig } from "./types";

// ---------------------------------------------------------------------------
// Geometria da estante
// ---------------------------------------------------------------------------

/** Comprimento útil de cada prateleira (cm). */
export const SHELF_LENGTH_CM = 23;
/** Altura útil de cada prateleira (cm). */
export const SHELF_HEIGHT_CM = 5;
/** Profundidade útil de cada prateleira (cm). */
export const SHELF_DEPTH_CM = 4;

/** LEDs úteis por prateleira. */
export const LEDS_PER_SHELF = 14;

/** Quanto cada LED "cobre" ao longo da prateleira: 23 / 14 ≈ 1,64 cm. */
export const CM_PER_LED = SHELF_LENGTH_CM / LEDS_PER_SHELF;

/** LEDs livres de folga entre produtos adjacentes (não se aplica nas extremidades). */
export const GAP_LEDS = 1;

/** Total de LEDs da fita (inclui os ignorados). */
export const STRIP_LED_COUNT = 60;

// ---------------------------------------------------------------------------
// Mapa da fita em "S"
// LEDs ignorados (sempre apagados): 1-6, 21-26, 41-45 e 60.
// ---------------------------------------------------------------------------
export const SHELVES: readonly ShelfConfig[] = [
  // CALIBRAR NO FÍSICO: confirme na página /calibracao qual lado acende como "posição 0".
  { id: 1, ledStart: 7, ledEnd: 20, reversed: false },
  // CALIBRAR NO FÍSICO: a fita volta no "S", por isso esta prateleira começa invertida.
  { id: 2, ledStart: 27, ledEnd: 40, reversed: true },
  // CALIBRAR NO FÍSICO
  { id: 3, ledStart: 46, ledEnd: 59, reversed: false },
] as const;

// ---------------------------------------------------------------------------
// Política de alocação
// ---------------------------------------------------------------------------

/** Ordem de prioridade das prateleiras por classe ABC. */
export const SHELF_PRIORITY: Record<AbcClass, readonly number[]> = {
  A: [2, 1, 3], // prateleira do meio = altura dos olhos/mãos
  B: [1, 3, 2],
  C: [3, 1, 2],
};

/** De que lado da prateleira cada classe é encostada. Esquerda = saída. */
export const CLASS_SIDE: Record<AbcClass, "left" | "right"> = {
  A: "left",
  B: "left",
  C: "right",
};

/** Limites da curva de Pareto (giro acumulado). */
export const ABC_THRESHOLDS = { A: 0.8, B: 0.95 } as const;

// ---------------------------------------------------------------------------
// Cores (contrato com o firmware)
// ---------------------------------------------------------------------------
export const COLORS = {
  occupied: "#000040", // azul fraco
  target: "#00ff00", // verde
  error: "#ff0000", // vermelho
} as const;

// ---------------------------------------------------------------------------
// MQTT
// ---------------------------------------------------------------------------
export const DEFAULT_MQTT_URL = "wss://broker.emqx.io:8084/mqtt";
export const SHELF_NAME = "estante1";
