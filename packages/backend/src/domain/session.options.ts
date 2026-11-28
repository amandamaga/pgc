/**
 * session.options.ts
 * Opções da sessão escolhidas na criação, além dos blocos (F9 v2, 28/11/2026).
 */

/** Idiomas do jogo da criança. A sessão guarda um deles, fixo. */
export const SESSION_LANGUAGES = ['pt-BR', 'no-NO'] as const;
export type SessionLanguage = typeof SESSION_LANGUAGES[number];

/** Idioma das sessões criadas sem idioma (front anterior) e das antigas. */
export const DEFAULT_SESSION_LANGUAGE: SessionLanguage = 'pt-BR';

export function isSessionLanguage(value: unknown): value is SessionLanguage {
  return typeof value === 'string' && (SESSION_LANGUAGES as readonly string[]).includes(value);
}

/**
 * Vídeo de instrução da sessão, como a criança o recebe.
 *   null                         → sessão sem vídeo (sem botão VER TUTORIAL)
 *   { kind: 'BUILTIN', ref }     → vídeo que vem no site (o front conhece a chave)
 *   { kind: 'UPLOAD', url }      → arquivo enviado pela pesquisadora (URL pública)
 */
export type SessionIntroVideoView =
  | { kind: 'BUILTIN'; ref: string }
  | { kind: 'UPLOAD'; url: string }
  | null;

/** Chave do vídeo que o jogo já tinha antes da F9 (PIBIC revisado, 17/11). */
export const LEGACY_BUILTIN_VIDEO_REF = 'pibic-revisado';

/** Vídeos que vêm no site e podem entrar na lista de uma conta por script. */
export const BUILTIN_VIDEOS: Record<string, string> = {
  [LEGACY_BUILTIN_VIDEO_REF]: 'Instrução — português (PIBIC revisado)',
};
