/**
 * session.router.f9.test.ts
 * F9 v2 (28/11/2026): idioma e vídeo de instrução na criação da sessão e
 * edição de participante (PATCH /sessions/:id/participants/:slot).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../../src/http/app';

vi.mock('../../src/config/prisma', () => ({ prisma: {} }));
vi.mock('../../src/services/session.service', () => ({
  createSession: vi.fn(), addParticipant: vi.fn(), updateParticipant: vi.fn(),
  startSession: vi.fn(), getSession: vi.fn(), listSessions: vi.fn(),
  getSessionPanel: vi.fn(), getParticipantAccess: vi.fn(), deleteSession: vi.fn(),
}));
vi.mock('../../src/services/intro-video.service', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/intro-video.service')>(
    '../../src/services/intro-video.service',
  );
  return { ...actual, assertOwnedVideo: vi.fn() };
});
vi.mock('../../src/services/export.service', () => ({ buildExportRows: vi.fn() }));
vi.mock('../../src/services/auth.service', () => ({
  login: vi.fn(), verifyToken: vi.fn(), getResearcher: vi.fn(), normalizeEmail: (e: string) => e.trim().toLowerCase(),
}));
vi.mock('../../src/services/participant.service', () => ({
  getParticipantState: vi.fn(), getParticipantSessionInfo: vi.fn(), touchParticipant: vi.fn(),
}));
vi.mock('../../src/services/response.service', () => ({
  submitJudgment: vi.fn(), submitPunishment: vi.fn(), submitAcknowledge: vi.fn(),
  markStoryShown: vi.fn(), markNextStoryAvailable: vi.fn(),
}));

import * as sessionService from '../../src/services/session.service';
import * as introVideoService from '../../src/services/intro-video.service';
import * as authService from '../../src/services/auth.service';
import { SessionBootstrapError } from '../../src/services/session.drafts';

const RES_ID = 'res-001';
const BEARER = 'Bearer valid.jwt.token';
const BLOCKS = ['A', 'B', 'A', 'C'];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authService.verifyToken).mockReturnValue(RES_ID);
  vi.mocked(sessionService.createSession).mockResolvedValue({ id: 'sess-1' } as never);
});

function post(body: object) {
  return request(app).post('/sessions').set('Authorization', BEARER).send({ name: 'X', blockConditions: BLOCKS, ...body });
}

describe('POST /sessions — idioma', () => {
  it('grava o idioma escolhido (no-NO) com vídeo desligado', async () => {
    const res = await post({ language: 'no-NO', introVideoEnabled: false });
    expect(res.status).toBe(201);
    expect(sessionService.createSession).toHaveBeenCalledWith(RES_ID, 'X', BLOCKS,
      { language: 'no-NO', introVideoEnabled: false, introVideoId: null });
  });

  it('sem language → pt-BR', async () => {
    await post({ introVideoEnabled: false });
    expect(vi.mocked(sessionService.createSession).mock.calls[0][3]).toMatchObject({ language: 'pt-BR' });
  });

  it.each(['en', 'no', 'pt', 'PT-BR', 1, null])('400 para idioma inválido: %s', async (language) => {
    const res = await post({ language, introVideoEnabled: false });
    expect(res.status).toBe(400);
    expect(sessionService.createSession).not.toHaveBeenCalled();
  });
});

describe('POST /sessions — vídeo de instrução', () => {
  it('vídeo desligado ignora introVideoId', async () => {
    await post({ language: 'pt-BR', introVideoEnabled: false, introVideoId: 'v-1' });
    expect(vi.mocked(sessionService.createSession).mock.calls[0][3]).toEqual(
      { language: 'pt-BR', introVideoEnabled: false, introVideoId: null });
    expect(introVideoService.assertOwnedVideo).not.toHaveBeenCalled();
  });

  it('vídeo ligado exige introVideoId', async () => {
    const res = await post({ language: 'pt-BR', introVideoEnabled: true });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/vídeo/);
  });

  it('vídeo ligado confere que o vídeo é da pesquisadora antes de criar', async () => {
    const res = await post({ language: 'pt-BR', introVideoEnabled: true, introVideoId: 'v-1' });
    expect(res.status).toBe(201);
    expect(introVideoService.assertOwnedVideo).toHaveBeenCalledWith(RES_ID, 'v-1');
    expect(vi.mocked(sessionService.createSession).mock.calls[0][3]).toEqual(
      { language: 'pt-BR', introVideoEnabled: true, introVideoId: 'v-1' });
  });

  it('400 quando o vídeo não é da pesquisadora (e não cria a sessão)', async () => {
    vi.mocked(introVideoService.assertOwnedVideo).mockRejectedValue(
      new introVideoService.IntroVideoError('Vídeo de instrução não encontrado.'));
    const res = await post({ language: 'pt-BR', introVideoEnabled: true, introVideoId: 'v-outra' });
    expect(res.status).toBe(400);
    expect(sessionService.createSession).not.toHaveBeenCalled();
  });

  it('400 quando introVideoEnabled não é booleano', async () => {
    const res = await post({ introVideoEnabled: 'sim' });
    expect(res.status).toBe(400);
  });

  it('só introVideoId, sem introVideoEnabled → 400', async () => {
    const res = await post({ introVideoId: 'v-1' });
    expect(res.status).toBe(400);
  });
});

describe('PATCH /sessions/:id/participants/:slot', () => {
  function patch(slot: string, body: object) {
    return request(app).patch(`/sessions/sess-1/participants/${slot}`).set('Authorization', BEARER).send(body);
  }

  it('200 corrige nome e código (com espaços aparados)', async () => {
    vi.mocked(sessionService.updateParticipant).mockResolvedValue({ id: 'sp-1', slot: 'P2', displayName: 'Bruno' } as never);
    const res = await patch('P2', { displayName: ' Bruno ', participantCode: ' G1P2 ' });
    expect(res.status).toBe(200);
    expect(sessionService.updateParticipant).toHaveBeenCalledWith('sess-1', RES_ID, 'P2',
      { displayName: 'Bruno', participantCode: 'G1P2' });
    expect(res.body).not.toHaveProperty('accessToken');
  });

  it('aceita só um dos campos', async () => {
    vi.mocked(sessionService.updateParticipant).mockResolvedValue({ id: 'sp-1' } as never);
    await patch('P1', { displayName: 'Ana' });
    expect(sessionService.updateParticipant).toHaveBeenCalledWith('sess-1', RES_ID, 'P1', { displayName: 'Ana' });
  });

  it('400 para slot inválido', async () => {
    expect((await patch('P3', { displayName: 'Ana' })).status).toBe(400);
  });

  it('400 sem nenhum campo', async () => {
    expect((await patch('P1', {})).status).toBe(400);
  });

  it.each([[{ displayName: '' }], [{ displayName: '   ' }], [{ participantCode: 5 }]])('400 para campo vazio ou inválido: %j', async (body) => {
    expect((await patch('P1', body)).status).toBe(400);
    expect(sessionService.updateParticipant).not.toHaveBeenCalled();
  });

  it('409 quando a sessão já foi iniciada', async () => {
    vi.mocked(sessionService.updateParticipant).mockRejectedValue(
      new SessionBootstrapError('Session sess-1 já foi iniciada: os participantes não podem mais ser editados.'));
    const res = await patch('P1', { displayName: 'Ana' });
    expect(res.status).toBe(409);
  });

  it('409 para código repetido na sessão (unique do banco)', async () => {
    vi.mocked(sessionService.updateParticipant).mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));
    const res = await patch('P1', { participantCode: 'G1P2' });
    expect(res.status).toBe(409);
  });

  it('404 para participante inexistente', async () => {
    vi.mocked(sessionService.updateParticipant).mockRejectedValue(
      new SessionBootstrapError('Participante P2 não encontrado na sessão sess-1.'));
    expect((await patch('P2', { displayName: 'B' })).status).toBe(404);
  });

  it('401 sem token', async () => {
    const res = await request(app).patch('/sessions/sess-1/participants/P1').send({ displayName: 'Ana' });
    expect(res.status).toBe(401);
  });
});
