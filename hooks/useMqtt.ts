"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createSgeMqttClient,
  getBrokerUrl,
  getTopicPrefix,
  type SgeMqttHandle,
} from "@/lib/mqttClient";
import type { MqttCommand, MqttConnectionState } from "@/lib/types";

export interface EspStatus {
  message: string;
  at: Date;
}

export interface UseMqtt {
  /** Estado da conexão do navegador com o broker. */
  connection: MqttConnectionState;
  /** Última mensagem recebida do ESP32 no tópico de status (null = nunca recebeu). */
  espStatus: EspStatus | null;
  /** Prefixo de tópicos em uso ("" = não configurado). */
  topicPrefix: string;
  /** Último comando efetivamente publicado (para depuração). */
  lastSent: MqttCommand | null;
  /** URL do broker em uso (sem o prefixo de tópicos). */
  brokerUrl: string;
  /** Último erro de conexão (null quando conectado ou sem erro). */
  lastError: MqttError | null;
  /** Publica um comando. Retorna false quando não há conexão (nada é enviado). */
  publish: (cmd: MqttCommand) => boolean;
}

export interface MqttError {
  message: string;
  at: Date;
}

/**
 * Mantém UMA conexão MQTT enquanto o componente estiver montado.
 * O cliente reconecta sozinho; no unmount a conexão é encerrada.
 */
export function useMqtt(): UseMqtt {
  const topicPrefix = getTopicPrefix();
  const brokerUrl = getBrokerUrl();
  const [connection, setConnection] = useState<MqttConnectionState>("conectando");
  const [espStatus, setEspStatus] = useState<EspStatus | null>(null);
  const [lastSent, setLastSent] = useState<MqttCommand | null>(null);
  const [lastError, setLastError] = useState<MqttError | null>(null);
  const handleRef = useRef<SgeMqttHandle | null>(null);

  useEffect(() => {
    if (!topicPrefix) {
      setConnection("offline");
      return;
    }
    const handle = createSgeMqttClient({
      url: brokerUrl,
      topicPrefix,
      onConnectionChange: (state) => {
        setConnection(state);
        // Conectou: o erro anterior deixa de ser relevante.
        if (state === "online") setLastError(null);
      },
      onEspStatus: (message) => setEspStatus({ message, at: new Date() }),
      onError: (err) => {
        console.warn("[MQTT]", err.message);
        setLastError({ message: err.message || "Erro desconhecido na conexão MQTT", at: new Date() });
      },
    });
    handleRef.current = handle;
    return () => {
      handle.close();
      handleRef.current = null;
    };
  }, [topicPrefix, brokerUrl]);

  const publish = useCallback((cmd: MqttCommand) => {
    const ok = handleRef.current?.publish(cmd) ?? false;
    if (ok) setLastSent(cmd);
    return ok;
  }, []);

  return { connection, espStatus, topicPrefix, lastSent, brokerUrl, lastError, publish };
}
