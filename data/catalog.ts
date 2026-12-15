import { computeAbc } from "@/lib/abc";
import type { AbcClass, Product } from "@/lib/types";

/**
 * Catálogo fictício (EAN-13 válidos, prefixo 789 = Brasil).
 * Dimensões em cm no formato comprimento × largura × altura, como na embalagem.
 * O último item (extensão elétrica) NÃO cabe em nenhuma orientação: serve para demonstrar o erro.
 */
export const CATALOG: readonly Product[] = [
  {
    code: "7891020300019",
    name: "Pilha Alcalina AA (cartela 2 un)",
    dimensions: { lengthCm: 6, widthCm: 3, heightCm: 1.5 },
    monthlyTurnover: 1200,
  },
  {
    code: "7891020300026",
    name: "Fita Isolante 19 mm x 5 m",
    dimensions: { lengthCm: 5, widthCm: 5, heightCm: 2 },
    monthlyTurnover: 900,
  },
  {
    code: "7891020300033",
    name: "Cola Bastão 10 g",
    dimensions: { lengthCm: 8, widthCm: 2.5, heightCm: 2.5 },
    monthlyTurnover: 700,
  },
  {
    code: "7891020300040",
    name: "Fusível Cartucho 10 A (caixa 10 un)",
    dimensions: { lengthCm: 4, widthCm: 3, heightCm: 2 },
    monthlyTurnover: 500,
  },
  {
    code: "7891020300057",
    name: "Esmalte Vermelho 8 ml",
    dimensions: { lengthCm: 3, widthCm: 3, heightCm: 7 },
    monthlyTurnover: 300,
  },
  {
    code: "7891020300064",
    name: "Abraçadeira de Nylon 100 un",
    dimensions: { lengthCm: 12, widthCm: 4, heightCm: 2 },
    monthlyTurnover: 150,
  },
  {
    code: "7891020300071",
    name: "Parafuso Philips 3x20 (50 un)",
    dimensions: { lengthCm: 6, widthCm: 4, heightCm: 3 },
    monthlyTurnover: 120,
  },
  {
    code: "7891020300088",
    name: "Lâmpada LED Mini E14 4 W",
    dimensions: { lengthCm: 4, widthCm: 4, heightCm: 8 },
    monthlyTurnover: 80,
  },
  {
    code: "7891020300095",
    name: "Plugue Macho 2P 10 A",
    dimensions: { lengthCm: 5, widthCm: 3, heightCm: 2.5 },
    monthlyTurnover: 50,
  },
  {
    code: "7891020300101",
    name: "Fita Dupla Face 12 mm",
    dimensions: { lengthCm: 4.5, widthCm: 4.5, heightCm: 1.5 },
    monthlyTurnover: 30,
  },
  {
    code: "7891020300118",
    name: "Trena de Bolso 2 m",
    dimensions: { lengthCm: 5, widthCm: 5, heightCm: 2.5 },
    monthlyTurnover: 20,
  },
  {
    code: "7891020300125",
    name: "Extensão Elétrica 3 Tomadas",
    dimensions: { lengthCm: 12, widthCm: 9, heightCm: 7 },
    monthlyTurnover: 10,
  },
];

/** Classe ABC de cada produto, calculada pela curva de Pareto sobre o catálogo. */
export const ABC_BY_CODE: Readonly<Record<string, AbcClass>> = computeAbc(CATALOG);

export function findProduct(code: string): Product | undefined {
  const clean = code.replace(/\D/g, "");
  return CATALOG.find((p) => p.code === clean);
}

export function abcOf(code: string): AbcClass {
  return ABC_BY_CODE[code] ?? "C";
}

/** Valida o dígito verificador de um EAN-13. */
export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  const digits = code.split("").map(Number);
  const sum = digits.slice(0, 12).reduce((s, d, i) => s + d * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === digits[12];
}
