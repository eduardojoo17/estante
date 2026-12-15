import { describe, expect, it } from "vitest";
import { buildFrame, frameEnds } from "../frame";
import { isUsableLed } from "../ledMap";
import { COLORS } from "../config";
import type { MqttCommand } from "../types";

const segmentsOf = (cmd: MqttCommand) => (cmd.action === "show" ? cmd.segments : []);

describe("buildFrame", () => {
  it("estante vazia sem destino → clear", () => {
    expect(buildFrame({ placements: [] })).toEqual({ action: "clear" });
  });

  it("envia o quadro completo: ocupados em azul + destino em verde", () => {
    const cmd = buildFrame({
      placements: [{ shelfId: 2, startPos: 0, endPos: 3 }],
      target: { shelfId: 2, startPos: 5, endPos: 8, ledFrom: 32, ledTo: 35 },
    });
    expect(cmd).toEqual({
      action: "show",
      segments: [
        { from: 32, to: 35, color: COLORS.target },
        { from: 37, to: 40, color: COLORS.occupied },
      ],
    });
  });

  it("erro pinta posições livres de vermelho sem apagar os ocupados", () => {
    const cmd = buildFrame({ placements: [{ shelfId: 1, startPos: 0, endPos: 13 }], error: true });
    const segs = segmentsOf(cmd);
    expect(segs).toContainEqual({ from: 7, to: 20, color: COLORS.occupied });
    expect(segs).toContainEqual({ from: 27, to: 40, color: COLORS.error });
    expect(segs).toContainEqual({ from: 46, to: 59, color: COLORS.error });
  });

  it("erro com estante cheia acende tudo em vermelho", () => {
    const full = [1, 2, 3].map((shelfId) => ({ shelfId, startPos: 0, endPos: 13 }));
    const segs = segmentsOf(buildFrame({ placements: full, error: true }));
    expect(segs.every((s) => s.color === COLORS.error)).toBe(true);
    expect(segs).toHaveLength(3);
  });

  it("nunca envia LED fora das faixas úteis", () => {
    const cmd = buildFrame({
      placements: [1, 2, 3].map((shelfId) => ({ shelfId, startPos: 0, endPos: 13 })),
    });
    for (const s of segmentsOf(cmd)) {
      expect(s.from).toBeLessThanOrEqual(s.to);
      for (let l = s.from; l <= s.to; l++) expect(isUsableLed(l)).toBe(true);
    }
  });
});

describe("frameEnds (calibração)", () => {
  it("posição 0 verde e última vermelha, respeitando reversed", () => {
    expect(segmentsOf(frameEnds(2))).toEqual([
      { from: 27, to: 27, color: COLORS.error },
      { from: 40, to: 40, color: COLORS.target },
    ]);
  });
});
