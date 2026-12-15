// Tipos compartilhados do SGE - Estante Inteligente.

export type AbcClass = "A" | "B" | "C";

/** Configuração física de uma prateleira na fita de LEDs. */
export interface ShelfConfig {
  id: number;
  /** Primeiro LED útil da prateleira (numeração 1-based da fita). */
  ledStart: number;
  /** Último LED útil da prateleira (numeração 1-based da fita). */
  ledEnd: number;
  /**
   * Se true, a posição 0 (extremidade ESQUERDA, lado da saída) corresponde ao ledEnd,
   * porque a fita em "S" percorre essa prateleira da direita para a esquerda.
   */
  reversed: boolean;
}

/** Dimensões do produto em cm, como vêm do cadastro (sem orientação definida). */
export interface Dimensions {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface Product {
  code: string; // EAN-13
  name: string;
  dimensions: Dimensions;
  /** Giro mensal (unidades movimentadas por mês). Base da curva ABC. */
  monthlyTurnover: number;
}

/** Orientação escolhida para guardar o produto na prateleira. */
export interface Orientation {
  /** Medida ao longo da prateleira (o que consome LEDs). */
  alongCm: number;
  /** Medida na profundidade da prateleira (≤ 4 cm). */
  depthCm: number;
  /** Medida na altura da prateleira (≤ 5 cm). */
  heightCm: number;
}

/** Produto (1 unidade) já guardado na estante. */
export interface Placement {
  id: string;
  productCode: string;
  productName: string;
  shelfId: number;
  /** Posição inicial na prateleira (0 = esquerda/saída), inclusiva. */
  startPos: number;
  /** Posição final na prateleira, inclusiva. */
  endPos: number;
  placedAt: string; // ISO
}

/** Endereço sugerido pelo algoritmo, já convertido para LEDs reais. */
export interface SlotAddress {
  shelfId: number;
  startPos: number;
  endPos: number;
  /** Menor número de LED (1-based) do intervalo. Sempre ledFrom ≤ ledTo. */
  ledFrom: number;
  ledTo: number;
}

export type AllocationFailureReason =
  /** Nenhuma orientação respeita altura ≤ 5 cm e profundidade ≤ 4 cm. */
  | "NAO_CABE_FISICAMENTE"
  /** Cabe em altura/profundidade, mas é mais comprido que a prateleira inteira. */
  | "MAIOR_QUE_PRATELEIRA"
  /** Cabe fisicamente, mas não há segmento livre suficiente em nenhuma prateleira. */
  | "SEM_ESPACO";

export type AllocationResult =
  | {
      ok: true;
      slot: SlotAddress;
      orientation: Orientation;
      ledsNeeded: number;
    }
  | {
      ok: false;
      reason: AllocationFailureReason;
      orientation: Orientation | null;
      ledsNeeded: number | null;
    };

/** Segmento do payload MQTT. from/to são LEDs 1-based, inclusivos. */
export interface LedSegment {
  from: number;
  to: number;
  color: string;
}

export type MqttCommand =
  | { action: "show"; segments: LedSegment[] }
  | { action: "clear" };

export type MqttConnectionState = "conectando" | "online" | "offline";

/** Mensagens que o firmware publica no tópico de status. */
export type EspStatusMessage = "online" | "ok" | "json_invalido";
