-- =============================================================================
-- F9 v2 — Idioma da sessão e vídeo de instrução (28/11/2026)
--
-- Só acrescenta: nenhuma coluna existente muda e nenhum dado é apagado.
--   - sessions.language: idioma do jogo ('pt-BR' | 'no-NO'). Sessões
--     existentes ficam em 'pt-BR', o idioma em que foram jogadas.
--   - sessions.intro_video_enabled / intro_video_id: vídeo de instrução da
--     sessão. Sessões existentes ficam com enabled = true e sem id, o que
--     significa "o vídeo que o jogo já tinha" — o que elas mostraram.
--   - intro_videos: lista de vídeos de cada pesquisadora.
-- O backend anterior continua funcionando com o banco migrado (as colunas
-- novas têm padrão), então um rollback do serviço não exige desfazer nada.
-- =============================================================================

-- CreateEnum
CREATE TYPE "IntroVideoKind" AS ENUM ('UPLOAD', 'BUILTIN');

-- CreateTable
CREATE TABLE "intro_videos" (
    "id" TEXT NOT NULL,
    "researcher_id" TEXT NOT NULL,
    "kind" "IntroVideoKind" NOT NULL,
    "ref" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "content_type" TEXT,
    "size_bytes" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intro_videos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "intro_videos_researcher_id_kind_ref_key" ON "intro_videos"("researcher_id", "kind", "ref");

-- CreateIndex
CREATE INDEX "intro_videos_researcher_id_idx" ON "intro_videos"("researcher_id");

-- AddForeignKey
ALTER TABLE "intro_videos" ADD CONSTRAINT "intro_videos_researcher_id_fkey" FOREIGN KEY ("researcher_id") REFERENCES "researchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'pt-BR',
ADD COLUMN "intro_video_enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "intro_video_id" TEXT;

-- Idioma só pode ser um dos dois do sistema
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_language_check" CHECK ("language" IN ('pt-BR', 'no-NO'));

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_intro_video_id_fkey" FOREIGN KEY ("intro_video_id") REFERENCES "intro_videos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
