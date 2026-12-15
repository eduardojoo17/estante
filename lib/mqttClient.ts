import mqtt, { type MqttClient } from "mqtt";
import { DEFAULT_MQTT_URL, SHELF_NAME } from "./config";
import type { EspStatusMessage, MqttCommand, MqttConnectionState } from "./types";

/** Prefixo vindo do .env (embutido no bundle em build, por ser NEXT_PUBLIC_). */
export function getTopicPrefix(): string {
  return process.env.NEXT_PUBLIC_SGE_TOPIC_PREFIX?.trim() ?? "";
}

export function getBrokerUrl(): string {
  return process.env.NEXT_PUBLIC_MQTT_URL?.trim() || DEFAULT_MQTT_URL;
}

export function cmdTopic(prefix: string): string {
  return `${prefix}/${SHELF_NAME}/cmd`;
}

export function statusTopic(prefix: string): string {
  return `${prefix}/${SHELF_NAME}/status`;
}

export interface SgeMqttOptions {
  url: string;
  topicPrefix: string;
  onConnectionChange: (state: MqttConnectionState) => void;
  onEspStatus: (msg: EspStatusMessage | string) => void;
  onError?: (err: Error) => void;
}

export interface SgeMqttHandle {
  /** Publica um comando (QoS 0). Retorna false se não estiver conectado. */
  publish: (cmd: MqttCommand) => boolean;
  isConnected: () => boolean;
  /** Encerra a conexão e remove listeners (usar no cleanup do React). */
  close: () => void;
}

/**
 * Cria o cliente MQTT do navegador (WebSocket seguro), com reconexão automática.
 * Assina o tópico de status do ESP32 a cada (re)conexão.
 */
export function createSgeMqttClient(opts: SgeMqttOptions): SgeMqttHandle {
  const clientId = `sge-web-${Math.random().toString(16).slice(2, 10)}`;
  const client: MqttClient = mqtt.connect(opts.url, {
    clientId,
    clean: true,
    keepalive: 30,
    reconnectPeriod: 3000, // reconexão automática a cada 3 s
    connectTimeout: 10_000,
    protocolVersion: 4,
  });

  const sTopic = statusTopic(opts.topicPrefix);
  const cTopic = cmdTopic(opts.topicPrefix);

  opts.onConnectionChange("conectando");

  client.on("connect", () => {
    opts.onConnectionChange("online");
    client.subscribe(sTopic, { qos: 0 }, (err) => {
      if (err) opts.onError?.(err);
    });
  });
  client.on("reconnect", () => opts.onConnectionChange("conectando"));
  client.on("close", () => opts.onConnectionChange("offline"));
  client.on("offline", () => opts.onConnectionChange("offline"));
  client.on("error", (err) => opts.onError?.(err));
  client.on("message", (topic, payload) => {
    if (topic === sTopic) opts.onEspStatus(payload.toString().trim());
  });

  return {
    publish(cmd) {
      if (!client.connected) return false;
      client.publish(cTopic, JSON.stringify(cmd), { qos: 0, retain: false });
      return true;
    },
    isConnected: () => client.connected,
    close() {
      client.removeAllListeners();
      client.end(true);
    },
  };
}
