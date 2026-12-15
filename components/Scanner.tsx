"use client";

import { useEffect, useRef, useState } from "react";

interface ScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"];

/** Mensagem amigável para as falhas de getUserMedia. */
function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Permissão da câmera negada. Libere o acesso à câmera nas configurações do navegador ou digite o código manualmente.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "Nenhuma câmera encontrada neste dispositivo. Digite o código manualmente.";
    case "NotReadableError":
      return "A câmera está em uso por outro aplicativo.";
    default:
      return "Não foi possível abrir a câmera. Digite o código manualmente.";
  }
}

/**
 * Leitor de código de barras.
 * - Só é montado quando o operador toca em "Escanear", então a permissão é pedida nesse momento.
 * - Usa BarcodeDetector nativo (Chrome/Android) e cai para @zxing/browser no Safari/iPhone.
 * - Ao desmontar, para todas as trilhas da câmera (o indicador de câmera do celular apaga).
 */
export default function Scanner({ onDetected, onClose }: ScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<"nativo" | "zxing" | null>(null);

  // Guarda o callback mais recente sem reiniciar a câmera a cada render.
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let zxingStop: (() => void) | null = null;
    let done = false;

    const finish = (code: string) => {
      if (done || cancelled) return;
      done = true;
      navigator.vibrate?.(80);
      onDetectedRef.current(code);
    };

    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError("A câmera só funciona em HTTPS (ou localhost). Digite o código manualmente.");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (err) {
        if (!cancelled) setError(cameraErrorMessage(err));
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      video.setAttribute("playsinline", "true"); // necessário no iOS para não abrir em tela cheia
      await video.play().catch(() => undefined);

      // 1) Tenta o detector nativo
      let detector: BarcodeDetector | null = null;
      if (window.BarcodeDetector) {
        try {
          const supported = await window.BarcodeDetector.getSupportedFormats();
          const formats = FORMATS.filter((f) => supported.includes(f));
          if (formats.length > 0) detector = new window.BarcodeDetector({ formats });
        } catch {
          detector = null;
        }
      }

      if (detector) {
        setEngine("nativo");
        const d = detector;
        let busy = false;
        const loop = async () => {
          if (cancelled || done) return;
          if (!busy && video.readyState >= 2) {
            busy = true;
            try {
              const codes = await d.detect(video);
              const first = codes[0];
              if (first?.rawValue) finish(first.rawValue);
            } catch {
              /* quadro inválido: ignora e tenta o próximo */
            }
            busy = false;
          }
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return;
      }

      // 2) Fallback: ZXing (carregado sob demanda para não pesar o bundle inicial)
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled) return;
        setEngine("zxing");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromStream(stream, video, (result) => {
          if (result) finish(result.getText());
        });
        zxingStop = () => controls.stop();
        if (cancelled) zxingStop();
      } catch {
        if (!cancelled) setError("Não foi possível iniciar o leitor de código de barras.");
      }
    }

    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      zxingStop?.();
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
        {!error && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-40 w-4/5 max-w-md rounded-xl border-4 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <p className="rounded-xl bg-red-600 p-4 text-center text-lg font-medium text-white">{error}</p>
          </div>
        )}
      </div>
      <div className="space-y-2 bg-slate-900 p-4 text-center">
        <p className="text-sm text-slate-300">
          {error
            ? "Use o campo de digitação na tela principal."
            : `Aponte a câmera para o código de barras${engine ? ` (leitor ${engine})` : "…"}`}
        </p>
        <button
          onClick={onClose}
          className="w-full rounded-xl bg-white py-4 text-lg font-semibold text-slate-900 active:bg-slate-200"
        >
          Fechar
        </button>
      </div>
    </div>
  );
}
