"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import ShelfView from "@/components/ShelfView";
import MqttStatus from "@/components/MqttStatus";
import { useShelf } from "@/hooks/useShelf";
import { useMqtt } from "@/hooks/useMqtt";
import { abcOf, findProduct } from "@/data/catalog";
import { buildFrame } from "@/lib/frame";
import { GAP_LEDS, LEDS_PER_SHELF } from "@/lib/config";
import type { AbcClass, AllocationResult, MqttCommand } from "@/lib/types";

// O Scanner usa APIs do navegador (câmera); carrega só no cliente e só quando for aberto.
const Scanner = dynamic(() => import("@/components/Scanner"), { ssr: false });

const ABC_STYLE: Record<AbcClass, string> = {
  A: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  B: "bg-amber-100 text-amber-800 ring-amber-300",
  C: "bg-slate-200 text-slate-700 ring-slate-300",
};

function failureMessage(r: Extract<AllocationResult, { ok: false }>): { title: string; detail: string } {
  switch (r.reason) {
    case "NAO_CABE_FISICAMENTE":
      return {
        title: "Produto não cabe fisicamente",
        detail: "Nenhuma orientação respeita altura ≤ 5 cm e profundidade ≤ 4 cm. Armazene fora da estante.",
      };
    case "MAIOR_QUE_PRATELEIRA":
      return {
        title: "Produto maior que a prateleira",
        detail: `Precisa de ${r.ledsNeeded} LEDs, mas cada prateleira tem ${LEDS_PER_SHELF}.`,
      };
    case "SEM_ESPACO":
      return {
        title: "Sem espaço disponível",
        detail: `Nenhuma prateleira tem ${r.ledsNeeded} LED(s) livres contíguos (+ ${GAP_LEDS} de folga entre produtos).`,
      };
  }
}

export default function HomePage() {
  const shelf = useShelf();
  const mqtt = useMqtt();
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [notFound, setNotFound] = useState<string | null>(null);

  const pending = shelf.pending;
  const isError = !!pending && !pending.result.ok;

  // Quadro completo desejado para a fita. Recalculado a cada mudança de estado.
  const frame: MqttCommand = useMemo(
    () => buildFrame({ placements: shelf.placements, target: shelf.target, error: isError }),
    [shelf.placements, shelf.target, isError],
  );
  const frameKey = JSON.stringify(frame);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  const { publish, connection, espStatus } = mqtt;
  const canSend = connection === "online";

  // Publica sempre que o quadro muda ou quando a conexão volta (ressincroniza a fita).
  useEffect(() => {
    if (!shelf.hydrated || !canSend) return;
    publish(frameRef.current);
  }, [frameKey, canSend, shelf.hydrated, publish]);

  // Se o ESP32 reiniciar (publica "online"), ele perdeu o estado: reenvia o quadro atual.
  useEffect(() => {
    if (espStatus?.message === "online" && shelf.hydrated) publish(frameRef.current);
  }, [espStatus, shelf.hydrated, publish]);

  function handleCode(raw: string) {
    setScanning(false);
    const code = raw.trim();
    if (!code) return;
    const product = findProduct(code);
    if (!product) {
      shelf.cancel();
      setNotFound(code);
      return;
    }
    setNotFound(null);
    shelf.propose(product);
  }

  function onManualSubmit(e: FormEvent) {
    e.preventDefault();
    handleCode(manualCode);
    setManualCode("");
  }

  function onConfirm() {
    shelf.confirm();
  }

  function onReset() {
    if (window.confirm("Esvaziar a estante? Todos os produtos guardados serão removidos.")) {
      shelf.reset();
      setNotFound(null);
    }
  }

  function onRemove(id: string) {
    const p = shelf.placements.find((x) => x.id === id);
    if (p && window.confirm(`Retirar "${p.productName}" da prateleira ${p.shelfId}?`)) {
      shelf.removePlacement(id);
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pb-10 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Estante Inteligente</h1>
          <p className="text-xs text-slate-500">{shelf.placements.length} unidade(s) guardada(s)</p>
        </div>
        <MqttStatus
          connection={mqtt.connection}
          espStatus={mqtt.espStatus}
          topicPrefix={mqtt.topicPrefix}
          lastError={mqtt.lastError}
          brokerUrl={mqtt.brokerUrl}
        />
      </div>

      {!mqtt.topicPrefix && (
        <Banner tone="red">
          Defina <code>NEXT_PUBLIC_SGE_TOPIC_PREFIX</code> no <code>.env.local</code> (ou na Vercel) e reinicie o app.
        </Banner>
      )}
      {mqtt.topicPrefix && !canSend && (
        <Banner tone="amber">
          Sem conexão MQTT: os LEDs não serão atualizados. O app continua funcionando e reenvia o quadro ao reconectar.
        </Banner>
      )}
      {canSend && mqtt.espStatus?.message === "json_invalido" && (
        <Banner tone="red">O ESP32 respondeu “json_invalido” ao último comando.</Banner>
      )}

      {/* Entrada: escanear ou digitar */}
      {!pending && (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <button
            onClick={() => {
              setNotFound(null);
              setScanning(true);
            }}
            className="w-full rounded-xl bg-slate-900 py-5 text-xl font-bold text-white active:bg-slate-700"
          >
            📷 Escanear
          </button>
          <form onSubmit={onManualSubmit} className="flex gap-2">
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              placeholder="ou digite o código (EAN-13)"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-3 text-lg"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="rounded-xl bg-slate-200 px-4 text-lg font-semibold disabled:opacity-40"
            >
              Buscar
            </button>
          </form>
          {notFound && (
            <Banner tone="red">
              Código <strong>{notFound}</strong> não encontrado no catálogo.
            </Banner>
          )}
        </section>
      )}

      {/* Produto lido + resultado da alocação */}
      {pending && (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold leading-tight">{pending.product.name}</h2>
              <p className="font-mono text-sm text-slate-500">{pending.product.code}</p>
            </div>
            <span
              className={`rounded-lg px-3 py-1 text-lg font-black ring-1 ${ABC_STYLE[abcOf(pending.product.code)]}`}
              title="Classe ABC"
            >
              {abcOf(pending.product.code)}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Info
              label="Dimensões (C × L × A)"
              value={`${pending.product.dimensions.lengthCm} × ${pending.product.dimensions.widthCm} × ${pending.product.dimensions.heightCm} cm`}
            />
            <Info label="Giro mensal" value={`${pending.product.monthlyTurnover} un/mês`} />
            {pending.result.orientation && (
              <Info
                label="Orientação na prateleira"
                value={`${pending.result.orientation.alongCm} cm ao longo · ${pending.result.orientation.heightCm} cm alt.`}
              />
            )}
            {pending.result.ledsNeeded !== null && <Info label="LEDs necessários" value={`${pending.result.ledsNeeded}`} />}
          </dl>

          {pending.result.ok ? (
            <>
              <div className="rounded-xl bg-green-50 p-3 text-green-900 ring-1 ring-green-200">
                <p className="text-sm">Coloque o produto em:</p>
                <p className="text-2xl font-black">Prateleira {pending.result.slot.shelfId}</p>
                <p className="text-sm">
                  Posições {pending.result.slot.startPos}–{pending.result.slot.endPos} (a partir da saída) · LEDs{" "}
                  {pending.result.slot.ledFrom}–{pending.result.slot.ledTo}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={shelf.cancel}
                  className="rounded-xl bg-slate-200 py-4 text-lg font-semibold active:bg-slate-300"
                >
                  Cancelar
                </button>
                <button
                  onClick={onConfirm}
                  className="col-span-2 rounded-xl bg-green-600 py-4 text-lg font-bold text-white active:bg-green-700"
                >
                  ✔ Confirmar colocação
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-red-50 p-3 text-red-900 ring-1 ring-red-200">
                <p className="text-xl font-black">{failureMessage(pending.result).title}</p>
                <p className="text-sm">{failureMessage(pending.result).detail}</p>
              </div>
              <button
                onClick={shelf.cancel}
                className="w-full rounded-xl bg-slate-900 py-4 text-lg font-semibold text-white"
              >
                Entendi
              </button>
            </>
          )}
        </section>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        {shelf.hydrated ? (
          <ShelfView
            placements={shelf.placements}
            target={shelf.target}
            error={isError}
            onRemove={pending ? undefined : onRemove}
          />
        ) : (
          <p className="text-sm text-slate-500">Carregando estante…</p>
        )}
        <p className="mt-2 text-[11px] text-slate-400">Toque em um produto guardado para retirá-lo.</p>
      </section>

      <button
        onClick={onReset}
        disabled={shelf.placements.length === 0 && !pending}
        className="w-full rounded-xl border border-red-300 py-3 font-semibold text-red-700 disabled:opacity-40"
      >
        Resetar estante
      </button>

      {scanning && <Scanner onDetected={handleCode} onClose={() => setScanning(false)} />}
    </main>
  );
}

function Banner({ tone, children }: { tone: "red" | "amber"; children: React.ReactNode }) {
  const cls = tone === "red" ? "bg-red-50 text-red-800 ring-red-200" : "bg-amber-50 text-amber-900 ring-amber-200";
  return <div className={`rounded-xl p-3 text-sm ring-1 ${cls}`}>{children}</div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-2">
      <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
