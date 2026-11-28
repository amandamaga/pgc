/**
 * intro-video.service.test.ts
 * Vídeos de instrução (F9 v2, 28/11/2026): envio para o bucket, lista da conta
 * e vídeo da sessão como a criança o recebe. Armazenamento simulado.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/config/prisma', () => ({
  prisma: {
    introVideo: { upsert: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    researcher: { findUnique: vi.fn() },
  },
}));

import { prisma } from '../../src/config/prisma';
import {
  addBuiltinVideo,
  assertOwnedVideo,
  confirmUpload,
  createUploadUrl,
  describeSessionIntroVideo,
  getUploadConfig,
  IntroVideoError,
  listIntroVideos,
  MAX_VIDEO_BYTES,
  normalizeVideoName,
  resolveSessionIntroVideo,
  setVideoStorageForTests,
  type VideoStorage,
} from '../../src/services/intro-video.service';

const RES = 'res-A';
const OBJ = `intro/${RES}/0b7c2a1e-1111-4222-8333-444455556666.mp4`;

function fakeStorage(meta: { size: number; contentType: string | null } | null = { size: 1000, contentType: 'video/mp4' }) {
  const storage: VideoStorage = {
    signUploadUrl: vi.fn(async (name: string) => `https://upload.example/${name}?sig=1`),
    getObjectMeta: vi.fn(async () => meta),
    deleteObject: vi.fn(async () => undefined),
    publicUrl: (name: string) => `https://storage.googleapis.com/bucket/${name}`,
  };
  return storage;
}

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => setVideoStorageForTests(undefined));

describe('getUploadConfig', () => {
  it('envio desligado sem bucket', () => {
    setVideoStorageForTests(null);
    expect(getUploadConfig()).toEqual({ uploadEnabled: false, maxBytes: MAX_VIDEO_BYTES, contentTypes: ['video/mp4', 'video/webm'] });
  });
  it('envio ligado com bucket', () => {
    setVideoStorageForTests(fakeStorage());
    expect(getUploadConfig().uploadEnabled).toBe(true);
  });
});

describe('normalizeVideoName', () => {
  it('apara e junta espaços', () => expect(normalizeVideoName('  Instrução   norueguês ')).toBe('Instrução norueguês'));
  it.each(['', '   ', null, 3])('recusa nome vazio: %s', (n) => expect(() => normalizeVideoName(n)).toThrow(IntroVideoError));
  it('recusa nome longo', () => expect(() => normalizeVideoName('x'.repeat(121))).toThrow(/120/));
});

describe('createUploadUrl', () => {
  it('assina URL num objeto com nome aleatório dentro da pasta da conta', async () => {
    const storage = fakeStorage();
    setVideoStorageForTests(storage);
    const r = await createUploadUrl(RES, { contentType: 'video/webm', size: 5_000_000 });
    expect(r.objectName).toMatch(new RegExp(`^intro/${RES}/[0-9a-f-]{36}\\.webm$`));
    expect(r.uploadUrl).toContain(r.objectName);
    expect(storage.signUploadUrl).toHaveBeenCalledWith(r.objectName, 'video/webm');
  });

  it.each(['video/quicktime', 'application/pdf', undefined])('recusa tipo %s', async (contentType) => {
    setVideoStorageForTests(fakeStorage());
    await expect(createUploadUrl(RES, { contentType, size: 10 })).rejects.toThrow('Tipo não aceito');
  });

  it('recusa arquivo acima de 200 MB antes de assinar', async () => {
    const storage = fakeStorage();
    setVideoStorageForTests(storage);
    await expect(createUploadUrl(RES, { contentType: 'video/mp4', size: MAX_VIDEO_BYTES + 1 })).rejects.toThrow('200 MB');
    expect(storage.signUploadUrl).not.toHaveBeenCalled();
  });

  it.each([0, -1, 'grande', Number.NaN])('recusa tamanho inválido: %s', async (size) => {
    setVideoStorageForTests(fakeStorage());
    await expect(createUploadUrl(RES, { contentType: 'video/mp4', size })).rejects.toThrow('Tamanho');
  });

  it('503 com envio desligado', async () => {
    setVideoStorageForTests(null);
    const err = await createUploadUrl(RES, { contentType: 'video/mp4', size: 10 }).catch((e) => e);
    expect(err).toBeInstanceOf(IntroVideoError);
    expect(err.status).toBe(503);
  });
});

describe('confirmUpload', () => {
  it('confere o objeto e põe o vídeo na lista', async () => {
    setVideoStorageForTests(fakeStorage({ size: 26_000_000, contentType: 'video/mp4' }));
    vi.mocked(prisma.introVideo.upsert).mockResolvedValue({
      id: 'v-1', kind: 'UPLOAD', ref: OBJ, name: 'Instrução', sizeBytes: 26_000_000, createdAt: new Date(),
    } as never);
    const v = await confirmUpload(RES, { objectName: OBJ, name: ' Instrução ' });
    expect(prisma.introVideo.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ researcherId: RES, kind: 'UPLOAD', ref: OBJ, name: 'Instrução', sizeBytes: 26_000_000 }),
    }));
    expect(v).toMatchObject({ id: 'v-1', kind: 'UPLOAD', url: `https://storage.googleapis.com/bucket/${OBJ}`, sessionsCount: 0 });
  });

  it.each([
    `intro/res-B/0b7c2a1e-1111-4222-8333-444455556666.mp4`, // outra conta
    `intro/${RES}/../res-B/x.mp4`,
    `outra-pasta/${RES}/0b7c2a1e-1111-4222-8333-444455556666.mp4`,
    `intro/${RES}/0b7c2a1e-1111-4222-8333-444455556666.mov`,
    42,
  ])('recusa objeto que não é desta conta ou não veio do envio: %s', async (objectName) => {
    const storage = fakeStorage();
    setVideoStorageForTests(storage);
    await expect(confirmUpload(RES, { objectName, name: 'X' })).rejects.toThrow('Envio não encontrado');
    expect(storage.getObjectMeta).not.toHaveBeenCalled();
  });

  it('recusa quando o arquivo não chegou ao bucket', async () => {
    setVideoStorageForTests(fakeStorage(null));
    await expect(confirmUpload(RES, { objectName: OBJ, name: 'X' })).rejects.toThrow('Envio não encontrado');
    expect(prisma.introVideo.upsert).not.toHaveBeenCalled();
  });

  it('apaga e recusa arquivo grande demais', async () => {
    const storage = fakeStorage({ size: MAX_VIDEO_BYTES + 1, contentType: 'video/mp4' });
    setVideoStorageForTests(storage);
    await expect(confirmUpload(RES, { objectName: OBJ, name: 'X' })).rejects.toThrow('200 MB');
    expect(storage.deleteObject).toHaveBeenCalledWith(OBJ);
  });

  it('apaga e recusa tipo diferente do esperado', async () => {
    const storage = fakeStorage({ size: 10, contentType: 'text/html' });
    setVideoStorageForTests(storage);
    await expect(confirmUpload(RES, { objectName: OBJ, name: 'X' })).rejects.toThrow('Tipo não aceito');
    expect(storage.deleteObject).toHaveBeenCalledWith(OBJ);
  });

  it('pede nome antes de conferir o objeto', async () => {
    setVideoStorageForTests(fakeStorage());
    await expect(confirmUpload(RES, { objectName: OBJ, name: '' })).rejects.toThrow('nome');
  });
});

describe('listIntroVideos', () => {
  it('lista os vídeos da conta com URL de prévia e uso em sessões', async () => {
    setVideoStorageForTests(fakeStorage());
    vi.mocked(prisma.introVideo.findMany).mockResolvedValue([
      { id: 'v-2', kind: 'UPLOAD', ref: OBJ, name: 'Norueguês', sizeBytes: 10, createdAt: new Date(), _count: { sessions: 3 } },
      { id: 'v-1', kind: 'BUILTIN', ref: 'pibic-revisado', name: 'PIBIC', sizeBytes: null, createdAt: new Date(), _count: { sessions: 0 } },
    ] as never);
    const list = await listIntroVideos(RES);
    expect(prisma.introVideo.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { researcherId: RES } }));
    expect(list[0]).toMatchObject({ id: 'v-2', url: `https://storage.googleapis.com/bucket/${OBJ}`, builtinRef: null, sessionsCount: 3 });
    expect(list[1]).toMatchObject({ id: 'v-1', kind: 'BUILTIN', url: null, builtinRef: 'pibic-revisado' });
  });
});

describe('assertOwnedVideo', () => {
  it('aceita vídeo da própria conta', async () => {
    vi.mocked(prisma.introVideo.findUnique).mockResolvedValue({ researcherId: RES } as never);
    await expect(assertOwnedVideo(RES, 'v-1')).resolves.toBeUndefined();
  });
  it.each([null, { researcherId: 'res-B' }])('recusa vídeo inexistente ou de outra conta', async (row) => {
    vi.mocked(prisma.introVideo.findUnique).mockResolvedValue(row as never);
    await expect(assertOwnedVideo(RES, 'v-1')).rejects.toThrow('não encontrado');
  });
});

describe('resolveSessionIntroVideo (o que a criança recebe)', () => {
  it('vídeo desligado → null (sem botão VER TUTORIAL)', () => {
    setVideoStorageForTests(fakeStorage());
    expect(resolveSessionIntroVideo({ introVideoEnabled: false, introVideo: { kind: 'UPLOAD', ref: OBJ } })).toBeNull();
  });
  it('sessão anterior a 28/11 (ligado, sem vídeo) → vídeo que o jogo já tinha', () => {
    expect(resolveSessionIntroVideo({ introVideoEnabled: true, introVideo: null })).toEqual({ kind: 'BUILTIN', ref: 'pibic-revisado' });
  });
  it('vídeo enviado → URL pública', () => {
    setVideoStorageForTests(fakeStorage());
    expect(resolveSessionIntroVideo({ introVideoEnabled: true, introVideo: { kind: 'UPLOAD', ref: OBJ } }))
      .toEqual({ kind: 'UPLOAD', url: `https://storage.googleapis.com/bucket/${OBJ}` });
  });
  it('vídeo BUILTIN da lista → chave do site', () => {
    expect(resolveSessionIntroVideo({ introVideoEnabled: true, introVideo: { kind: 'BUILTIN', ref: 'pibic-revisado' } }))
      .toEqual({ kind: 'BUILTIN', ref: 'pibic-revisado' });
  });
});

describe('describeSessionIntroVideo (painel)', () => {
  it('desligado', () => {
    expect(describeSessionIntroVideo({ introVideoEnabled: false, introVideo: null })).toEqual({ enabled: false, video: null });
  });
  it('sessão antiga mostra o nome do vídeo que o jogo já tinha', () => {
    const d = describeSessionIntroVideo({ introVideoEnabled: true, introVideo: null });
    expect(d.enabled).toBe(true);
    expect(d.video?.name).toMatch(/PIBIC/);
  });
});

describe('addBuiltinVideo (script)', () => {
  it('põe o vídeo do site na lista da conta, pelo e-mail normalizado', async () => {
    vi.mocked(prisma.researcher.findUnique).mockResolvedValue({ id: RES, email: 'luiza@x.com' } as never);
    vi.mocked(prisma.introVideo.upsert).mockResolvedValue({ id: 'v-9', name: 'Instrução — português (PIBIC revisado)' } as never);
    const r = await addBuiltinVideo(' Luiza@X.com ');
    expect(prisma.researcher.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email: 'luiza@x.com' } }));
    expect(prisma.introVideo.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { researcherId_kind_ref: { researcherId: RES, kind: 'BUILTIN', ref: 'pibic-revisado' } },
      update: {},
    }));
    expect(r.videoId).toBe('v-9');
  });
  it('recusa chave desconhecida e conta inexistente', async () => {
    await expect(addBuiltinVideo('a@b.com', 'outro')).rejects.toThrow('desconhecido');
    vi.mocked(prisma.researcher.findUnique).mockResolvedValue(null as never);
    await expect(addBuiltinVideo('a@b.com')).rejects.toThrow('não encontrada');
  });
});
