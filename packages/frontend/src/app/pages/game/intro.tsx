import { useState, useRef } from "react";
import { useNavigate, useParams } from "react-router";
import { GameButton } from "../../components/game/game-button";
import { motion, AnimatePresence } from "motion/react";
import { useGameT } from "../../lib/game-i18n";
import { BUILTIN_VIDEO_SRC } from "../../lib/intro-videos";
import { GAME_BG, SURFACE, MOTION } from "../../lib/game-theme";
import { IconBadge, PANEL_STYLE } from "../../components/game/surface";

// Vídeo das telas de prévia (sem sessão real): o que o jogo já tinha.
const PREVIEW_VIDEO_SRC = BUILTIN_VIDEO_SRC["pibic-revisado"];

/**
 * Tela de entrada da criança: nome, depois COMEÇAR e o vídeo de instrução.
 *
 * videoSrc (F9 v2, 28/11/2026) vem da sessão:
 *   null      → sessão sem vídeo: sem o botão de ver o vídeo
 *   ""        → a sessão tem vídeo, mas não há como tocá-lo: aviso
 *   string    → endereço do vídeo da sessão
 *   undefined → telas de prévia: o vídeo que o jogo já tinha
 * Se o vídeo não abrir, a criança vê um aviso e o COMEÇAR continua
 * funcionando. Não troca por outro vídeo, que pode estar em outro idioma.
 */
export function GameIntroPage({ onStart, videoSrc }: { onStart?: () => void; videoSrc?: string | null } = {}) {
  const navigate = useNavigate();
  const { sessionId, participantId } = useParams();

  const [step, setStep] = useState<1 | 2>(1);
  const [playerName, setPlayerName] = useState("");
  const [touched, setTouched] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoAttempt, setVideoAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const T = useGameT();
  const tutorialVideoSrc = videoSrc === undefined ? PREVIEW_VIDEO_SRC : videoSrc;
  const hasTutorialVideo = tutorialVideoSrc !== null;
  const showVideoError = videoFailed || tutorialVideoSrc === "";
  const trimmed = playerName.trim();
  const isValid = trimmed.length >= 1;
  const showError = touched && !isValid;

  const handleNext = () => {
    if (!isValid) { setTouched(true); inputRef.current?.focus(); return; }
    sessionStorage.setItem("playerName", trimmed);
    setStep(2);
  };

  const handleStart = () => {
    // No fluxo real (/participant#token=) nao existe sessionId na URL — quem
    // monta a tela decide o que acontece ao comecar.
    if (onStart) {
      onStart();
      return;
    }
    if (sessionId && participantId) {
      navigate(`/session/${sessionId}/participant/${participantId}/waiting`);
    } else {
      navigate(`/game-preview/waiting`);
    }
  };

  return (
    <div className="h-full overflow-y-auto" style={{ background: GAME_BG }}>
      <div className="flex flex-col items-center justify-center min-h-full p-6">
        <div className="w-full max-w-sm">

          <AnimatePresence mode="wait">

            {/* ══ PASSO 1 — NOME ════════════════════════════════════════════ */}
            {step === 1 && (
              <motion.div
                key="screen-name"
                initial={{ opacity: 0, x: 50, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -50, scale: 0.95 }}
                transition={MOTION.screen}
                className="flex flex-col items-center gap-6"
              >
                {/* Selo de cumprimento (antes um "mascote" de robô; o jogo
                    não tem mascote). */}
                <IconBadge icon="wave" tone="green"
                  animate={{ rotate: [0, -12, 10, -6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.4 }} />

                {/* Title */}
                <div className="text-center">
                  <h1 className="font-nunito font-black text-[34px] mb-1" style={{ color: "#3B3850" }}>
                    {T.hello}
                  </h1>
                  <p className="font-nunito font-black text-2xl" style={{ color: "#545068" }}>
                    {T.whatIsYourName}
                  </p>
                </div>

                {/* Input */}
                <div className="w-full">
                  <div className="relative">
                    <input
                      ref={inputRef}
                      type="text"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      onBlur={() => setTouched(true)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleNext(); }}
                      placeholder={T.namePlaceholder}
                      maxLength={24}
                      autoComplete="off"
                      autoFocus
                      className="game-input w-full rounded-2xl border-2 px-6 py-5 font-nunito font-black text-2xl text-center outline-none transition-all duration-200 shadow-sm"
                      style={{
                        // O preenchimento e o sinal de "isto se aperta" e pertence ao
                        // botao. O campo fica claro; a borda e a mensagem carregam o estado.
                        borderColor: isValid ? "#46A302" : showError ? "#EA2B2B" : "#D3CDE5",
                        backgroundColor: SURFACE,
                        color: "#3B3850",
                      }}
                    />
                    <AnimatePresence>
                      {isValid && (
                        <motion.div
                          initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                          transition={MOTION.pop}
                          className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: "#58CC02" }}
                        >
                          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                            <path d="M3.5 9 L7.5 13 L14.5 5.5" stroke="white" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="h-7 mt-2 text-center">
                    <AnimatePresence mode="wait">
                      {showError && (
                        <motion.p key="err" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="font-nunito font-black text-base" style={{ color: "#CC0000" }}>
                          {T.writeYourName}
                        </motion.p>
                      )}
                      {isValid && (
                        <motion.p key="ok" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                          className="font-nunito font-black text-lg" style={{ color: "#2F6B00" }}>
                          {T.hiName(trimmed)}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="w-full">
                  {/* Habilitado de proposito: com disabled o onClick nunca roda, e a
                      crianca aperta o botao sem receber resposta nenhuma. */}
                  <GameButton variant="green" onClick={handleNext} className="w-full">
                    {T.next}
                  </GameButton>
                </div>
              </motion.div>
            )}

            {/* ══ PASSO 2 — TUTORIAL / COMEÇAR ══════════════════════════════ */}
            {step === 2 && (
              <motion.div
                key="screen-start"
                initial={{ opacity: 0, x: 50, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={MOTION.screen}
                className="flex flex-col items-center gap-5"
              >
                {/* Saudação com o nome. Antes havia um boneco azul genérico que a
                    criança não podia escolher (documentação de 27/11, H8). */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ ...MOTION.pop, delay: 0.05 }}
                  className="flex flex-col items-center gap-4 text-center"
                >
                  {/* Mesmo molde das telas de passagem: selo no topo e título de 34 px. */}
                  {!showVideo && <IconBadge icon="wave" tone="green" />}
                  <h1 className="font-nunito font-black text-[34px]" style={{ color: "#3B3850" }}>
                    {T.hiName(trimmed)}
                  </h1>
                </motion.div>

                {/* Video inline */}
                <AnimatePresence>
                  {showVideo && (
                    <motion.div key="video"
                      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }} transition={MOTION.screen}
                      // Vídeo maior que a coluna dos botões: até 640 px, sem passar
                      // da altura da tela (sobra lugar para o título e os botões). O padding deixa a
                      // sombra do painel aparecer (o overflow-hidden da animação a cortava).
                      className="overflow-hidden"
                      style={{ width: "min(656px, 90vw, calc((100vh - 340px) * 16 / 9 + 16px))", padding: "2px 8px 14px" }}>
                      <div className="rounded-3xl overflow-hidden"
                        style={PANEL_STYLE}>
                        <div className="p-4">
                          {showVideoError ? (
                            <div role="alert" className="aspect-video w-full rounded-2xl flex flex-col items-center justify-center gap-3 p-6 text-center"
                              style={{ border: "2px dashed #D3CDE5", backgroundColor: SURFACE }}>
                              <IconBadge icon="hourglass" tone="neutral" size={64} />
                              <p className="font-nunito font-black text-xl" style={{ color: "#3B3850" }}>{T.videoUnavailable}</p>
                              <p className="font-nunito font-bold text-base" style={{ color: "#545068" }}>{T.videoUnavailableHelp}</p>
                              {tutorialVideoSrc !== "" && (
                                <GameButton variant="blue-outline" onClick={() => { setVideoFailed(false); setVideoAttempt((n) => n + 1); }}>
                                  {T.tryVideoAgain}
                                </GameButton>
                              )}
                            </div>
                          ) : (
                            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900">
                              <video
                                key={videoAttempt}
                                src={tutorialVideoSrc ?? undefined}
                                controls
                                playsInline
                                onError={() => setVideoFailed(true)}
                                className="w-full h-full"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Buttons */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...MOTION.screen, delay: 0.2 }}
                  className="w-full space-y-3"
                >
                  <GameButton variant="green" onClick={handleStart} className="w-full">
                    {T.start}
                  </GameButton>

                  {hasTutorialVideo && (
                    <GameButton variant="blue-outline" className="w-full" onClick={() => setShowVideo((v) => !v)}>
                      {/* Botões só com texto (27/11): nenhum botão do jogo leva ícone. */}
                      {showVideo ? T.closeVideo : T.watchTutorial}
                    </GameButton>
                  )}

                  <button onClick={() => { setStep(1); setShowVideo(false); }}
                    className="w-full py-2 font-nunito font-bold text-base" style={{ color: "#545068" }}>
                    {T.back}
                  </button>
                </motion.div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
