import type { Stage } from "./participant-api";
import { panelText, translateServerMessage } from "./panel-i18n";

export class ResearcherApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ResearcherApiError";
  }
}

// Mensagem para falha de rede (servidor fora do ar, sem internet, servidor
// acordando). Sem isto a pesquisadora via "Failed to fetch" em inglês.
// No idioma do painel (panel-i18n.ts).
export function networkErrorMessage(): string {
  return panelText().networkError;
}

/**
 * Troca o erro de rede do navegador (TypeError do fetch) pela mensagem do
 * painel; mensagens do servidor (em português) passam pela tradução conhecida.
 */
export function friendlyErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return networkErrorMessage();
  return err instanceof Error && err.message ? translateServerMessage(err.message) : fallback;
}

export function clearResearcherAuth() {
  localStorage.removeItem("researcherToken");
  localStorage.removeItem("researcher");
}

// Autenticação e URL base ficam concentradas aqui; JSON e arquivos compartilham a mesma camada.
async function researcherFetch(path: string, accept: string, options: RequestInit): Promise<Response> {
  const token = localStorage.getItem("researcherToken");
  if (!token) {
    clearResearcherAuth();
    throw new ResearcherApiError(401, panelText().signInAgain);
  }
  const baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "");
  if (!baseUrl) throw new Error("Configure VITE_API_BASE_URL para conectar ao servidor.");
  const headers = new Headers(options.headers);
  headers.set("Authorization", "Bearer " + token);
  headers.set("Accept", accept);
  if (options.body) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(baseUrl + path, { ...options, headers });
  } catch (err) {
    // Pedido cancelado (troca de tela) segue como está; o resto é falha de rede.
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error(networkErrorMessage());
  }
  if (response.status === 401) {
    clearResearcherAuth();
    throw new ResearcherApiError(401, panelText().sessionExpired);
  }
  return response;
}

// O backend responde erro sempre em JSON ({ error }), inclusive nas rotas de CSV.
async function researcherErrorFrom(response: Response, fallbackMessage: string): Promise<ResearcherApiError> {
  const body = await response.json().catch(() => null);
  return new ResearcherApiError(response.status,
    typeof body?.error === "string" ? translateServerMessage(body.error) : fallbackMessage);
}

export async function researcherRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await researcherFetch(path, "application/json", options);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ResearcherApiError(response.status,
      typeof body?.error === "string" ? translateServerMessage(body.error) : panelText().loadDataError);
  }
  if (body === null) throw new Error(panelText().invalidServerResponse);
  return body as T;
}

// Condição de um bloco do experimento.
export type Condition = "A" | "B" | "C";

// Condição de cada um dos 4 blocos, em ordem (índice 0 = bloco 1).
// Qualquer combinação, com repetição (F8).
export type BlockConditions = [Condition, Condition, Condition, Condition];

// Atalhos das sequências da tese — só preenchem os 4 blocos.
export const SEQUENCE_PRESETS: Record<"ABAC" | "ACAB" | "BCBC" | "CBCB", BlockConditions> = {
  ABAC: ["A", "B", "A", "C"],
  ACAB: ["A", "C", "A", "B"],
  BCBC: ["B", "C", "B", "C"],
  CBCB: ["C", "B", "C", "B"],
};

// Forma curta exibida na tela: ["A","B","A","C"] → "ABAC".
// (Os CSVs usam o rótulo por bloco A1-B2-A3-C4, montado no backend.)
export function formatSequence(conditions: readonly Condition[] | undefined): string {
  return conditions?.join("") ?? "";
}

// Idioma do jogo da criança, escolhido na criação e fixo (F9 v2, 28/11/2026).
export type SessionLanguage = "pt-BR" | "no-NO";

export const SESSION_LANGUAGES: SessionLanguage[] = ["pt-BR", "no-NO"];

/** Nome do idioma do jogo no idioma do painel. */
export function sessionLanguageLabel(language: SessionLanguage | undefined): string {
  const T = panelText();
  return language === "no-NO" ? T.langNorwegian : T.langPortuguese;
}

// Enquanto a Luiza não aprovar a planilha de textos PT-NO, o norueguês aparece
// como "textos em validação", com aviso para não usar com crianças.
// Quando ela aprovar, basta trocar para true.
export const NORWEGIAN_TEXTS_VALIDATED = false;

export function formatLanguage(language: SessionLanguage | undefined): string {
  return sessionLanguageLabel(language);
}

// Vídeo de instrução da lista da pesquisadora (GET /intro-videos).
// BUILTIN = vídeo que já vem no site (o jogo conhece a chave em builtinRef).
export interface IntroVideo {
  id: string;
  name: string;
  kind: "UPLOAD" | "BUILTIN";
  builtinRef: string | null;
  url: string | null;
  sizeBytes: number | null;
  createdAt: string;
  sessionsCount: number;
}

// Resumo do vídeo de uma sessão: desligado, ou o vídeo guardado na criação.
// Sessões anteriores a 28/11 aparecem com o vídeo que o jogo já tinha (id null).
export interface SessionIntroVideo {
  enabled: boolean;
  video: { id: string | null; name: string; kind: "UPLOAD" | "BUILTIN"; builtinRef: string | null; url: string | null } | null;
}

export function formatIntroVideo(introVideo: SessionIntroVideo | undefined): string {
  if (!introVideo) return "—";
  if (!introVideo.enabled || !introVideo.video) return panelText().videoOff;
  return introVideo.video.name;
}

// Contrato de listSessions em packages/backend/src/services/session.service.ts.
export interface ResearcherSession {
  id: string;
  name: string;
  blockConditions: BlockConditions;
  /** Rótulo com o número de cada bloco, ex.: "A1-B2-A3-C4" (mesmo do CSV). */
  blockSequence: string;
  status: "WAITING" | "IN_PROGRESS" | "COMPLETED";
  language: SessionLanguage;
  introVideo: SessionIntroVideo;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { attempts: number };
}

export async function listSessions(signal?: AbortSignal): Promise<ResearcherSession[]> {
  const sessions = await researcherRequest<ResearcherSession[]>("/sessions", { signal, cache: "no-store" });
  if (!Array.isArray(sessions)) throw new Error(panelText().invalidServerResponse);
  return sessions;
}

export interface CreateSessionInput {
  name: string;
  blockConditions: BlockConditions;
  language: SessionLanguage;
  /** null = sessão sem vídeo de instrução. */
  introVideoId: string | null;
}

// POST retorna a Session criada, sem o _count incluído na listagem.
export function createSession(input: CreateSessionInput) {
  return researcherRequest<Omit<ResearcherSession, "_count">>("/sessions", {
    method: "POST",
    body: JSON.stringify({
      name: input.name.trim(),
      blockConditions: input.blockConditions,
      language: input.language,
      introVideoEnabled: input.introVideoId !== null,
      introVideoId: input.introVideoId,
    }),
  });
}

// ---------------------------------------------------------------------------
// Vídeos de instrução (F9 v2): lista da conta e envio direto ao bucket.
// ---------------------------------------------------------------------------

export interface IntroVideoConfig {
  uploadEnabled: boolean;
  maxBytes: number;
  contentTypes: string[];
}

export function getIntroVideoConfig(signal?: AbortSignal) {
  return researcherRequest<IntroVideoConfig>("/intro-videos/config", { signal, cache: "no-store" });
}

export async function listIntroVideos(signal?: AbortSignal): Promise<IntroVideo[]> {
  const videos = await researcherRequest<IntroVideo[]>("/intro-videos", { signal, cache: "no-store" });
  if (!Array.isArray(videos)) throw new Error(panelText().invalidServerResponse);
  return videos;
}

export class UploadCancelledError extends Error {
  constructor() {
    super("Envio cancelado.");
    this.name = "UploadCancelledError";
  }
}

/**
 * Envia o arquivo em três passos: pede a URL assinada, faz PUT direto no bucket
 * (com progresso, via XHR — o fetch não informa progresso de envio) e confirma
 * no backend, que confere o arquivo e põe o vídeo na lista.
 */
export async function uploadIntroVideo(
  file: File,
  /** Lido só no fim do envio, para valer o nome digitado durante o progresso. */
  name: () => string,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<IntroVideo> {
  const { uploadUrl, objectName, contentType } = await researcherRequest<{ uploadUrl: string; objectName: string; contentType: string }>(
    "/intro-videos/upload-url",
    { method: "POST", body: JSON.stringify({ contentType: file.type, size: file.size }), signal },
  );

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(panelText().uploadPutFailed));
    };
    xhr.onerror = () => reject(new Error(networkErrorMessage()));
    xhr.onabort = () => reject(new UploadCancelledError());
    if (signal) {
      if (signal.aborted) { xhr.abort(); return; }
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });

  return researcherRequest<IntroVideo>("/intro-videos", {
    method: "POST",
    body: JSON.stringify({ objectName, name: name() }),
    signal,
  });
}

export interface SessionParticipant {
  id: string;
  slot: "P1" | "P2";
  displayName: string;
  participantCode: string;
}

export interface SessionDetails extends ResearcherSession {
  participants: SessionParticipant[];
}

export interface SessionPanel {
  session: Pick<ResearcherSession, "id" | "name" | "blockConditions" | "blockSequence" | "status" | "startedAt" | "completedAt">;
  participants: (SessionParticipant & { joinedAt: string | null; lastSeenAt: string | null; stage: Stage })[];
  progress: { totalAttempts: number; finalizedAttempts: number; acknowledgedAttempts: number; activeAttemptNumber: number | null };
}

export function getSessionPanel(sessionId: string, signal?: AbortSignal) {
  return researcherRequest<SessionPanel>(`/sessions/${encodeURIComponent(sessionId)}/panel`, { signal, cache: "no-store" });
}

// Acompanhamento da partida (GET /sessions/:id/monitor): valores crus;
// o texto é montado no painel, no idioma escolhido.
export interface MonitorRow {
  globalNumber: number;
  blockNumber: number;
  blockLabel: string;
  condition: "A" | "B" | "C";
  trial: number;
  distributor: string;
  distributorCoins: number;
  receptorCoins: number;
  p1Judgment: "Just" | "Unjust" | null;
  p2Judgment: "Just" | "Unjust" | null;
  p1Punishment: "Punish" | "NoPunish" | null;
  p2Punishment: "Punish" | "NoPunish" | null;
  culturant: string | null;
  culturalConsequence: 0 | 3 | null;
  groupCoinsAfter: number | null;
}

export interface MonitorBlock {
  blockNumber: number;
  blockLabel: string;
  condition: "A" | "B" | "C";
  done: number;
  total: number;
  culturalConsequences: number;
  disagreements: number;
}

export interface SessionMonitor {
  currentAttempt: number | null;
  currentBlock: number | null;
  rows: MonitorRow[];
  blocks: MonitorBlock[];
}

export function getSessionMonitor(sessionId: string, signal?: AbortSignal) {
  return researcherRequest<SessionMonitor>(`/sessions/${encodeURIComponent(sessionId)}/monitor`, { signal, cache: "no-store" });
}

export interface ParticipantAccess {
  slot: "P1" | "P2";
  displayName: string;
  participantCode: string;
  accessToken: string;
}

export function getParticipantAccess(sessionId: string, signal?: AbortSignal) {
  return researcherRequest<ParticipantAccess[]>(`/sessions/${encodeURIComponent(sessionId)}/participant-access`, { signal, cache: "no-store" });
}

export function startSession(sessionId: string) {
  return researcherRequest<Omit<ResearcherSession, "_count">>(`/sessions/${encodeURIComponent(sessionId)}/start`, { method: "POST" });
}

// Só sessões em "Aguardando início": o servidor recusa as iniciadas com 409.
export function deleteSession(sessionId: string) {
  return researcherRequest<{ id: string }>(`/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
}

export function getSession(sessionId: string, signal?: AbortSignal) {
  return researcherRequest<SessionDetails>(`/sessions/${encodeURIComponent(sessionId)}`, { signal, cache: "no-store" });
}

export async function addSessionParticipant(sessionId: string, input: Omit<SessionParticipant, "id">): Promise<void> {
  // A resposta de criação contém accessToken; não o armazenamos neste fluxo.
  await researcherRequest(`/sessions/${encodeURIComponent(sessionId)}/participants`, {
    method: "POST",
    body: JSON.stringify({ slot: input.slot, displayName: input.displayName.trim(), participantCode: input.participantCode.trim() }),
  });
}

// Corrige nome e/ou código de P1 ou P2. Só enquanto a sessão está em
// "Aguardando início": o servidor recusa com 409 depois de iniciada.
// O link de acesso da criança não muda.
export async function updateSessionParticipant(
  sessionId: string,
  slot: "P1" | "P2",
  changes: { displayName: string; participantCode: string },
): Promise<void> {
  await researcherRequest(`/sessions/${encodeURIComponent(sessionId)}/participants/${slot}`, {
    method: "PATCH",
    body: JSON.stringify({ displayName: changes.displayName.trim(), participantCode: changes.participantCode.trim() }),
  });
}

// ---------------------------------------------------------------------------
// Exportação CSV — os arquivos são gerados inteiramente pelo backend.
// ---------------------------------------------------------------------------

export type SessionExportKind = "raw" | "model";

export interface ResearcherFile {
  blob: Blob;
  filename: string;
}

// Rotas e sufixos espelham packages/backend/src/http/session.router.ts.
const EXPORT_ROUTES: Record<SessionExportKind, { path: string; suffix: string }> = {
  raw: { path: "export.csv", suffix: ".csv" },
  model: { path: "export-model.csv", suffix: "-model.csv" },
};

// Remove diretórios e caracteres inválidos de um nome de arquivo.
function safeFilename(value: string): string {
  const base = value.split(/[\\/]/).pop() ?? "";
  return base.replace(/[\u0000-\u001f"<>:|?*]/g, "").trim();
}

// Content-Disposition só chega ao JS se o backend expuser o header via CORS.
// Sem ele, usamos o mesmo nome que o backend geraria.
function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      const decoded = safeFilename(decodeURIComponent(encoded[1].trim()));
      if (decoded) return decoded;
    } catch {
      // Header malformado: segue para o formato simples.
    }
  }
  const plain = /filename\s*=\s*"([^"]*)"|filename\s*=\s*([^;]+)/i.exec(header);
  const raw = plain?.[1] ?? plain?.[2];
  const name = raw ? safeFilename(raw) : "";
  return name || null;
}

export async function downloadSessionExport(
  sessionId: string,
  kind: SessionExportKind,
  signal?: AbortSignal,
): Promise<ResearcherFile> {
  const route = EXPORT_ROUTES[kind];
  const response = await researcherFetch(
    `/sessions/${encodeURIComponent(sessionId)}/${route.path}`,
    "text/csv",
    { signal, cache: "no-store" },
  );
  if (!response.ok) {
    throw await researcherErrorFrom(response, panelText().exportFailed);
  }
  // Nunca salvar uma resposta de erro como se fosse CSV.
  if ((response.headers.get("Content-Type") ?? "").includes("application/json")) {
    throw await researcherErrorFrom(response, panelText().invalidServerResponse);
  }
  const blob = await response.blob();
  const fallback = safeFilename(`session-${sessionId}${route.suffix}`) || `session${route.suffix}`;
  return {
    blob,
    filename: filenameFromDisposition(response.headers.get("Content-Disposition")) ?? fallback,
  };
}

// Entrega o Blob ao navegador como download.
export function saveResearcherFile({ blob, filename }: ResearcherFile) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revogar imediatamente pode cancelar o download em alguns navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
