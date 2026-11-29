import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { ExperimentFlowVertical } from "./experiment-flow-vertical";
import { GameIntroPage } from "./intro";
import { GameLangContext, langFromSessionLanguage, type Lang } from "../../lib/game-i18n";
import { getParticipantSessionInfo } from "../../lib/participant-api";
import { introVideoSrc } from "../../lib/intro-videos";
import { GAME_BG } from "../../lib/game-theme";

// Idioma e vídeo da sessão (F9 v2, 28/11/2026), lidos uma vez ao abrir o link.
type SessionSetup = { lang: Lang; videoSrc: string | null };

// O acesso do participante é sempre por link individual, com o token no
// fragmento da URL (#token=...) — assim ele não vai parar em log de servidor.
export function ParticipantAccessPage() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token") ?? "";
  const introKey = `intro-done:${token}`;

  // Marcado no sessionStorage para que recarregar a página no meio do
  // experimento não jogue a criança de volta para a tela de nome.
  const [started, setStarted] = useState(() => {
    try {
      return sessionStorage.getItem(introKey) === "1";
    } catch {
      return false;
    }
  });

  // Idioma e vídeo vêm da sessão, gravados no servidor: as duas crianças jogam
  // no mesmo idioma, cada uma no seu dispositivo. A consulta não marca
  // presença. Se falhar (link inválido, servidor anterior), segue em
  // português; o jogo mostra o próprio erro de acesso.
  const [setup, setSetup] = useState<SessionSetup | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setSetup(null);
    getParticipantSessionInfo(token, controller.signal)
      .then((info) => {
        if (controller.signal.aborted) return;
        setSetup({
          lang: langFromSessionLanguage(info.language),
          videoSrc: info.introVideo ? introVideoSrc(info.introVideo) ?? "" : null,
        });
        // A criança já tinha entrado no jogo (apertou COMEÇAR antes): quem
        // reabre o link — outra aba, outro navegador, outro dispositivo — volta
        // direto ao jogo, no ponto em que parou, sem passar de novo pela tela
        // de nome (28/11/2026). Quem nunca entrou vê a tela de nome e o vídeo.
        if (info.joined) setStarted(true);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setSetup({ lang: "pt", videoSrc: introVideoSrc({ builtinRef: "pibic-revisado" }) });
      });
    return () => controller.abort();
  }, [token]);

  function start() {
    try {
      sessionStorage.setItem(introKey, "1");
    } catch {
      // Sem sessionStorage o intro reaparece ao recarregar; o jogo segue igual.
    }
    setStarted(true);
  }

  // h-screen dá altura ao h-full do jogo, que antes vinha do GameLayout.
  // Enquanto o idioma não chega, só o fundo do jogo (sem texto em idioma errado).
  return (
    <GameLangContext.Provider value={setup?.lang ?? "pt"}>
      <div className="h-screen overflow-hidden">
        {!setup ? (
          <div className="h-full" style={{ background: GAME_BG }} aria-busy="true" />
        ) : started ? (
          <ExperimentFlowVertical key={token} token={token} />
        ) : (
          <GameIntroPage onStart={start} videoSrc={setup.videoSrc} />
        )}
      </div>
    </GameLangContext.Provider>
  );
}
