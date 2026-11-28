/**
 * add-builtin-video.cli.ts
 * Põe o vídeo que o jogo já tinha (PIBIC revisado) na lista de vídeos de uma
 * pesquisadora, sem precisar do bucket. Rodar uma vez por conta.
 *
 *   RESEARCHER_EMAIL=luiza@exemplo.com npm run intro-video:builtin
 *
 * Idempotente: rodar de novo para a mesma conta não duplica o vídeo.
 */

import dotenv from 'dotenv';
dotenv.config();

import { addBuiltinVideo } from '../services/intro-video.service';
import { prisma } from '../config/prisma';

async function main(): Promise<void> {
  const email = process.env['RESEARCHER_EMAIL'];
  if (!email) throw new Error('Defina RESEARCHER_EMAIL.');
  const result = await addBuiltinVideo(email, process.env['BUILTIN_VIDEO_REF'] || undefined);
  console.log('Vídeo na lista da conta:');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((err: Error) => {
    console.error('Erro ao adicionar o vídeo:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
