// Tokens visuais da tela da criança (revisão de consistência, 27/11).
// Linha de design: semiflat (Flat 2.0) — cores chapadas e profundidade só
// para comunicar hierarquia (fundo < painel < janela) e interação (o degrau
// embaixo do botão significa "aperte aqui"; nada que não se aperta tem degrau).
// Formas: painel = cantos de 24 px; botão = 16 px; etiqueta/aviso = pílula.
export const GAME_BG = "linear-gradient(180deg,#E8E5F2,#DCD7EB)";
export const SURFACE = "#FFFBF0";
export const SOFT_SHADOW = "0 1px 2px rgba(60,45,110,.08), 0 8px 22px rgba(60,45,110,.13)";
export const TEXT = "#3B3850";
export const TEXT_MUTED = "#545068";
export const DIALOG_SHADOW = "0 2px 4px rgba(40,30,70,.10), 0 18px 40px rgba(40,30,70,.28)";
export const DIALOG_BACKDROP = "rgba(40,30,70,0.45)";
// Tamanho em px multiplicado pela escala da tela do jogo (--ui).
export const u = (px: number) => `calc(${px}px * var(--ui, 1))`;

// ── Movimento (design system, 28/11) ─────────────────────────────────────────
// Poucas curvas, cada uma com um papel. O tempo do protocolo (3 s entre avisos,
// voo das moedas, "Hora de dividir") fica nas constantes da tela do jogo e não
// passa por aqui.
//   fade      — etiquetas e trocas de conteúdo dentro da tela
//   screen    — troca de etapa nas telas de passagem
//   pop       — algo novo que pede atenção: selo, janela, visto
//   celebrate — só o ganho do grupo (troféu e moedas da janela), mais elástico
//   pulse     — número que mudou (placar)
//   flash     — piscada da lateral quando o jogador perde
//   loop      — pontinhos de carregando/espera (com atraso de LOOP_STAGGER)
// O apertar do botão (0,1 s) fica no CSS (.duo-btn).
export const MOTION = {
  fade:      { duration: 0.2, ease: "easeOut" },
  screen:    { duration: 0.3, ease: "easeInOut" },
  pop:       { type: "spring", stiffness: 300, damping: 20 },
  celebrate: { type: "spring", stiffness: 240, damping: 14 },
  pulse:     { duration: 0.4, ease: "easeInOut" },
  flash:     { duration: 0.5 },
  loop:      { duration: 1.2, repeat: Infinity },
} as const;
export const LOOP_STAGGER = 0.2;
