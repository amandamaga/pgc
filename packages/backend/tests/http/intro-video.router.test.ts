/**
 * intro-video.router.test.ts
 * Rotas dos vídeos de instrução (F9 v2) e GET /participant/session-info.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../../src/http/app';

vi.mock('../../src/config/prisma', () => ({ prisma: {} }));
vi.mock('../../src/services/intro-video.service', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/intro-video.service')>(
    '../../src/services/intro-video.service',
  );
  return {
    ...actual,
    getUploadConfig: vi.fn(), listIntroVideos: vi.fn(), createUploadUrl: vi.fn(), confirmUpload: vi.fn(),
  };
});
vi.mock('../../src/services/auth.service', () => ({
  login: vi.fn(), verifyToken: vi.fn(), getResearcher: vi.fn(), normalizeEmail: (e: string) => e,
}));
vi.mock('../../src/services/participant.service', () => ({
  getParticipantState: vi.fn(), getParticipantSessionInfo: vi.fn(), touchParticipant: vi.fn(),
}));

import * as videos from '../../src/services/intro-video.service';
import * as authService from '../../src/services/auth.service';
import * as participantService from '../../src/services/participant.service';
import { SessionBootstrapError } from '../../src/services/session.drafts';

const BEARER = 'Bearer jwt';

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authService.verifyToken).mockReturnValue('res-A');
});

describe('/intro-videos', () => {
  it('401 sem token', async () => {
    expect((await request(app).get('/intro-videos')).status).toBe(401);
    expect((await request(app).post('/intro-videos/upload-url').send({})).status).toBe(401);
  });

  it('GET /config', async () => {
    vi.mocked(videos.getUploadConfig).mockReturnValue({ uploadEnabled: false, maxBytes: 1, contentTypes: [] });
    const res = await request(app).get('/intro-videos/config').set('Authorization', BEARER);
    expect(res.status).toBe(200);
    expect(res.body.uploadEnabled).toBe(false);
  });

  it('GET / lista os vídeos da pesquisadora do JWT', async () => {
    vi.mocked(videos.listIntroVideos).mockResolvedValue([{ id: 'v-1' }] as never);
    const res = await request(app).get('/intro-videos').set('Authorization', BEARER);
    expect(res.status).toBe(200);
    expect(videos.listIntroVideos).toHaveBeenCalledWith('res-A');
  });

  it('POST /upload-url repassa tipo e tamanho', async () => {
    vi.mocked(videos.createUploadUrl).mockResolvedValue({ uploadUrl: 'u', objectName: 'o', contentType: 'video/mp4' });
    const res = await request(app).post('/intro-videos/upload-url').set('Authorization', BEARER)
      .send({ contentType: 'video/mp4', size: 10, researcherId: 'res-MAL' });
    expect(res.status).toBe(200);
    expect(videos.createUploadUrl).toHaveBeenCalledWith('res-A', { contentType: 'video/mp4', size: 10 });
  });

  it('erros de validação → 400; envio desligado → 503', async () => {
    vi.mocked(videos.createUploadUrl).mockRejectedValueOnce(new videos.IntroVideoError('Tipo não aceito. Envie .mp4 ou .webm.'));
    let res = await request(app).post('/intro-videos/upload-url').set('Authorization', BEARER).send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch('Tipo não aceito');
    vi.mocked(videos.createUploadUrl).mockRejectedValueOnce(new videos.IntroVideoError('Envio de arquivo indisponível no momento.', 503));
    res = await request(app).post('/intro-videos/upload-url').set('Authorization', BEARER).send({});
    expect(res.status).toBe(503);
  });

  it('POST / confirma o envio', async () => {
    vi.mocked(videos.confirmUpload).mockResolvedValue({ id: 'v-1' } as never);
    const res = await request(app).post('/intro-videos').set('Authorization', BEARER).send({ objectName: 'o', name: 'N' });
    expect(res.status).toBe(201);
    expect(videos.confirmUpload).toHaveBeenCalledWith('res-A', { objectName: 'o', name: 'N' });
  });
});

describe('GET /participant/session-info', () => {
  it('200 com idioma e vídeo', async () => {
    vi.mocked(participantService.getParticipantSessionInfo).mockResolvedValue({ language: 'no-NO', introVideo: null, status: 'WAITING', joined: false });
    const res = await request(app).get('/participant/session-info').set('Authorization', 'Bearer tok');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ language: 'no-NO', introVideo: null, status: 'WAITING', joined: false });
    expect(participantService.getParticipantSessionInfo).toHaveBeenCalledWith('tok');
  });
  it('401 com token inválido', async () => {
    vi.mocked(participantService.getParticipantSessionInfo).mockRejectedValue(new SessionBootstrapError('Token inválido ou participante não encontrado.'));
    expect((await request(app).get('/participant/session-info').set('Authorization', 'Bearer x')).status).toBe(401);
  });
});
