import { describe, expect, it } from "vitest";
import { computeAbc } from "../abc";
import { ABC_BY_CODE, CATALOG, findProduct, isValidEan13 } from "@/data/catalog";
import { bestOrientation } from "../allocation";

describe("computeAbc", () => {
  it("classifica pela curva de Pareto (80% / 95%)", () => {
    const items = [
      { code: "a", monthlyTurnover: 70 },
      { code: "b", monthlyTurnover: 15 }, // acumulado antes = 70% → A
      { code: "c", monthlyTurnover: 8 }, // antes = 85% → B
      { code: "d", monthlyTurnover: 4 }, // antes = 93% → B
      { code: "e", monthlyTurnover: 3 }, // antes = 97% → C
    ];
    expect(computeAbc(items)).toEqual({ a: "A", b: "A", c: "B", d: "B", e: "C" });
  });

  it("o primeiro item é sempre A, mesmo se sozinho passar de 80%", () => {
    expect(computeAbc([{ code: "x", monthlyTurnover: 99 }, { code: "y", monthlyTurnover: 1 }])).toEqual({
      x: "A",
      y: "C",
    });
  });

  it("giro total zero → tudo C", () => {
    expect(computeAbc([{ code: "x", monthlyTurnover: 0 }])).toEqual({ x: "C" });
  });
});

describe("catálogo fictício", () => {
  it("tem 12 produtos com EAN-13 válidos e únicos", () => {
    expect(CATALOG).toHaveLength(12);
    expect(new Set(CATALOG.map((p) => p.code)).size).toBe(12);
    for (const p of CATALOG) expect(isValidEan13(p.code)).toBe(true);
  });

  it("mistura classes A, B e C", () => {
    const classes = Object.values(ABC_BY_CODE);
    expect(classes).toContain("A");
    expect(classes).toContain("B");
    expect(classes).toContain("C");
  });

  it("tem exatamente 1 produto que não cabe fisicamente", () => {
    const naoCabe = CATALOG.filter((p) => bestOrientation(p.dimensions) === null);
    expect(naoCabe).toHaveLength(1);
  });

  it("findProduct ignora espaços e caracteres não numéricos", () => {
    expect(findProduct(" 7891020300019 ")?.name).toMatch(/Pilha/);
    expect(findProduct("0000000000000")).toBeUndefined();
  });

  it("isValidEan13 rejeita dígito verificador errado", () => {
    expect(isValidEan13("7891020300010")).toBe(false);
    expect(isValidEan13("123")).toBe(false);
  });
});
