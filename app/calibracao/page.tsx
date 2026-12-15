"use client";

import { useState } from "react";
import MqttStatus from "@/components/MqttStatus";
import { useMqtt } from "@/hooks/useMqtt";
import { cmdTopic } from "@/lib/mqttClient";
import { COLORS, SHELVES } from "@/lib/config";
import { frameAll, frameEnds, frameWholeShelf } from "@/lib/frame";
import type { MqttCommand } from "@/lib/types";

/**
 * Página de calibração da fita.
 * Use "Pontas" para conferir o sentido: o LED VERDE (posição 0) precisa estar na ESQUERDA (saída).
 * Se aparecer na direita, inverta `reversed` daquela prateleira em lib/config.ts.
 */
export default function CalibracaoPage() {
  const mqtt = useMqtt();
  const [lastAttempt, setLastAttempt] = useState<{ cmd: MqttCommand; sent: boolean } | null>(null);
  const canSend = mqtt.connection === "online";

  function send(cmd: MqttCommand) {
    const sent = mqtt.publish(cmd);
    setLastAttempt({ cmd, sent });
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pb-10 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Calibração da fita</h1>
          {mqtt.topicPrefix && (
            <p className="break-all font-mono text-[11px] text-slate-500">{cmdTopic(mqtt.topicPrefix)}</p>
          )}
        </div>
        <MqttStatus
          connection={mqtt.connection}
          espStatus={mqtt.espStatus}
          topicPrefix={mqtt.topicPrefix}
          lastError={mqtt.lastError}
          brokerUrl={mqtt.brokerUrl}
        />
      </div>

      {!canSend && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Sem conexão MQTT: os botões ficam desabilitados até conectar.
        </div>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">
          <strong>Pontas:</strong> verde = posição 0 (deve ficar na <strong>esquerda / saída</strong>), vermelho =
          última posição. Se estiver invertido, troque <code>reversed</code> da prateleira em{" "}
          <code>lib/config.ts</code> (marcado com “CALIBRAR NO FÍSICO”).
        </p>
        {SHELVES.map((s) => (
          <div key={s.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
            <div>
              <p className="font-semibold">Prateleira {s.id}</p>
              <p className="text-[11px] text-slate-500">
                LEDs {s.ledStart}–{s.ledEnd} · reversed: {String(s.reversed)}
              </p>
            </div>
            <Btn disabled={!canSend} onClick={() => send(frameWholeShelf(s.id, "#0000ff"))}>
              Inteira
            </Btn>
            <Btn disabled={!canSend} onClick={() => send(frameEnds(s.id))}>
              Pontas
            </Btn>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-2">
        <Btn disabled={!canSend} onClick={() => send(frameEnds())} big>
          Pontas (todas)
        </Btn>
        <Btn disabled={!canSend} onClick={() => send(frameAll("#ffffff"))} big>
          Acender tudo
        </Btn>
        <Btn disabled={!canSend} onClick={() => send(frameAll(COLORS.target))} big>
          Tudo verde
        </Btn>
        <Btn disabled={!canSend} onClick={() => send({ action: "clear" })} big tone="dark">
          Apagar tudo
        </Btn>
      </section>

      <section className="rounded-2xl bg-slate-900 p-4 text-slate-100">
        <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
          JSON enviado{lastAttempt && !lastAttempt.sent ? " (NÃO enviado: sem conexão)" : ""}
        </p>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-xs">
          {lastAttempt ? JSON.stringify(lastAttempt.cmd, null, 2) : "— nenhum comando ainda —"}
        </pre>
      </section>
    </main>
  );
}

function Btn({
  children,
  onClick,
  disabled,
  big,
  tone = "light",
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  big?: boolean;
  tone?: "light" | "dark";
}) {
  const base = tone === "dark" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900 ring-1 ring-slate-300";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl font-semibold disabled:opacity-40 ${base} ${big ? "py-4 text-base" : "px-3 py-2 text-sm"}`}
    >
      {children}
    </button>
  );
}
