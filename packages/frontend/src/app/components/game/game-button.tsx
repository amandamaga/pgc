import { ButtonHTMLAttributes, CSSProperties } from "react";
import { cn } from "../../lib/utils";

// Botão único do jogo da criança (design system, 27/11).
//
// Linha semiflat: cor chapada e um "degrau" embaixo que significa "aperte
// aqui". O botão segue a metáfora de um botão físico:
//   idle    — disponível: degrau de 5 px; afunda ao apertar (classe duo-btn)
//   chosen  — escolhido: sem degrau (2 px), alinhado aos outros botões; a
//             escolha aparece pelo selo com o nome
//   faded   — ficou fora da jogada: plano e apagado
//   flat    — não se aperta mais, mas continua informando (ex.: a escolha da
//             dupla depois da resposta): plano, cor cheia
//   dimmed  — ainda não liberado (ex.: "Ver a próxima história" esperando o
//             tempo do protocolo): degrau mantido, cor mais fraca
//
// As cores são fixas (decisão da equipe, 27/11) — não mudar.

export type GameButtonVariant = "green" | "blue" | "blue-dark" | "red" | "yellow" | "blue-outline";
export type GameButtonSize = "primary" | "secondary";
export type GameButtonState = "idle" | "chosen" | "faded" | "flat" | "dimmed";

const VARIANTS: Record<GameButtonVariant, { bg: string; border: string; text: string }> = {
  green:          { bg: "#58CC02", border: "#46A302", text: "#FFFFFF" }, // SIM, Próximo, Começar, Ver história
  blue:           { bg: "#1CB0F6", border: "#1899D6", text: "#FFFFFF" }, // JUSTA
  "blue-dark":    { bg: "#0069A8", border: "#005080", text: "#FFFFFF" }, // INJUSTA
  red:            { bg: "#FF4B4B", border: "#CC3939", text: "#FFFFFF" }, // NÃO
  yellow:         { bg: "#FFD900", border: "#CE9200", text: "#7A5800" }, // Ver a próxima história, Repetir história
  "blue-outline": { bg: "#E3F4FD", border: "#1CB0F6", text: "#0E7490" }, // Ver tutorial
};

// Tamanhos do guia de estilo: principal (≥64 px, texto 22) e secundário
// (≥56 px, texto 18).
const SIZES: Record<GameButtonSize, { minH: number; font: number; padY: number; padX: number }> = {
  primary:   { minH: 64, font: 22, padY: 12, padX: 24 },
  secondary: { minH: 56, font: 18, padY: 8,  padX: 22 },
};

const px = (n: number) => `${n}px`;

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  state?: GameButtonState;
  /** Unidade de medida. Na tela do jogo, passar `u` para acompanhar a escala da tela. */
  unit?: (n: number) => string;
}

export function GameButton({
  variant = "green",
  size = "primary",
  state = "idle",
  unit = px,
  className,
  style,
  children,
  disabled,
  ...props
}: GameButtonProps) {
  const c = VARIANTS[variant];
  const s = SIZES[size];
  const pressable = state === "idle" && !disabled;
  const depth = state === "idle" || state === "dimmed" ? 5 : 2;
  const opacity = state === "faded" ? 0.4 : state === "dimmed" ? 0.6 : 1;

  const look: CSSProperties = {
    backgroundColor: c.bg,
    color: c.text,
    border: `2px solid ${c.border}`,
    borderBottom: `${depth}px solid ${c.border}`,
    borderRadius: 16,
    minHeight: unit(s.minH),
    padding: `${unit(s.padY)} ${unit(s.padX)}`,
    fontSize: unit(s.font),
    opacity,
    cursor: pressable ? "pointer" : "default",
    transition: "opacity 0.2s, transform 0.1s, border-bottom-width 0.1s",
  };

  return (
    <button
      disabled={disabled}
      className={cn(
        "game-btn font-nunito font-black uppercase tracking-wide inline-flex items-center justify-center gap-2",
        pressable && "duo-btn hover:brightness-105",
        className,
      )}
      style={{ ...look, ...style }}
      {...props}
    >
      {children}
    </button>
  );
}
