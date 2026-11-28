/**
 * intro-video.router.ts
 * Vídeos de instrução da pesquisadora autenticada (F9 v2, 28/11/2026).
 *
 *   GET  /intro-videos/config      → { uploadEnabled, maxBytes, contentTypes }
 *   GET  /intro-videos             → vídeos da conta (mais recentes primeiro)
 *   POST /intro-videos/upload-url  → { uploadUrl, objectName, contentType }
 *        body { contentType, size } — o navegador faz PUT do arquivo na uploadUrl
 *        com o mesmo Content-Type
 *   POST /intro-videos             → vídeo criado na lista
 *        body { objectName, name } — depois do PUT; o backend confere o objeto
 *
 * Erros de validação respondem 400; envio desligado (sem bucket) responde 503.
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import { researcherAuth } from './researcher-auth.middleware';
import {
  confirmUpload,
  createUploadUrl,
  getUploadConfig,
  listIntroVideos,
} from '../services/intro-video.service';

export const introVideoRouter = Router();

introVideoRouter.use(researcherAuth);

introVideoRouter.get('/config', (_req: Request, res: Response) => {
  res.status(200).json(getUploadConfig());
});

introVideoRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json(await listIntroVideos(req.researcherId!));
  } catch (err) {
    next(err);
  }
});

introVideoRouter.post('/upload-url', async (req: Request, res: Response, next: NextFunction) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const result = await createUploadUrl(req.researcherId!, {
      contentType: body['contentType'],
      size: body['size'],
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

introVideoRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const video = await confirmUpload(req.researcherId!, {
      objectName: body['objectName'],
      name: body['name'],
    });
    res.status(201).json(video);
  } catch (err) {
    next(err);
  }
});
