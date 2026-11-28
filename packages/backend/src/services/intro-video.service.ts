/**
 * intro-video.service.ts
 * Vídeos de instrução das pesquisadoras (F9 v2, decisões de 28/11/2026).
 *
 * - Não há vídeo padrão do sistema: cada conta tem a sua lista.
 * - Envio direto do navegador para o Cloud Storage: o backend assina uma URL
 *   de PUT (15 min), o navegador envia o arquivo e depois o backend confere
 *   que o objeto existe antes de pôr o vídeo na lista.
 * - Os objetos do bucket têm leitura pública e nome aleatório
 *   (intro/<researcherId>/<uuid>.<ext>); a criança toca pela URL pública.
 * - Sem GCS_BUCKET o envio fica desligado; vídeos BUILTIN continuam valendo.
 * - Vídeos não são apagados: uma sessão pode apontar para eles.
 */

import { randomUUID } from 'node:crypto';
import { prisma } from '../config/prisma';
import { normalizeEmail } from './auth.service';
import { env } from '../config/env';
import {
  BUILTIN_VIDEOS,
  LEGACY_BUILTIN_VIDEO_REF,
  type SessionIntroVideoView,
} from '../domain/session.options';

// ---------------------------------------------------------------------------
// Regras do envio
// ---------------------------------------------------------------------------

export const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB
export const VIDEO_CONTENT_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};
const MAX_NAME_LENGTH = 120;
const UPLOAD_URL_TTL_MS = 15 * 60 * 1000;

/** Erro de validação dos vídeos: a rota responde 400 com a mensagem. */
export class IntroVideoError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 503 = 400) {
    super(message);
    this.name = 'IntroVideoError';
  }
}

// ---------------------------------------------------------------------------
// Armazenamento (trocável nos testes)
// ---------------------------------------------------------------------------

export interface VideoStorage {
  signUploadUrl(objectName: string, contentType: string): Promise<string>;
  getObjectMeta(objectName: string): Promise<{ size: number; contentType: string | null } | null>;
  deleteObject(objectName: string): Promise<void>;
  publicUrl(objectName: string): string;
}

function publicUrlFor(bucket: string, objectName: string): string {
  const path = objectName.split('/').map(encodeURIComponent).join('/');
  return `https://storage.googleapis.com/${encodeURIComponent(bucket)}/${path}`;
}

function createGcsStorage(bucketName: string, credentialsJson: string | null): VideoStorage {
  // Carregado só quando o envio está ligado, para não pesar nos testes.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Storage } = require('@google-cloud/storage') as typeof import('@google-cloud/storage');
  const storage = credentialsJson
    ? new Storage({ credentials: JSON.parse(credentialsJson) })
    : new Storage();
  const bucket = storage.bucket(bucketName);

  return {
    async signUploadUrl(objectName, contentType) {
      const [url] = await bucket.file(objectName).getSignedUrl({
        version: 'v4',
        action: 'write',
        expires: Date.now() + UPLOAD_URL_TTL_MS,
        contentType,
      });
      return url;
    },
    async getObjectMeta(objectName) {
      const file = bucket.file(objectName);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [meta] = await file.getMetadata();
      return { size: Number(meta.size ?? 0), contentType: meta.contentType ?? null };
    },
    async deleteObject(objectName) {
      await bucket.file(objectName).delete({ ignoreNotFound: true });
    },
    publicUrl(objectName) {
      return publicUrlFor(bucketName, objectName);
    },
  };
}

let storageOverride: VideoStorage | null | undefined;
let cachedStorage: VideoStorage | null | undefined;

/** Nos testes: injeta um armazenamento simulado (ou null = envio desligado). */
export function setVideoStorageForTests(storage: VideoStorage | null | undefined): void {
  storageOverride = storage;
}

function getStorage(): VideoStorage | null {
  if (storageOverride !== undefined) return storageOverride;
  if (cachedStorage === undefined) {
    cachedStorage = env.gcsBucket ? createGcsStorage(env.gcsBucket, env.gcsCredentialsJson) : null;
  }
  return cachedStorage;
}

function requireStorage(): VideoStorage {
  const storage = getStorage();
  if (!storage) {
    throw new IntroVideoError('Envio de arquivo indisponível no momento.', 503);
  }
  return storage;
}

// ---------------------------------------------------------------------------
// Configuração (o front mostra ou não o envio)
// ---------------------------------------------------------------------------

export function getUploadConfig() {
  return {
    uploadEnabled: getStorage() !== null,
    maxBytes: MAX_VIDEO_BYTES,
    contentTypes: Object.keys(VIDEO_CONTENT_TYPES),
  };
}

// ---------------------------------------------------------------------------
// Validação do nome
// ---------------------------------------------------------------------------

export function normalizeVideoName(name: unknown): string {
  if (typeof name !== 'string' || !name.trim()) {
    throw new IntroVideoError('Dê um nome ao vídeo.');
  }
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new IntroVideoError(`O nome do vídeo pode ter até ${MAX_NAME_LENGTH} caracteres.`);
  }
  return trimmed;
}

function objectPrefix(researcherId: string): string {
  return `intro/${researcherId}/`;
}

// ---------------------------------------------------------------------------
// 1. URL de envio
// ---------------------------------------------------------------------------

export async function createUploadUrl(
  researcherId: string,
  input: { contentType: unknown; size: unknown },
): Promise<{ uploadUrl: string; objectName: string; contentType: string }> {
  const { contentType, size } = input;
  if (typeof contentType !== 'string' || !Object.hasOwn(VIDEO_CONTENT_TYPES, contentType)) {
    throw new IntroVideoError('Tipo não aceito. Envie .mp4 ou .webm.');
  }
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    throw new IntroVideoError('Tamanho do arquivo inválido.');
  }
  if (size > MAX_VIDEO_BYTES) {
    throw new IntroVideoError('O arquivo passa de 200 MB.');
  }
  const storage = requireStorage();
  const objectName = `${objectPrefix(researcherId)}${randomUUID()}.${VIDEO_CONTENT_TYPES[contentType]}`;
  const uploadUrl = await storage.signUploadUrl(objectName, contentType);
  return { uploadUrl, objectName, contentType };
}

// ---------------------------------------------------------------------------
// 2. Confirmação: confere o objeto e põe o vídeo na lista
// ---------------------------------------------------------------------------

export async function confirmUpload(
  researcherId: string,
  input: { objectName: unknown; name: unknown },
) {
  const name = normalizeVideoName(input.name);
  const { objectName } = input;
  const prefix = objectPrefix(researcherId);
  // O objeto tem de ser desta conta e ter o formato que createUploadUrl gera.
  if (
    typeof objectName !== 'string' ||
    !objectName.startsWith(prefix) ||
    !/^[0-9a-f-]{36}\.(mp4|webm)$/.test(objectName.slice(prefix.length))
  ) {
    throw new IntroVideoError('Envio não encontrado. Tente enviar o arquivo de novo.');
  }

  const storage = requireStorage();
  const meta = await storage.getObjectMeta(objectName);
  if (!meta) {
    throw new IntroVideoError('Envio não encontrado. Tente enviar o arquivo de novo.');
  }
  if (meta.size > MAX_VIDEO_BYTES) {
    await storage.deleteObject(objectName);
    throw new IntroVideoError('O arquivo passa de 200 MB.');
  }
  if (!meta.contentType || !Object.hasOwn(VIDEO_CONTENT_TYPES, meta.contentType)) {
    await storage.deleteObject(objectName);
    throw new IntroVideoError('Tipo não aceito. Envie .mp4 ou .webm.');
  }

  const video = await prisma.introVideo.upsert({
    where: { researcherId_kind_ref: { researcherId, kind: 'UPLOAD', ref: objectName } },
    create: {
      researcherId, kind: 'UPLOAD', ref: objectName, name,
      contentType: meta.contentType, sizeBytes: meta.size,
    },
    update: { name },
  });
  return toListItem(video, 0);
}

// ---------------------------------------------------------------------------
// Lista de vídeos da conta
// ---------------------------------------------------------------------------

type IntroVideoRow = {
  id: string;
  kind: 'UPLOAD' | 'BUILTIN';
  ref: string;
  name: string;
  sizeBytes: number | null;
  createdAt: Date;
};

/** URL para prévia/reprodução: pública no bucket, ou null para BUILTIN (o front conhece a chave). */
function previewUrl(video: { kind: 'UPLOAD' | 'BUILTIN'; ref: string }): string | null {
  if (video.kind !== 'UPLOAD') return null;
  const storage = getStorage();
  if (storage) return storage.publicUrl(video.ref);
  return env.gcsBucket ? publicUrlFor(env.gcsBucket, video.ref) : null;
}

function toListItem(video: IntroVideoRow, sessionsCount: number) {
  return {
    id: video.id,
    name: video.name,
    kind: video.kind,
    builtinRef: video.kind === 'BUILTIN' ? video.ref : null,
    url: previewUrl(video),
    sizeBytes: video.sizeBytes,
    createdAt: video.createdAt,
    sessionsCount,
  };
}

export type IntroVideoListItem = ReturnType<typeof toListItem>;

export async function listIntroVideos(researcherId: string): Promise<IntroVideoListItem[]> {
  const videos = await prisma.introVideo.findMany({
    where: { researcherId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { sessions: true } } },
  });
  return videos.map((v) => toListItem(v, v._count.sessions));
}

/** Garante que o vídeo existe e é desta pesquisadora (usado na criação da sessão). */
export async function assertOwnedVideo(researcherId: string, videoId: string): Promise<void> {
  const video = await prisma.introVideo.findUnique({ where: { id: videoId }, select: { researcherId: true } });
  if (!video || video.researcherId !== researcherId) {
    throw new IntroVideoError('Vídeo de instrução não encontrado.');
  }
}

// ---------------------------------------------------------------------------
// Vídeo da sessão como a criança e o painel o veem
// ---------------------------------------------------------------------------

export function resolveSessionIntroVideo(session: {
  introVideoEnabled: boolean;
  introVideo: { kind: 'UPLOAD' | 'BUILTIN'; ref: string } | null;
}): SessionIntroVideoView {
  if (!session.introVideoEnabled) return null;
  // Ligado e sem vídeo escolhido: sessões anteriores a 28/11 — o vídeo que o jogo já tinha.
  if (!session.introVideo) return { kind: 'BUILTIN', ref: LEGACY_BUILTIN_VIDEO_REF };
  if (session.introVideo.kind === 'BUILTIN') return { kind: 'BUILTIN', ref: session.introVideo.ref };
  const url = previewUrl(session.introVideo);
  // Sem bucket configurado não há como montar a URL: a criança vê o aviso de vídeo indisponível.
  return url ? { kind: 'UPLOAD', url } : { kind: 'UPLOAD', url: '' };
}

/** Resumo para o painel: nome do vídeo, "vídeo anterior" ou desligado. */
export function describeSessionIntroVideo(session: {
  introVideoEnabled: boolean;
  introVideo: { id: string; name: string; kind: 'UPLOAD' | 'BUILTIN'; ref: string } | null;
}) {
  if (!session.introVideoEnabled) return { enabled: false as const, video: null };
  if (!session.introVideo) {
    return {
      enabled: true as const,
      video: { id: null, name: BUILTIN_VIDEOS[LEGACY_BUILTIN_VIDEO_REF], kind: 'BUILTIN' as const, builtinRef: LEGACY_BUILTIN_VIDEO_REF, url: null },
    };
  }
  return {
    enabled: true as const,
    video: {
      id: session.introVideo.id,
      name: session.introVideo.name,
      kind: session.introVideo.kind,
      builtinRef: session.introVideo.kind === 'BUILTIN' ? session.introVideo.ref : null,
      url: previewUrl(session.introVideo),
    },
  };
}

// ---------------------------------------------------------------------------
// Vídeo BUILTIN na lista de uma conta (script intro-video:builtin)
// ---------------------------------------------------------------------------

export async function addBuiltinVideo(email: string, ref: string = LEGACY_BUILTIN_VIDEO_REF) {
  if (!Object.hasOwn(BUILTIN_VIDEOS, ref)) {
    throw new IntroVideoError(`Vídeo do site desconhecido: ${ref}`);
  }
  const researcher = await prisma.researcher.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true, email: true },
  });
  if (!researcher) throw new IntroVideoError(`Pesquisadora não encontrada: ${email}`, 404);

  const video = await prisma.introVideo.upsert({
    where: { researcherId_kind_ref: { researcherId: researcher.id, kind: 'BUILTIN', ref } },
    create: { researcherId: researcher.id, kind: 'BUILTIN', ref, name: BUILTIN_VIDEOS[ref] },
    update: {},
  });
  return { researcherEmail: researcher.email, videoId: video.id, name: video.name };
}
