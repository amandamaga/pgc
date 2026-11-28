import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "./ui/select";
import {
  friendlyErrorMessage,
  getIntroVideoConfig,
  listIntroVideos,
  uploadIntroVideo,
  UploadCancelledError,
  type IntroVideo,
  type IntroVideoConfig,
} from "../lib/researcher-api";
import { introVideoSrc } from "../lib/intro-videos";

// Valor especial da lista: abre direto a janela de arquivos do computador.
const UPLOAD_ITEM = "__enviar__";

const FALLBACK_CONFIG: IntroVideoConfig = {
  uploadEnabled: false,
  maxBytes: 200 * 1024 * 1024,
  contentTypes: ["video/mp4", "video/webm"],
};

function nameFromFile(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 120) || "Vídeo de instrução";
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * Vídeo de instrução na criação da sessão (F9 v2, wireframe de 28/11/2026):
 * interruptor (abre desligado) → "Qual vídeo" com a lista da pesquisadora,
 * "Ver prévia" e "Enviar novo vídeo…", que abre direto a janela de arquivos.
 * O envio acontece aqui mesmo; ao terminar, o vídeo fica selecionado.
 *
 * value = id do vídeo escolhido; null com o interruptor desligado.
 */
export function IntroVideoField({
  enabled,
  onEnabledChange,
  value,
  onChange,
  onBusyChange,
  disabled,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  value: string | null;
  onChange: (videoId: string | null) => void;
  onBusyChange: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const [videos, setVideos] = useState<IntroVideo[] | null>(null);
  const [config, setConfig] = useState<IntroVideoConfig>(FALLBACK_CONFIG);
  const [loadError, setLoadError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [upload, setUpload] = useState<{ fileName: string; size: number; progress: number } | null>(null);
  const [videoName, setVideoName] = useState("");
  const videoNameRef = useRef("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbort = useRef<AbortController | null>(null);

  // A lista só é carregada quando o vídeo é ligado.
  useEffect(() => {
    if (!enabled || videos !== null) return;
    const controller = new AbortController();
    setLoadError("");
    Promise.all([listIntroVideos(controller.signal), getIntroVideoConfig(controller.signal)])
      .then(([list, cfg]) => {
        if (controller.signal.aborted) return;
        setVideos(list);
        setConfig(cfg);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(friendlyErrorMessage(err, "Não foi possível carregar os seus vídeos."));
      });
    return () => controller.abort();
  }, [enabled, videos]);

  // Fechar a janela de criação no meio do envio cancela o envio.
  useEffect(() => () => uploadAbort.current?.abort(), []);

  function setBusy(busy: boolean) {
    onBusyChange(busy);
  }

  function handleEnabled(next: boolean) {
    onEnabledChange(next);
    if (!next) {
      uploadAbort.current?.abort();
      onChange(null);
    }
  }

  function handleSelect(next: string) {
    if (next === UPLOAD_ITEM) {
      setUploadError("");
      fileInputRef.current?.click();
      return;
    }
    onChange(next);
  }

  async function handleFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = "";
    // Janela de arquivos fechada sem escolher: nada muda.
    if (!file) return;
    setUploadError("");
    if (!config.contentTypes.includes(file.type)) {
      setUploadError("Tipo não aceito. Envie .mp4 ou .webm.");
      return;
    }
    if (file.size > config.maxBytes) {
      setUploadError(`O arquivo passa de ${formatMb(config.maxBytes)}.`);
      return;
    }

    const initialName = nameFromFile(file.name);
    setVideoName(initialName);
    videoNameRef.current = initialName;
    setUpload({ fileName: file.name, size: file.size, progress: 0 });
    setBusy(true);
    const controller = new AbortController();
    uploadAbort.current = controller;
    try {
      const video = await uploadIntroVideo(file, () => videoNameRef.current.trim() || initialName, {
        signal: controller.signal,
        onProgress: (fraction) => setUpload((u) => (u ? { ...u, progress: fraction } : u)),
      });
      setVideos((list) => [video, ...(list ?? []).filter((v) => v.id !== video.id)]);
      onChange(video.id);
    } catch (err) {
      if (!(err instanceof UploadCancelledError) && !(err instanceof DOMException && err.name === "AbortError")) {
        setUploadError(friendlyErrorMessage(err, "Não foi possível enviar o vídeo."));
      }
    } finally {
      if (uploadAbort.current === controller) uploadAbort.current = null;
      setUpload(null);
      setBusy(false);
    }
  }

  const selected = videos?.find((v) => v.id === value) ?? null;
  const previewSrc = introVideoSrc(selected);
  const hasVideos = (videos?.length ?? 0) > 0;

  return (
    <div className="space-y-3">
      <span className="text-sm font-medium leading-none">Vídeo de instrução</span>
      <div className="flex items-center justify-between gap-4 rounded-md border p-3">
        <div className="space-y-1">
          <Label htmlFor="session-intro-video-enabled" className="font-normal">
            Mostrar vídeo de instrução às crianças
          </Label>
          <p className="text-muted-foreground text-xs">
            Desligado: as crianças não veem o botão de ver o vídeo.
          </p>
        </div>
        <Switch
          id="session-intro-video-enabled"
          checked={enabled}
          onCheckedChange={handleEnabled}
          disabled={disabled}
        />
      </div>

      {enabled && (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor="session-intro-video">Qual vídeo</Label>
            {previewSrc && (
              <a href={previewSrc} target="_blank" rel="noopener noreferrer" className="text-primary text-sm underline-offset-4 hover:underline">
                Ver prévia
              </a>
            )}
          </div>

          {loadError ? (
            <div className="flex flex-col items-start gap-2">
              <p role="alert" className="text-destructive text-sm">{loadError}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setVideos(null)}>Tentar de novo</Button>
            </div>
          ) : (
            <Select
              value={value ?? undefined}
              onValueChange={handleSelect}
              disabled={disabled || videos === null || upload !== null}
            >
              <SelectTrigger id="session-intro-video" className="w-full">
                <SelectValue placeholder={videos === null ? "Carregando vídeos…" : hasVideos ? "Escolha o vídeo" : "Nenhum vídeo enviado ainda"} />
              </SelectTrigger>
              <SelectContent>
                {hasVideos && (
                  <SelectGroup>
                    <SelectLabel>Vídeos que você já enviou</SelectLabel>
                    {videos!.map((video) => (
                      <SelectItem key={video.id} value={video.id}>{video.name}</SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {hasVideos && config.uploadEnabled && <SelectSeparator />}
                {config.uploadEnabled && (
                  <SelectItem value={UPLOAD_ITEM}>Enviar novo vídeo… (abre os arquivos do computador)</SelectItem>
                )}
                {!config.uploadEnabled && !hasVideos && (
                  <SelectItem value="__sem-envio__" disabled>Envio de arquivo indisponível no momento</SelectItem>
                )}
              </SelectContent>
            </Select>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept={config.contentTypes.join(",")}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => { void handleFile(event.target.files?.[0]); }}
          />

          {upload && (
            <div className="space-y-3 rounded-md border p-3" aria-live="polite">
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate font-medium">{upload.fileName}</span>
                <span className="text-muted-foreground shrink-0">
                  {formatMb(upload.size * upload.progress)} de {formatMb(upload.size)} · {Math.round(upload.progress * 100)}%
                </span>
              </div>
              <div className="bg-muted h-2 rounded-full" role="progressbar" aria-label="Envio do vídeo"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(upload.progress * 100)}>
                <div className="bg-primary h-2 rounded-full transition-[width]" style={{ width: `${Math.round(upload.progress * 100)}%` }} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="session-intro-video-name" className="text-xs">Nome do vídeo (aparece na lista)</Label>
                <Input
                  id="session-intro-video-name"
                  value={videoName}
                  maxLength={120}
                  onChange={(event) => { setVideoName(event.target.value); videoNameRef.current = event.target.value; }}
                />
              </div>
              <div className="flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => uploadAbort.current?.abort()}>
                  Cancelar envio
                </Button>
              </div>
            </div>
          )}

          {uploadError && <p role="alert" className="text-destructive text-sm">{uploadError}</p>}

          {!upload && (
            <p className="text-muted-foreground text-xs">
              {config.uploadEnabled
                ? `A sessão guarda o vídeo escolhido. Arquivos .mp4 ou .webm, até ${formatMb(config.maxBytes)}.`
                : "A sessão guarda o vídeo escolhido. O envio de novos arquivos está indisponível no momento."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
