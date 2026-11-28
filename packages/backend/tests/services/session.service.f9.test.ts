/**
 * session.service.f9.test.ts
 * F9 v2: opções da sessão na criação e edição de participante só em WAITING.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../../src/config/prisma', () => ({
  prisma: {
    session: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    sessionParticipant: { updateMany: vi.fn(), findFirst: vi.fn() },
  },
}));

import { prisma } from '../../src/config/prisma';
import { createSession, listSessions, updateParticipant } from '../../src/services/session.service';
import { SessionBootstrapError } from '../../src/services/session.drafts';

const RES = 'res-A';
const base = {
  id: 'sess-1', researcherId: RES, name: 'T', blockConditions: ['A', 'B', 'A', 'C'], status: 'WAITING',
  language: 'pt-BR', introVideoEnabled: false, introVideoId: null, introVideo: null,
};

beforeEach(() => vi.resetAllMocks());

describe('createSession com idioma e vídeo', () => {
  it('grava idioma e vídeo escolhidos', async () => {
    vi.mocked(prisma.session.create).mockResolvedValue({
      ...base, language: 'no-NO', introVideoEnabled: true, introVideoId: 'v-1',
      introVideo: { id: 'v-1', name: 'Norueguês', kind: 'BUILTIN', ref: 'pibic-revisado' },
    } as never);
    const s = await createSession(RES, 'T', ['A', 'B', 'A', 'C'], { language: 'no-NO', introVideoEnabled: true, introVideoId: 'v-1' });
    expect(prisma.session.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ language: 'no-NO', introVideoEnabled: true, introVideoId: 'v-1' }),
    }));
    expect(s.introVideo).toMatchObject({ enabled: true, video: { id: 'v-1', name: 'Norueguês' } });
    expect(s.blockSequence).toBe('A1-B2-A3-C4');
  });

  it('vídeo desligado nunca grava introVideoId', async () => {
    vi.mocked(prisma.session.create).mockResolvedValue(base as never);
    const s = await createSession(RES, 'T', ['A', 'B', 'A', 'C'], { language: 'pt-BR', introVideoEnabled: false, introVideoId: 'v-1' });
    expect(vi.mocked(prisma.session.create).mock.calls[0][0].data).toMatchObject({ introVideoEnabled: false, introVideoId: null });
    expect(s.introVideo).toEqual({ enabled: false, video: null });
  });

  it('sem opções (front anterior): pt-BR com o vídeo que o jogo já tinha', async () => {
    vi.mocked(prisma.session.create).mockResolvedValue({ ...base, introVideoEnabled: true } as never);
    await createSession(RES, 'T', ['A', 'B', 'A', 'C']);
    expect(vi.mocked(prisma.session.create).mock.calls[0][0].data).toMatchObject({
      language: 'pt-BR', introVideoEnabled: true, introVideoId: null,
    });
  });
});

describe('listSessions', () => {
  it('devolve idioma e resumo do vídeo de cada sessão', async () => {
    vi.mocked(prisma.session.findMany).mockResolvedValue([
      { ...base, language: 'no-NO' },
      { ...base, id: 'sess-old', introVideoEnabled: true },
    ] as never);
    const list = await listSessions(RES);
    expect(list[0]).toMatchObject({ language: 'no-NO', introVideo: { enabled: false, video: null } });
    expect(list[1].introVideo).toMatchObject({ enabled: true, video: { kind: 'BUILTIN' } });
    expect(list[0]).not.toHaveProperty('introVideoId', expect.anything());
  });
});

describe('updateParticipant', () => {
  it('corrige o participante enquanto a sessão está em WAITING, condicionado ao status', async () => {
    vi.mocked(prisma.session.findUnique).mockResolvedValue(base as never);
    vi.mocked(prisma.sessionParticipant.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.sessionParticipant.findFirst).mockResolvedValue({ id: 'sp-1', slot: 'P2', displayName: 'Bruno' } as never);
    const p = await updateParticipant('sess-1', RES, 'P2', { displayName: 'Bruno' });
    expect(prisma.sessionParticipant.updateMany).toHaveBeenCalledWith({
      where: { sessionId: 'sess-1', slot: 'P2', session: { researcherId: RES, status: 'WAITING' } },
      data: { displayName: 'Bruno' },
    });
    expect(p).toMatchObject({ displayName: 'Bruno' });
    const select = vi.mocked(prisma.sessionParticipant.findFirst).mock.calls[0][0]?.select as Record<string, unknown>;
    expect(select).not.toHaveProperty('accessToken');
  });

  it.each(['IN_PROGRESS', 'COMPLETED'])('recusa sessão %s sem tocar no banco', async (status) => {
    vi.mocked(prisma.session.findUnique).mockResolvedValue({ ...base, status } as never);
    await expect(updateParticipant('sess-1', RES, 'P1', { displayName: 'X' })).rejects.toThrow('já foi iniciada');
    expect(prisma.sessionParticipant.updateMany).not.toHaveBeenCalled();
  });

  it('recusa sessão de outra pesquisadora como não encontrada', async () => {
    vi.mocked(prisma.session.findUnique).mockResolvedValue({ ...base, researcherId: 'res-B' } as never);
    await expect(updateParticipant('sess-1', RES, 'P1', { displayName: 'X' })).rejects.toThrow('não encontrada');
  });

  it('sessão iniciada entre a leitura e o UPDATE: nada muda e responde "já iniciada"', async () => {
    vi.mocked(prisma.session.findUnique).mockResolvedValue(base as never);
    vi.mocked(prisma.sessionParticipant.updateMany).mockResolvedValue({ count: 0 } as never);
    vi.mocked(prisma.sessionParticipant.findFirst).mockResolvedValue({ id: 'sp-1' } as never);
    const err = await updateParticipant('sess-1', RES, 'P1', { displayName: 'X' }).catch((e) => e);
    expect(err).toBeInstanceOf(SessionBootstrapError);
    expect(err.message).toMatch('já foi iniciada');
  });

  it('participante ainda não cadastrado → não encontrado', async () => {
    vi.mocked(prisma.session.findUnique).mockResolvedValue(base as never);
    vi.mocked(prisma.sessionParticipant.updateMany).mockResolvedValue({ count: 0 } as never);
    vi.mocked(prisma.sessionParticipant.findFirst).mockResolvedValue(null as never);
    await expect(updateParticipant('sess-1', RES, 'P2', { displayName: 'X' })).rejects.toThrow('não encontrado');
  });
});
