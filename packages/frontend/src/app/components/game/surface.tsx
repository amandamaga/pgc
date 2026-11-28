// Superfícies do jogo da criança (design system, 27/11): Painel, Etiqueta,
// Plaquinha do jogador e Janela. Linha semiflat: superfície creme, sombra macia
// e nenhum "degrau" — o degrau é exclusivo do GameButton ("aperte aqui").
import type { CSSProperties, ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { GameIcon } from "./game-icon";
import { DIALOG_BACKDROP, DIALOG_SHADOW, MOTION, SOFT_SHADOW, SURFACE, TEXT, u } from "../../lib/game-theme";

// ── Painel ───────────────────────────────────────────────────────────────────
// Nível 1 de profundidade: cartão da história, pergunta, laterais, tela final.
export const PANEL_STYLE: CSSProperties = {
  backgroundColor: SURFACE, borderRadius: 24, boxShadow: SOFT_SHADOW,
};

export function Panel({ style, ...props }: HTMLMotionProps<"div">) {
  return <motion.div style={{ ...PANEL_STYLE, ...style }} {...props} />;
}

// ── Etiqueta ─────────────────────────────────────────────────────────────────
// Pílula de aviso. Não é botão: sem degrau (item 8 da Luiza, 26/10).
// Um tamanho só (texto 18, padding 6×16) e um tom por significado:
//   neutral — "Hora de dividir", "Dividindo..."
//   loss    — toda perda de moedas: "Você perdeu 1 moeda", "Bia perdeu 1 moeda"
//             (embaixo dos botões) e "Lucas perdeu 8 moedas" (sobre o cartão)
//   group   — "Moedas do grupo: N" (janela de ganho), no visual do placar
//   alert   — reservado (não usado no jogo hoje)
export type TagTone = "neutral" | "loss" | "group" | "alert";

const TAG_TONES: Record<TagTone, { style: CSSProperties; color: string; icon?: "loss" | "cross" | "piggy" }> = {
  neutral: { style: { backgroundColor: SURFACE }, color: TEXT },
  loss:    { style: { backgroundColor: "#FFF1EC", border: "1.5px solid #F6CFC6" }, color: "#CC0000", icon: "loss" },
  group:   { style: { backgroundColor: SURFACE, border: "2px solid #EBC75A" }, color: "#6B4200", icon: "piggy" },
  alert:   { style: { backgroundColor: "#FFF4F3", border: "2px solid #E5484D" }, color: "#B00000", icon: "cross" },
};

export function Tag({ tone = "neutral", fontSize = u(18), iconSize = 22, children, style, className = "", ...props }:
  HTMLMotionProps<"div"> & { tone?: TagTone; fontSize?: string | number; iconSize?: number; children: ReactNode }) {
  const t = TAG_TONES[tone];
  return (
    <motion.div
      className={`inline-flex items-center gap-2 rounded-full font-nunito font-black select-none ${className}`}
      style={{ padding: `${u(6)} ${u(16)}`, boxShadow: SOFT_SHADOW, color: t.color, fontSize, whiteSpace: "nowrap", ...t.style, ...style }}
      transition={MOTION.fade}
      {...props}
    >
      {t.icon && <GameIcon name={t.icon} size={iconSize} color={t.color} />}
      {children}
    </motion.div>
  );
}

// ── Plaquinha do jogador ─────────────────────────────────────────────────────
// Identidade no topo de cada lateral: "Você" em verde, a dupla em azul.
export function PlayerPlate({ name, side }: { name: string; side: "you" | "partner" }) {
  const you = side === "you";
  return (
    <span className="font-nunito font-black text-center"
      style={{
        fontSize: 16, lineHeight: 1.2, padding: "4px 10px", borderRadius: 999, maxWidth: "100%",
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        backgroundColor: you ? "#E6F4D7" : "#DDF0FC",
        color: you ? "#2F6B00" : "#0B5E99",
      }}>
      {name}
    </span>
  );
}

// ── Janela ───────────────────────────────────────────────────────────────────
// Nível 2 de profundidade: superfície creme sobre o jogo escurecido em lilás.
// Usada no ganho do grupo e no aviso de que a dupla saiu.
export function GameDialog({ children, maxWidth = u(440), zIndex = 50, testId }: {
  children: ReactNode; maxWidth?: string | number; zIndex?: number; testId?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 flex items-center justify-center px-6"
      style={{ backgroundColor: DIALOG_BACKDROP, backdropFilter: "blur(2px)", zIndex }}
      data-testid={testId}
    >
      <motion.div
        initial={{ scale: 0.88, y: 28, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={MOTION.pop}
        className="flex flex-col items-center text-center overflow-hidden"
        style={{ width: "100%", maxWidth, backgroundColor: SURFACE, borderRadius: 24, boxShadow: DIALOG_SHADOW }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

// ── Selo de ícone ────────────────────────────────────────────────────────────
// Círculo claro com um ícone do jogo no topo das telas de passagem e das
// janelas. A cor de significado fica no ícone, sobre um fundo claro da mesma
// família (nunca um círculo de cor saturada).
//   green   — conquista/pronto: troféu, "Todos prontos!", cumprimento
//   blue    — esperando a dupla
//   neutral — aviso sem culpa nem perda: erro de conexão, a dupla saiu
export type BadgeTone = "green" | "blue" | "neutral";
const BADGE_TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  green:   { bg: "#E6F4D7", fg: "#46A302" },
  blue:    { bg: "#DDF0FC", fg: "#1899D6" },
  neutral: { bg: "#ECE9F5", fg: "#545068" },
};

export function IconBadge({ icon, tone = "green", size = 96, iconColor, style, ...props }:
  HTMLMotionProps<"div"> & { icon: Parameters<typeof GameIcon>[0]["name"]; tone?: BadgeTone; size?: number | string; iconColor?: string }) {
  const t = BADGE_TONES[tone];
  const iconSize = typeof size === "number" ? Math.round(size * 0.6) : `calc(${size} * 0.6)`;
  return (
    <motion.div
      className="flex items-center justify-center rounded-full flex-shrink-0"
      style={{ width: size, height: size, backgroundColor: t.bg, ...style }}
      {...props}
    >
      <GameIcon name={icon} size={iconSize} color={iconColor ?? t.fg} />
    </motion.div>
  );
}
