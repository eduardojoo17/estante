import { describe, expect, it } from "vitest";
import {
  allocate,
  bestOrientation,
  findSlotInShelf,
  freeRuns,
  usableWindow,
} from "../allocation";
import { getShelf } from "../ledMap";
import type { Placement } from "../types";

type P = Pick<Placement, "shelfId" | "startPos" | "endPos">;
const place = (shelfId: number, startPos: number, endPos: number): P => ({ shelfId, startPos, endPos });

// Dimensões usadas nos testes (comprimento × largura × altura)
const PILHA = { lengthCm: 6, widthCm: 3, heightCm: 1.5 }; // ao longo 6 → 4 LEDs
const FUSIVEL = { lengthCm: 4, widthCm: 3, heightCm: 2 }; // ao longo 2 → 2 LEDs
const ESMALTE = { lengthCm: 3, widthCm: 3, heightCm: 7 }; // deitado: ao longo 7 → 5 LEDs
const TRENA = { lengthCm: 5, widthCm: 5, heightCm: 2.5 }; // ao longo 5 → 4 LEDs
const EXTENSAO = { lengthCm: 12, widthCm: 9, heightCm: 7 }; // não cabe

describe("bestOrientation", () => {
  it("escolhe a orientação válida de menor comprimento ao longo da prateleira", () => {
    // 5×3×2,5: ao longo 2,5 / profundidade 3 / altura 5 é válida e é a menor
    expect(bestOrientation({ lengthCm: 5, widthCm: 3, heightCm: 2.5 })).toEqual({
      alongCm: 2.5,
      depthCm: 3,
      heightCm: 5,
    });
  });

  it("gira o produto quando a posição 'natural' não cabe", () => {
    // Esmalte em pé (7 cm) não cabe na altura de 5 cm: precisa deitar
    expect(bestOrientation(ESMALTE)).toEqual({ alongCm: 7, depthCm: 3, heightCm: 3 });
    // 8×2,5×2,5: o menor comprimento possível (2,5) deixaria 8 cm de altura → inválido
    expect(bestOrientation({ lengthCm: 8, widthCm: 2.5, heightCm: 2.5 })?.alongCm).toBe(8);
  });

  it("respeita os limites exatos (altura 5 e profundidade 4 são válidas)", () => {
    expect(bestOrientation({ lengthCm: 10, widthCm: 4, heightCm: 5 })).toEqual({
      alongCm: 10,
      depthCm: 4,
      heightCm: 5,
    });
  });

  it("retorna null quando nenhuma orientação cabe", () => {
    expect(bestOrientation(EXTENSAO)).toBeNull();
    expect(bestOrientation({ lengthCm: 6, widthCm: 6, heightCm: 6 })).toBeNull();
  });
});

describe("freeRuns / usableWindow", () => {
  it("acha trechos livres contíguos", () => {
    const occ = [true, true, false, false, true, false];
    expect(freeRuns(occ)).toEqual([
      { start: 2, end: 3 },
      { start: 5, end: 5 },
    ]);
  });

  it("aplica folga só nos lados que encostam em produto", () => {
    expect(usableWindow({ start: 0, end: 13 }, 14, 1)).toEqual({ start: 0, end: 13 });
    expect(usableWindow({ start: 4, end: 13 }, 14, 1)).toEqual({ start: 5, end: 13 });
    expect(usableWindow({ start: 0, end: 9 }, 14, 1)).toEqual({ start: 0, end: 8 });
    expect(usableWindow({ start: 4, end: 9 }, 14, 1)).toEqual({ start: 5, end: 8 });
    expect(usableWindow({ start: 4, end: 5 }, 14, 1)).toBeNull();
  });
});

describe("allocate - estante vazia", () => {
  it("classe A vai para a prateleira 2, na esquerda (saída), convertendo reversed", () => {
    const r = allocate(PILHA, "A", []);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ledsNeeded).toBe(4);
    // prateleira 2 é reversed: posições 0..3 = LEDs 40..37
    expect(r.slot).toEqual({ shelfId: 2, startPos: 0, endPos: 3, ledFrom: 37, ledTo: 40 });
  });

  it("classe B vai para a prateleira 1, na esquerda", () => {
    const r = allocate(ESMALTE, "B", []);
    expect(r.ok && r.slot).toEqual({ shelfId: 1, startPos: 0, endPos: 4, ledFrom: 7, ledTo: 11 });
  });

  it("classe C vai para a prateleira 3, na direita (longe da saída)", () => {
    const r = allocate(TRENA, "C", []);
    expect(r.ok && r.slot).toEqual({ shelfId: 3, startPos: 10, endPos: 13, ledFrom: 56, ledTo: 59 });
  });
});

describe("allocate - estante parcialmente ocupada", () => {
  it("deixa 1 LED de folga após o produto vizinho", () => {
    const r = allocate(PILHA, "A", [place(2, 0, 3)]);
    // posição 4 é folga → 5..8 → LEDs 35..32
    expect(r.ok && r.slot).toEqual({ shelfId: 2, startPos: 5, endPos: 8, ledFrom: 32, ledTo: 35 });
  });

  it("não exige folga na extremidade da prateleira", () => {
    // livre 9..13 → janela 10..13 (folga só à esquerda) → 4 LEDs cabem exatamente
    const r = allocate(PILHA, "A", [place(2, 0, 8)]);
    expect(r.ok && r.slot).toMatchObject({ shelfId: 2, startPos: 10, endPos: 13, ledFrom: 27, ledTo: 30 });
  });

  it("classe C encosta à direita do trecho livre, com folga do vizinho", () => {
    const r = allocate(TRENA, "C", [place(3, 10, 13)]);
    // livre 0..9 → janela 0..8 → encosta à direita: 5..8 → LEDs 51..54
    expect(r.ok && r.slot).toEqual({ shelfId: 3, startPos: 5, endPos: 8, ledFrom: 51, ledTo: 54 });
  });

  it("usa best-fit entre trechos da mesma prateleira", () => {
    // trechos livres: 2..5 (janela 3..4, 2 LEDs) e 8..13 (janela 9..13, 5 LEDs)
    const r = allocate(FUSIVEL, "A", [place(2, 0, 1), place(2, 6, 7)]);
    expect(r.ok && r.slot).toEqual({ shelfId: 2, startPos: 3, endPos: 4, ledFrom: 36, ledTo: 37 });
  });

  it("findSlotInShelf desempata pelo lado preferido", () => {
    const shelf = getShelf(1);
    // dois trechos de mesmo tamanho: 0..2 e 11..13 (produto ocupa 4..9 — janelas 0..2 e 11..13)
    const occ = [place(1, 4, 9)];
    expect(findSlotInShelf(shelf, occ, 2, "left", 1)).toEqual({ startPos: 0, endPos: 1 });
    expect(findSlotInShelf(shelf, occ, 2, "right", 1)).toEqual({ startPos: 12, endPos: 13 });
  });

  it("passa para a próxima prateleira da prioridade quando a primeira está cheia", () => {
    const r = allocate(PILHA, "A", [place(2, 0, 13)]);
    expect(r.ok && r.slot).toEqual({ shelfId: 1, startPos: 0, endPos: 3, ledFrom: 7, ledTo: 10 });
  });

  it("leituras repetidas do mesmo produto ocupam espaços diferentes, sem sobreposição", () => {
    const placements: P[] = [];
    for (let i = 0; i < 3; i++) {
      const r = allocate(PILHA, "A", placements);
      expect(r.ok).toBe(true);
      if (r.ok) placements.push(place(r.slot.shelfId, r.slot.startPos, r.slot.endPos));
    }
    expect(placements).toEqual([place(2, 0, 3), place(2, 5, 8), place(2, 10, 13)]);
  });
});

describe("allocate - falhas", () => {
  it("estante cheia → SEM_ESPACO", () => {
    const full = [place(1, 0, 13), place(2, 0, 13), place(3, 0, 13)];
    const r = allocate(FUSIVEL, "A", full);
    expect(r).toMatchObject({ ok: false, reason: "SEM_ESPACO", ledsNeeded: 2 });
  });

  it("sobras menores que o produto + folga → SEM_ESPACO", () => {
    // em cada prateleira sobra 12..13, mas com folga só a posição 13 é utilizável
    const r = allocate(PILHA, "C", [place(1, 0, 11), place(2, 0, 11), place(3, 0, 11)]);
    expect(r).toMatchObject({ ok: false, reason: "SEM_ESPACO" });
  });

  it("produto grande demais (nenhuma orientação cabe) → NAO_CABE_FISICAMENTE", () => {
    const r = allocate(EXTENSAO, "A", []);
    expect(r).toEqual({ ok: false, reason: "NAO_CABE_FISICAMENTE", orientation: null, ledsNeeded: null });
  });

  it("produto mais comprido que a prateleira → MAIOR_QUE_PRATELEIRA", () => {
    const r = allocate({ lengthCm: 30, widthCm: 3, heightCm: 2 }, "A", []);
    expect(r).toMatchObject({ ok: false, reason: "MAIOR_QUE_PRATELEIRA", ledsNeeded: 19 });
  });
});
