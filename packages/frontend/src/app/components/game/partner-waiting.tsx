import { motion, AnimatePresence } from "motion/react";
import type { Lang, translations } from "../../lib/game-i18n";
import { GAME_BG, LOOP_STAGGER, MOTION } from "../../lib/game-theme";
import { IconBadge, PANEL_STYLE } from "./surface";

type GameStrings = (typeof translations)[Lang];

// Tela de espera da dupla, com dados reais. Diferente do aviso de desconexão:
// aqui o parceiro ainda NÃO chegou, o que é normal e não é motivo de alarme.
//
// Ajustes de 27/11 (H6/H7, documentação "PGC - Sistema Punição Altruísta"):
// - fundo igual ao do jogo (lavanda), para a cor não mudar entre as telas;
// - um destaque só para "pronto" (verde, no círculo grande e em "Dupla completa");
// - textos em cor escura e legível; o subtítulo é uma instrução, não um destaque;
// - você em verde e a dupla em azul, as mesmas cores dos selos dentro do jogo;
// - nomes em 14 px (antes 12 px).
export function PartnerWaiting({
  partnerName,
  partnerReady,
  t,
}: {
  partnerName: string;
  partnerReady: boolean;
  t: GameStrings;
}) {
  return (
    <div
      className="h-full flex flex-col items-center justify-center px-6 gap-6"
      style={{ background: GAME_BG }}
    >
      {/* Selo no topo, como nas outras telas de passagem: ampulheta azul
          esperando a dupla, visto verde quando os dois estão prontos. */}
      <AnimatePresence mode="wait">
        {partnerReady ? (
          <IconBadge key="ready" icon="check" tone="green"
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [1, 1.12, 1], opacity: 1 }}
            transition={MOTION.flash} />
        ) : (
          <IconBadge key="waiting" icon="hourglass" tone="blue"
            initial={{ opacity: 0 }} animate={{ opacity: 1, rotate: [0, 0, 180, 180] }}
            transition={{ rotate: { duration: 2.4, repeat: Infinity, times: [0, 0.6, 0.8, 1] } }} />
        )}
      </AnimatePresence>

      <div className="text-center space-y-1">
        <h1 className="font-nunito font-black text-[34px]" style={{ color: "#3B3850" }}>
          {partnerReady ? t.allReady : t.waitingFor(partnerName)}
        </h1>
        <p className="font-nunito font-bold text-lg" style={{ color: "#545068" }}>
          {partnerReady ? t.gameStarting : t.partnerNotReady(partnerName)}
        </p>
      </div>

      <AnimatePresence>
        {!partnerReady && (
          <motion.div key="dots" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex gap-2.5">
            {[0, 1, 2].map((i) => (
              <motion.div key={i} className="w-3 h-3 rounded-full"
                style={{ backgroundColor: "#B7AFD3" }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full max-w-xs rounded-3xl px-6 py-5"
        style={PANEL_STYLE}>
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-14 h-14 rounded-full flex items-center justify-center shadow-sm relative"
              style={{ backgroundColor: "#58CC02", border: "3px solid white" }}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <circle cx="14" cy="9" r="5" fill="white" />
                <ellipse cx="14" cy="21" rx="8" ry="6" fill="white" />
              </svg>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 flex items-center justify-center"
                style={{ backgroundColor: "#58CC02", borderColor: "white" }}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M1.5 5 L4 7.5 L8.5 2" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            <p className="font-nunito font-black text-base" style={{ color: "#3B3850" }}>{t.you}</p>
          </div>

          <div className="flex-1 flex items-center gap-1">
            {[0, 1, 2, 3].map((i) => (
              <motion.div key={i} className="flex-1 h-1 rounded-full"
                style={{ backgroundColor: partnerReady ? "#58CC02" : "#DCD7EB", transition: "background-color 0.4s ease" }}
                animate={!partnerReady ? { opacity: [0.3, 1, 0.3] } : {}}
                transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
            ))}
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <motion.div
              animate={{ backgroundColor: partnerReady ? "#1CB0F6" : "#C4BDDA" }}
              transition={MOTION.pulse}
              className="w-14 h-14 rounded-full flex items-center justify-center shadow-sm relative"
              style={{ border: "3px solid white" }}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <circle cx="14" cy="9" r="5" fill="white" />
                <ellipse cx="14" cy="21" rx="8" ry="6" fill="white" />
              </svg>
              <AnimatePresence>
                {partnerReady && (
                  <motion.div key="badge"
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    transition={MOTION.pop}
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 flex items-center justify-center"
                    style={{ backgroundColor: "#58CC02", borderColor: "white" }}>
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M1.5 5 L4 7.5 L8.5 2" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
            <p className="font-nunito font-black text-base"
              style={{ color: partnerReady ? "#3B3850" : "#5F5A75" }}>
              {partnerName}
            </p>
          </div>
        </div>

        <p className="font-nunito font-black text-base text-center mt-4"
          style={{ color: partnerReady ? "#358000" : "#5F5A75" }}>
          {partnerReady ? t.pairComplete : t.waitingConnection}
        </p>
      </div>
    </div>
  );
}
