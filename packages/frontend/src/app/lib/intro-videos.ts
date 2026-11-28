// Vídeos de instrução que já vêm no site (F9 v2, 28/11/2026).
//
// Não há vídeo padrão do sistema: cada pesquisadora escolhe um vídeo da sua
// lista ou deixa a sessão sem vídeo. Um vídeo do site só aparece na lista de
// uma conta quando a equipe o adiciona (script intro-video:builtin no backend).
// Sessões anteriores a 28/11 continuam com o vídeo que o jogo já tinha.
import pibicRevisadoSrc from "../../imports/Instru__o_do_Jogo.mp4";

export const BUILTIN_VIDEO_SRC: Record<string, string> = {
  "pibic-revisado": pibicRevisadoSrc,
};

/** Endereço para tocar um vídeo: o do bucket (envio) ou o do site (BUILTIN). */
export function introVideoSrc(video: { url?: string | null; builtinRef?: string | null; kind?: string; ref?: string } | null | undefined): string | null {
  if (!video) return null;
  if (video.url) return video.url;
  const ref = video.builtinRef ?? video.ref ?? null;
  return ref ? BUILTIN_VIDEO_SRC[ref] ?? null : null;
}
