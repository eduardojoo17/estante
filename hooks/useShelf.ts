"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { allocate } from "@/lib/allocation";
import { abcOf } from "@/data/catalog";
import type { AllocationResult, Placement, Product, SlotAddress } from "@/lib/types";

const STORAGE_KEY = "sge-estante1-v1";

export interface PendingAllocation {
  product: Product;
  result: AllocationResult;
}

export interface UseShelf {
  placements: Placement[];
  /** false até ler o localStorage (evita "piscar" a estante vazia e sobrescrever o salvo). */
  hydrated: boolean;
  pending: PendingAllocation | null;
  /** Destino sugerido, se a alocação pendente deu certo. */
  target: SlotAddress | null;
  /** Calcula o endereço de 1 unidade e deixa como pendente (não ocupa ainda). */
  propose: (product: Product) => AllocationResult;
  /** Ocupa o destino pendente. */
  confirm: () => void;
  /** Descarta a alocação pendente sem ocupar. */
  cancel: () => void;
  /** Esvazia a estante. */
  reset: () => void;
  removePlacement: (id: string) => void;
}

function loadPlacements(): Placement[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Placement[]) : [];
  } catch {
    return [];
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useShelf(): UseShelf {
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState<PendingAllocation | null>(null);

  useEffect(() => {
    setPlacements(loadPlacements());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(placements));
  }, [placements, hydrated]);

  const propose = useCallback(
    (product: Product) => {
      const result = allocate(product.dimensions, abcOf(product.code), placements);
      setPending({ product, result });
      return result;
    },
    [placements],
  );

  const confirm = useCallback(() => {
    if (!pending || !pending.result.ok) return;
    const { slot } = pending.result;
    const { product } = pending;
    setPlacements((prev) => [
      ...prev,
      {
        id: newId(),
        productCode: product.code,
        productName: product.name,
        shelfId: slot.shelfId,
        startPos: slot.startPos,
        endPos: slot.endPos,
        placedAt: new Date().toISOString(),
      },
    ]);
    setPending(null);
  }, [pending]);

  const cancel = useCallback(() => setPending(null), []);

  const reset = useCallback(() => {
    setPlacements([]);
    setPending(null);
  }, []);

  const removePlacement = useCallback((id: string) => {
    setPlacements((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const target = useMemo(
    () => (pending?.result.ok ? pending.result.slot : null),
    [pending],
  );

  return { placements, hydrated, pending, target, propose, confirm, cancel, reset, removePlacement };
}
