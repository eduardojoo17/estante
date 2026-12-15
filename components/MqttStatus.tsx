"use client";

import { useEffect, useState } from "react";
import type { EspStatus, MqttError } from "@/hooks/useMqtt";
import type { MqttConnectionState } from "@/lib/types";

interface MqttStatusProps {
  connection: MqttConnectionState;
  espStatus: EspStatus | null;
  topicPrefix: string;
  /** Último erro de conexão (opcional). */
  lastError?: MqttError | null;
  /** URL do broker em uso, mostrada junto do erro. */
  brokerUrl?: string;
}

/** Tempo sem conectar (e sem erro reportado) até sugerir que a rede bloqueia a porta. */
const NO_RESPONSE_MS = 15_000;

/**
 * Indicador do MQTT: conectando / online (broker) / ESP32 online / offline.
 * "ESP32 online" = broker conectado e o ESP32 já publicou algo no tópico de status.
 */
export default function MqttStatus({ connection, espStatus, topicPrefix, lastError, brokerUrl }: MqttStatusProps) {
  const isOnline = connection === "online";
  const [noResponse, setNoResponse] = useState(false);

  // Durante as tentativas o estado alterna entre "conectando" e "offline" a cada reconexão,
  // então o cronômetro conta o tempo desde a última vez que esteve online (ou desde a montagem).
  useEffect(() => {
    setNoResponse(false);
    if (isOnline || !topicPrefix) return;
    const t = window.setTimeout(() => setNoResponse(true), NO_RESPONSE_MS);
    return () => window.clearTimeout(t);
  }, [isOnline, topicPrefix]);

  let label: string;
  let dot: string;

  if (!topicPrefix) {
    label = "Prefixo MQTT não configurado";
    dot = "bg-red-500";
  } else if (connection === "conectando") {
    label = "Conectando…";
    dot = "bg-amber-400 animate-pulse";
  } else if (connection === "offline") {
    label = "Offline";
    dot = "bg-red-500";
  } else if (espStatus) {
    label = "ESP32 online";
    dot = "bg-green-500";
  } else {
    label = "Online (aguardando ESP32)";
    dot = "bg-sky-500";
  }

  const invalidJson = isOnline && espStatus?.message === "json_invalido";
  const showError = !!topicPrefix && !isOnline && !!lastError;
  // Não exige estar exatamente em "conectando": entre tentativas ele passa ~3 s em "offline",
  // e o aviso ficaria piscando.
  const showNoResponse = !!topicPrefix && !isOnline && !lastError && noResponse;

  return (
    <div className="flex max-w-[16rem] flex-col items-end text-right">
      <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {label}
      </span>
      {espStatus && isOnline && (
        <span className={`mt-1 text-[10px] ${invalidJson ? "text-red-600" : "text-slate-400"}`}>
          ESP32: “{espStatus.message}” às {espStatus.at.toLocaleTimeString("pt-BR")}
        </span>
      )}
      {showError && lastError && (
        <span className="mt-1 break-all text-[10px] text-red-600">
          Erro: {lastError.message} ({lastError.at.toLocaleTimeString("pt-BR")})
          {brokerUrl && <> · broker: {brokerUrl}</>}
        </span>
      )}
      {showNoResponse && (
        <span className="mt-1 text-[10px] text-red-600">
          Sem resposta do broker. A rede pode estar bloqueando a porta; veja o README para trocar de broker.
          {brokerUrl && <span className="block break-all">broker: {brokerUrl}</span>}
        </span>
      )}
    </div>
  );
}
