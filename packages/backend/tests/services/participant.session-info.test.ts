/**
 * participant.session-info.test.ts
 * Idioma e vídeo da sessão para a criança (F9 v2): rota de entrada sem
 * presença e estado do jogo com language/introVideo.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../../src/config/prisma', () => ({
  prisma: {
    sessionParticipant: { findUnique: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
    attempt: { findFirst: vi.fn() },
  },
}));

import { prisma } from '../../src/config/prisma';
import { getParticipantSessionInfo, getParticipantState } from '../../src/services/participant.service';
import { setVideoStorageForTests } from '../../src/services/intro-video.service';

const session = (over: object = {}) => ({
  id: 'sess-1', name: 'T', status: 'WAITING', language: 'no-NO', introVideoEnabled: true,
  introVideo: { kind: 'BUILTIN', ref: 'pibic-revisado' }, ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  setVideoStorageForTests(undefined);
});

describe('getParticipantSessionInfo', () => {
  it('devolve idioma e vídeo sem marcar presença', async () => {
    vi.mocked(prisma.sessionParticipant.findUnique).mockResolvedValue({ joinedAt: null, session: session() } as never);
    const info = await getParticipantSessionInfo('tok');
    expect(info).toEqual({ language: 'no-NO', introVideo: { kind: 'BUILTIN', ref: 'pibic-revisado' }, status: 'WAITING', joined: false });
    expect(prisma.sessionParticipant.update).not.toHaveBeenCalled();
  });

  it('informa se a criança já entrou no jogo (volta direto, sem a tela de nome)', async () => {
    vi.mocked(prisma.sessionParticipant.findUnique).mockResolvedValue({ joinedAt: new Date(), session: session({ status: 'IN_PROGRESS' }) } as never);
    const info = await getParticipantSessionInfo('tok');
    expect(info.status).toBe('IN_PROGRESS');
    expect(info.joined).toBe(true);
  });

  it('sessão sem vídeo → introVideo null', async () => {
    vi.mocked(prisma.sessionParticipant.findUnique).mockResolvedValue({ session: session({ introVideoEnabled: false }) } as never);
    expect((await getParticipantSessionInfo('tok')).introVideo).toBeNull();
  });

  it('token inválido', async () => {
    vi.mocked(prisma.sessionParticipant.findUnique).mockResolvedValue(null as never);
    await expect(getParticipantSessionInfo('x')).rejects.toThrow('Token inválido');
  });
});

describe('getParticipantState', () => {
  it('inclui idioma e vídeo da sessão', async () => {
    vi.mocked(prisma.sessionParticipant.findUnique).mockResolvedValue({
      id: 'sp-1', sessionId: 'sess-1', slot: 'P1', displayName: 'Ana', participantCode: 'G1P1',
      joinedAt: null, lastSeenAt: null, createdAt: new Date(), session: session({ language: 'pt-BR', introVideoEnabled: false, introVideo: null }),
    } as never);
    vi.mocked(prisma.sessionParticipant.update).mockResolvedValue(undefined as never);
    vi.mocked(prisma.sessionParticipant.findFirst).mockResolvedValue(null as never);
    vi.mocked(prisma.attempt.findFirst).mockResolvedValue(null as never);
    const state = await getParticipantState('tok');
    expect(state.session).toEqual({ id: 'sess-1', name: 'T', status: 'WAITING', language: 'pt-BR', introVideo: null });
  });
});
