import { describe, expect, it } from "vitest";
import { CM_PER_LED, SHELVES } from "../config";
import {
  getShelf,
  isUsableLed,
  ledColorsToSegments,
  ledToPosition,
  ledsNeeded,
  positionRangeToLeds,
  positionToLed,
  shelfSize,
  usableLeds,
} from "../ledMap";
import type { ShelfConfig } from "../types";

describe("ledsNeeded", () => {
  it("arredonda para cima", () => {
    expect(ledsNeeded(1)).toBe(1);
    expect(ledsNeeded(1.6)).toBe(1);
    expect(ledsNeeded(1.7)).toBe(2);
    expect(ledsNeeded(5)).toBe(4); // 5 / 1,643 = 3,04
    expect(ledsNeeded(12)).toBe(8); // 12 / 1,643 = 7,30
  });

  it("múltiplos exatos de CM_PER_LED não ganham LED extra por erro de ponto flutuante", () => {
    expect(ledsNeeded(CM_PER_LED)).toBe(1);
    expect(ledsNeeded(CM_PER_LED * 2)).toBe(2);
    expect(ledsNeeded(CM_PER_LED * 3)).toBe(3);
    expect(ledsNeeded(23)).toBe(14);
  });

  it("aceita CM_PER_LED customizado", () => {
    expect(ledsNeeded(5, 2)).toBe(3);
  });

  it("rejeita comprimentos inválidos", () => {
    expect(() => ledsNeeded(0)).toThrow(RangeError);
    expect(() => ledsNeeded(-1)).toThrow(RangeError);
    expect(() => ledsNeeded(Number.NaN)).toThrow(RangeError);
  });
});

describe("positionToLed", () => {
  const s1 = getShelf(1);
  const s2 = getShelf(2);
  const s3 = getShelf(3);

  it("cada prateleira tem 14 posições", () => {
    for (const s of SHELVES) expect(shelfSize(s)).toBe(14);
  });

  it("prateleira normal: posição 0 = ledStart", () => {
    expect(positionToLed(s1, 0)).toBe(7);
    expect(positionToLed(s1, 1)).toBe(8);
    expect(positionToLed(s1, 13)).toBe(20);
    expect(positionToLed(s3, 0)).toBe(46);
    expect(positionToLed(s3, 13)).toBe(59);
  });

  it("prateleira reversed: posição 0 = ledEnd", () => {
    expect(s2.reversed).toBe(true);
    expect(positionToLed(s2, 0)).toBe(40);
    expect(positionToLed(s2, 1)).toBe(39);
    expect(positionToLed(s2, 13)).toBe(27);
  });

  it("respeita reversed de uma configuração arbitrária", () => {
    const custom: ShelfConfig = { id: 9, ledStart: 7, ledEnd: 20, reversed: true };
    expect(positionToLed(custom, 0)).toBe(20);
    expect(positionToLed(custom, 13)).toBe(7);
  });

  it("nunca retorna LED fora da faixa útil", () => {
    for (const s of SHELVES) {
      for (let p = 0; p < shelfSize(s); p++) {
        const led = positionToLed(s, p);
        expect(led).toBeGreaterThanOrEqual(s.ledStart);
        expect(led).toBeLessThanOrEqual(s.ledEnd);
        expect(isUsableLed(led)).toBe(true);
      }
    }
  });

  it("é bijetora e inversa de ledToPosition", () => {
    for (const s of SHELVES) {
      const seen = new Set<number>();
      for (let p = 0; p < shelfSize(s); p++) {
        const led = positionToLed(s, p);
        seen.add(led);
        expect(ledToPosition(s, led)).toBe(p);
      }
      expect(seen.size).toBe(14);
    }
    expect(ledToPosition(s1, 21)).toBeNull();
  });

  it("rejeita posições inválidas", () => {
    expect(() => positionToLed(s1, -1)).toThrow(RangeError);
    expect(() => positionToLed(s1, 14)).toThrow(RangeError);
    expect(() => positionToLed(s1, 1.5)).toThrow(RangeError);
  });

  it("positionRangeToLeds sempre devolve from ≤ to", () => {
    expect(positionRangeToLeds(s1, 0, 3)).toEqual({ ledFrom: 7, ledTo: 10 });
    expect(positionRangeToLeds(s2, 0, 3)).toEqual({ ledFrom: 37, ledTo: 40 });
    expect(positionRangeToLeds(s3, 10, 13)).toEqual({ ledFrom: 56, ledTo: 59 });
  });
});

describe("faixas úteis", () => {
  it("ignora 1-6, 21-26, 41-45 e 60", () => {
    for (const led of [1, 6, 21, 26, 41, 45, 60]) expect(isUsableLed(led)).toBe(false);
    for (const led of [7, 20, 27, 40, 46, 59]) expect(isUsableLed(led)).toBe(true);
    expect(usableLeds()).toHaveLength(42);
  });

  it("ledColorsToSegments junta LEDs contíguos e descarta LEDs fora das faixas", () => {
    const colors = new Map<number, string>([
      [5, "#ff0000"], // ignorado
      [7, "#000040"],
      [8, "#000040"],
      [9, "#00ff00"],
      [20, "#000040"],
      [27, "#000040"], // mesma cor, mas não contíguo com 20 → segmento separado
      [60, "#ff0000"], // ignorado
    ]);
    expect(ledColorsToSegments(colors)).toEqual([
      { from: 7, to: 8, color: "#000040" },
      { from: 9, to: 9, color: "#00ff00" },
      { from: 20, to: 20, color: "#000040" },
      { from: 27, to: 27, color: "#000040" },
    ]);
  });
});
