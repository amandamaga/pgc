import { useState, useEffect, useRef } from "react";
import { translations, PARTICIPANT_LANG } from "../../lib/game-i18n";
import { characterImage } from "../../lib/character-images";
import { stimulusLayout } from "../../lib/character-layout";
import { GameButton, type GameButtonVariant, type GameButtonState } from "../../components/game/game-button";
import { PartnerWaiting } from "../../components/game/partner-waiting";
import { PiggyBankCounter } from "../../components/game/piggy-bank-counter";
import { GameIcon } from "../../components/game/game-icon";
import { Coin } from "../../components/game/coin";
import { motion, AnimatePresence } from "motion/react";
import { useGameSounds } from "../../hooks/use-game-sounds";
import { useParticipantState } from "../../hooks/use-participant-state";
import { AUTO_SCREEN_MS } from "../../lib/game-timing";
import { GAME_BG, LOOP_STAGGER, MOTION, SURFACE, u } from "../../lib/game-theme";
import { GameDialog, IconBadge, PANEL_STYLE, PlayerPlate, Tag } from "../../components/game/surface";

/** Intervalo da nova tentativa automática na tela de erro (H5). */
const ERROR_AUTO_RETRY_MS = 5000;

const SIDEBAR_W = 120;

// Janela de tolerância para considerar o parceiro desconectado. Com o heartbeat
// em todas as telas (HEARTBEAT_INTERVAL_MS = 10 s), secondsSinceSeen não passa
// de ~10 s enquanto o parceiro está com o jogo aberto. O valor ainda é o antigo
// (75 s) de propósito: só deve cair para ~45 s depois que este front, com o
// heartbeat, estiver no ar e testado com dois navegadores.
const PARTNER_DISCONNECT_THRESHOLD_SECONDS = 75;

// Aviso de desconexão do parceiro. Proposta de texto (F2) — confirmar com a
// Luiza. Antes: "{nome} pode ter se desconectado" / "Sem notícias há um tempo.
// Isso volta sozinho assim que a conexão for reestabelecida."
const partnerAwayTitle = (name: string) => `Esperando ${name} voltar`;
const partnerAwayBody = (name: string) =>
  `Parece que ${name} saiu do jogo. Quando voltar, o jogo continua sozinho. Se demorar, chame a pesquisadora.`;

// "1 moedas" aparecia em toda punicao simples; a crianca le esse texto varias
// dezenas de vezes por sessao, entao vale concordar o plural.
const moedas = (n: number) => (n === 1 ? "1 moeda" : `${n} moedas`);

// A pergunta ja diz "voce daria 1 das suas moedas": a confirmacao na hora do
// clique usa o mesmo numero. O valor definitivo vem do servidor no resultado.
const PUNISH_COST_TO_SELF = 1;

// Maior numero de moedas que uma pilha precisa mostrar: no passo "hora de
// dividir" um dos personagens segura o endowment inteiro (ate 32).
const PILE_MAX_DOTS = 32;

// ── Fila de avisos do resultado (itens 4 e 5 da Luiza, 26/10) ───────────────
// Os avisos de uma história entram UM DE CADA VEZ, nesta ordem:
//   own     "Você perdeu 1 moeda"            som "Perdeu" (no clique do SIM)
//   partner "{parceiro} perdeu 1 moeda"      som "Perdeu"
//   bubble  balão "X perdeu N moedas"        sem som (decisão da Amanda, 29/10)
//   end     "Vocês ganharam moedas" + som "Ganhou", ou só o botão
//           "Ver a próxima história" quando a dupla não ganhou moedas
// Cada aviso só entra depois que o anterior ficou NOTICE_GAP_MS na tela,
// contando também o "Você perdeu" mostrado no clique. Nada sai da tela até o
// fim: a janela de ganho abre por cima. Sem nenhuma perda, "end" vem na hora.
// Antes: linhas juntas (0,5 s de intervalo), 3 s por linha e o som "Ganhou"
// 400 ms depois do resultado, antes da janela aparecer.
const NOTICE_GAP_MS = AUTO_SCREEN_MS;
type NoticeKey = "own" | "partner" | "bubble" | "end";
// Sinal de presenca chega a cada ~1 s nas telas de espera e a cada 10 s
// (heartbeat) nas demais: 20 s de folga significa "esta aqui agora".
const PARTNER_PRESENT_THRESHOLD_SECONDS = 20;

// Prelúdio local de cada história: só animação, nada disso vai para o servidor.
// O servidor decide o que perguntar; estes passos decidem quando mostrar.
type Prelude = "intro" | "dividing" | "transferring" | "divided" | "ready";

// ── Ritmo da historia ─────────────────────────────────────────────────────────
// Todos os tempos automaticos do ensaio derivam de AUTO_SCREEN_MS
// (lib/game-timing.ts, 3 s na F2). O publico tem 8-11 anos e nao controla o
// avanco destas etapas: cada uma fica o mesmo tempo na tela.
//
// Tempo que "Hora de Dividir" fica na tela antes das moedas sairem: a crianca
// precisa ler o aviso, mas nao precisa clicar em nada para a divisao acontecer.
const DIVIDE_CUE_MS = AUTO_SCREEN_MS;
// Etapa das moedas voando. O voo ocupa a etapa: cada moeda leva COIN_FLIGHT_MS
// e as saidas se espalham por COIN_FLIGHT_SPREAD_MS, terminando com uma folga
// antes da proxima etapa, independente de quantas moedas o distribuidor passou.
const COIN_TRANSFER_MS = AUTO_SCREEN_MS;
const COIN_LANDING_SLACK_MS = 250;
const COIN_FLIGHT_MS = Math.min(1000, Math.round(COIN_TRANSFER_MS * 0.4));
const COIN_FLIGHT_SPREAD_MS = Math.max(0, COIN_TRANSFER_MS - COIN_FLIGHT_MS - COIN_LANDING_SLACK_MS);
// Pausa com a divisao ja feita ("Moedas distribuidas..."), antes da primeira
// pergunta: e o momento em que a crianca compara as duas pilhas.
const DIVIDED_HOLD_MS = AUTO_SCREEN_MS;

// ── Escala da tela (F2: prioridade para notebook) ───────────────────────────
// Os tamanhos abaixo (retratos, textos, botões) foram desenhados para um
// notebook de 1280×600 úteis (1280×720 com a barra do navegador). Em telas maiores tudo cresce junto, na mesma
// proporção, até UI_SCALE_MAX; em telas menores encolhe um pouco, até
// UI_SCALE_MIN. A altura é o que mais limita (o estado mais alto — punição com
// duas linhas de perda — ocupa ~93% de 600 px), a largura só entra em telas
// estreitas. Os componentes leem a escala via CSS (--ui) com u(px).
const UI_REF_HEIGHT = 600;
const UI_REF_WIDTH = 1100;
const UI_SCALE_MIN = 0.92;
const UI_SCALE_MAX = 1.4;
const NUMBER_COLOR = "#3B3850";

function computeUiScale(): number {
  if (typeof window === "undefined") return 1;
  const s = Math.min(window.innerHeight / UI_REF_HEIGHT, window.innerWidth / UI_REF_WIDTH);
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, s));
}
function useUiScale(): number {
  const [scale, setScale] = useState(computeUiScale);
  useEffect(() => {
    const onResize = () => setScale(computeUiScale());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return scale;
}
// Altura reservada para a área de ação (pergunta, botões, avisos), igual à do
// estado mais alto: pergunta + botões + duas linhas de perda. Com a altura fixa,
// o bloco dos personagens não muda de lugar quando a tela troca de estado.
const ACTION_AREA_MIN_H = 240;

// Pares fora da tabela de disposição: avisa uma vez por par, não a cada render.
const warnedUnknownPairs = new Set<string>();
function warnUnknownPair(distributor: string, receptor: string) {
  const key = `${distributor}|${receptor}`;
  if (warnedUnknownPairs.has(key)) return;
  warnedUnknownPairs.add(key);
  console.warn(`[layout] par não reconhecido: ${distributor} / ${receptor}; quem divide fica à esquerda.`);
}

// ── Coin dot ──────────────────────────────────────────────────────────────────
function CoinDot({ size = 8 }: { size?: number }) {
  return <Coin size={size} />;
}

// ── Coin dot grid (4-col) ─────────────────────────────────────────────────────
function CoinDotGrid({ count, maxDots = 12, dotSize = 7, cols = 4, gap = 2 }: {
  count: number; maxDots?: number; dotSize?: number; cols?: number; gap?: number;
}) {
  const active = Math.min(count, maxDots);
  if (active <= 0) return null;
  // Desenha so os pontos que existem. Com placeholders invisiveis ocupando as
  // celulas, uma pilha de 3 moedas ficava encostada a esquerda de um bloco
  // largo e vazio, deslocada do personagem a que pertence.
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${Math.min(cols, active)}, ${dotSize}px)`,
        gap,
        justifyContent: "center",
      }}
    >
      {Array.from({ length: active }, (_, i) => (
        <CoinDot key={i} size={dotSize} />
      ))}
    </div>
  );
}

// ── Sidebar coins ─────────────────────────────────────────────────────────────
// Pilha individual de cada criança. Cada uma começa com 80 moedas e só perde
// (experiment.rules.ts: p1Coins/p2Coins só diminuem), então 80 é o máximo.
//
// Item 12 da Luiza (26/10): a pilha fica apoiada EMBAIXO e o espaço vazio
// cresce no topo, logo abaixo da faixa amarela. Número, "moedas" e nome ficam
// sempre no mesmo lugar, e no mesmo lugar dos dois lados, o jogo inteiro.
// Antes a pilha ficava no topo e o número subia conforme ela encolhia.
//
// Tamanho da bolinha (decisão da Amanda, 29/10): o maior que deixa as 80
// caberem na altura disponível, até SIDEBAR_DOT_MAX (o tamanho de antes).
// Calculado sempre para as 80, nunca para o saldo atual: o tamanho não muda
// enquanto a pilha encolhe, só se a janela mudar de altura. Os dois lados têm a
// mesma altura, então chegam ao mesmo tamanho.
const SIDEBAR_MAX_COINS = 80;
const SIDEBAR_COLS = 4;
const SIDEBAR_DOT_MAX = 16;
const SIDEBAR_DOT_MIN = 6;
// Espaço entre bolinhas proporcional ao tamanho delas (4 px com 16 px).
const sidebarGap = (dot: number) => Math.max(2, Math.round(dot / 4));

function fitSidebarDot(availableHeight: number): number {
  const rows = Math.ceil(SIDEBAR_MAX_COINS / SIDEBAR_COLS);
  for (let dot = SIDEBAR_DOT_MAX; dot > SIDEBAR_DOT_MIN; dot--) {
    if (rows * dot + (rows - 1) * sidebarGap(dot) <= availableHeight) return dot;
  }
  return SIDEBAR_DOT_MIN;
}

function SidebarCoins({ count, label, flash = false, align = "left" }: {
  count: number; label: string; flash?: boolean; align?: "left" | "right";
}) {
  // Altura livre para a pilha: tudo o que sobra na barra acima do número.
  const pileAreaRef = useRef<HTMLDivElement>(null);
  const [dot, setDot] = useState(SIDEBAR_DOT_MAX);
  useEffect(() => {
    const el = pileAreaRef.current;
    if (!el) return;
    const measure = () => setDot(fitSidebarDot(el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      className="flex flex-col items-center px-2 pt-4 pb-4 overflow-hidden"
      data-testid={`sidebar-${align}`}
      style={{
        // painel de 104 px: a pilha de 4 colunas (76 px com bolinha de 16 px) cabe inteira
        width: SIDEBAR_W - 16, flexShrink: 0, margin: "24px 8px 16px",
        ...PANEL_STYLE,
      }}
      animate={flash ? { backgroundColor: ["#FFFBF0", "#FFE1DE", "#FFFBF0"] } : {}}
      transition={MOTION.flash}
    >
      {/* PROPOSTA 2: plaquinha do jogador no topo (identidade antes do número) */}
      <div className="w-full flex justify-center flex-shrink-0 pb-3">
        <PlayerPlate name={label} side={align === "left" ? "you" : "partner"} />
      </div>
      {/* Área da pilha: ocupa todo o espaço livre e encosta a pilha embaixo. */}
      <div ref={pileAreaRef} className="flex-1 min-h-0 w-full flex flex-col items-center justify-end overflow-hidden">
        {/* scaleY(-1) vira a grade de cabeça para baixo: a última moeda desenhada
            fica no TOPO, então gastar uma moeda esvazia a pilha de cima para
            baixo, como a retirada física (item 6 da Luiza, 07/10). As bolinhas
            são círculos, então o espelhamento não muda o desenho de cada uma. */}
        <div aria-hidden data-testid={`sidebar-pile-${align}`} style={{ transform: "scaleY(-1)" }}>
          <CoinDotGrid count={count} maxDots={SIDEBAR_MAX_COINS} dotSize={dot} cols={SIDEBAR_COLS} gap={sidebarGap(dot)} />
        </div>
      </div>
      {/* Número e rótulos com altura fixa: não se mexem quando a pilha muda. */}
      <div className="flex flex-col items-center flex-shrink-0 pt-3" style={{ gap: 6 }}>
        <span className="font-nunito font-black" data-testid={`sidebar-count-${align}`}
          style={{ fontSize: 32, color: NUMBER_COLOR, lineHeight: 1 }}>
          {count}
        </span>
        {/* "moedas" por extenso embaixo das pilhas individuais (item 1). */}
        <span className="font-nunito font-bold" style={{ fontSize: 16, color: "#545068", lineHeight: 1.25 }}>
          {count === 1 ? "moeda" : "moedas"}
        </span>
        {/* PROPOSTA 2: o nome subiu para a plaquinha do topo */}
        <span hidden className="font-nunito font-black text-center"
          style={{
            fontSize: 16, color: "#3B3850", lineHeight: 1.25,
            height: "2.5em", overflow: "hidden", overflowWrap: "anywhere",
            display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
          }}>
          {label}
        </span>
      </div>
    </motion.div>
  );
}

// ── Character circle ──────────────────────────────────────────────────────────
function CharacterCircle({ name, size = 44, isDistributor = false }: {
  name: string; size?: number; isDistributor?: boolean;
}) {
  const src = characterImage(name);
  // Amarelo para quem divide, azul para quem recebe — o papel deixa de depender
  // so da seta, como pede a especificacao do protocolo.
  const borderColor = isDistributor ? "#FFC800" : "#1CB0F6";
  return (
    <div
      className="flex items-center justify-center flex-shrink-0"
      style={{
        width: size, height: size, borderRadius: "50%", overflow: "hidden",
        backgroundColor: src ? "#FFFFFF" : "#1CB0F6",
        border: `3px solid ${borderColor}`,
      }}
    >
      {src ? (
        // alt vazio de proposito: o nome ja aparece como texto logo abaixo.
        <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <span className="font-nunito font-black text-white text-center px-1" style={{ fontSize: size >= 50 ? 11 : 9, lineHeight: 1 }}>
          {name}
        </span>
      )}
    </div>
  );
}

// ── Seta da divisão ──────────────────────────────────────────────────────────
function DivisionArrow({ px, dir }: { px: (n: number) => number; dir: "right" | "left" }) {
  return (
    <svg width={px(22)} height={px(10)} viewBox="0 0 22 10" fill="none"
      data-testid="distribution-arrow" data-direction={dir}
      style={{ transform: dir === "left" ? "scaleX(-1)" : undefined, display: "block" }}>
      <path d="M1 5 L21 5 M15 1.5 L21 5 L15 8.5" stroke="#7A7494" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Character block ───────────────────────────────────────────────────────────
function CharacterBlock({
  nameA, nameB, coinA, coinB, distributorIsA, circleSize = 44,
  transferring = false, transferCount = 0, maxA, maxB, lossCaption = null,
}: {
  nameA: string; nameB: string; coinA: number; coinB: number;
  distributorIsA: boolean; circleSize?: number;
  transferring?: boolean; transferCount?: number;
  /** Maior quantidade que cada pilha terá nesta história. Fixa o número de
      colunas e a base da pilha, para ela só perder (ou ganhar) moedas pelo topo. */
  maxA?: number; maxB?: number;
  /** Frase do Cartão 4 ("Lucas perdeu 8 moedas"), ou null. */
  lossCaption?: string | null;
}) {
  // Tudo no bloco escala a partir do retrato: mudar circleSize redimensiona
  // moedas, numeros, nomes e seta juntos, sem numeros magicos espalhados.
  const k = circleSize / 44;
  const px = (n: number) => Math.round(n * k);

  // A pilha e sempre de 2 colunas, mas so enquanto couber ao lado do retrato.
  // Com 18 moedas em 2 colunas seriam 9 fileiras, mais altas que o personagem, e
  // a pilha vazava o cartao por cima do nome. A partir dai ela ganha colunas em
  // vez de altura: a altura fica travada na do retrato e a largura cresce para o
  // centro, onde ha espaco sobrando.
  const pileDot = px(5);
  const pileGap = px(2);
  const pileMaxRows = Math.max(2, Math.floor((circleSize + pileGap) / (pileDot + pileGap)));
  // Teto de 5 colunas: com 6 a pilha do endowment cheio (32) passaria do vao ate
  // a seta. Em 5 ela ganha uma fileira a mais que o retrato, o que o padding do
  // cartao absorve.
  const pileCols = (n: number) =>
    Math.min(5, Math.max(2, Math.ceil(Math.min(n, PILE_MAX_DOTS) / pileMaxRows)));

  // Vao entre cada retrato e a seta. A pilha nasce px(8) depois do retrato e
  // cresce para o centro; com o endowment cheio (32) ela encostava na seta
  // (bug B2, 24/11). O vao passa a caber a maior pilha possivel mais uma folga
  // de px(6). E calculado pelo PILE_MAX_DOTS, e nao pela historia, para o cartao
  // nao mudar de largura de uma historia para outra.
  const widestPileCols = pileCols(PILE_MAX_DOTS);
  const widestPile = widestPileCols * pileDot + (widestPileCols - 1) * pileGap;
  const rowGap = Math.max(px(42), px(8) + widestPile + px(6));

  // As pilhas esvaziam sempre de cima para baixo, como as das laterais (item 6
  // da Luiza, 07/10). Para isso cada pilha tem, na história inteira, o mesmo
  // número de colunas e a mesma base: uma caixa do tamanho da pilha mais cheia
  // que ela vai ter, centralizada no retrato, com as moedas apoiadas embaixo.
  // A grade é virada (scaleY(-1)), então a fileira incompleta fica no topo e
  // quem perde moedas perde as de cima. Antes as colunas mudavam com a
  // quantidade e a pilha inteira se rearrumava.
  const dims = (n: number) => {
    const m = Math.max(1, Math.min(n, PILE_MAX_DOTS));
    const cols = pileCols(m);
    const rows = Math.ceil(m / cols);
    return { cols, w: cols * pileDot + (cols - 1) * pileGap, h: rows * pileDot + (rows - 1) * pileGap };
  };
  const boxA = dims(Math.max(maxA ?? coinA, coinA));
  const boxB = dims(Math.max(maxB ?? coinB, coinB));
  // As duas pilhas dividem a mesma base: a caixa tem a altura da mais alta das
  // duas, centralizada no retrato, então as moedas dos dois lados ficam
  // apoiadas na mesma linha.
  const boxH = Math.max(boxA.h, boxB.h);
  const gridH = (n: number, cols: number) => {
    const m = Math.min(n, PILE_MAX_DOTS);
    if (m <= 0) return 0;
    const rows = Math.ceil(m / Math.min(cols, m));
    return rows * pileDot + (rows - 1) * pileGap;
  };

  // O voo das moedas e medido do DOM em vez de calculado a mao: assim ele
  // continua certo se o tamanho do retrato, a pilha ou o espacamento mudarem.
  const rowRef = useRef<HTMLDivElement>(null);
  const pileARef = useRef<HTMLDivElement>(null);
  const pileBRef = useRef<HTMLDivElement>(null);
  const [flight, setFlight] = useState<{ x0: number; y0: number; x1: number; y1: number }[]>([]);

  useEffect(() => {
    if (!transferring || transferCount <= 0) { setFlight([]); return; }
    // Saem da pilha de quem divide e pousam na de quem recebe, seja qual for o
    // lado de cada um no cartão.
    const row = rowRef.current;
    const from = distributorIsA ? pileARef.current : pileBRef.current;
    const to = distributorIsA ? pileBRef.current : pileARef.current;
    if (!row || !from || !to) return;

    const r = row.getBoundingClientRect();
    const rf = from.getBoundingClientRect();
    const rt = to.getBoundingClientRect();

    const dot = pileDot, gap = pileGap;
    const n = Math.min(transferCount, PILE_MAX_DOTS);
    // Mesmas colunas e mesma base que a pilha de destino vai desenhar: as
    // moedas pousam de baixo para cima, na ordem da grade virada.
    const destCols = (distributorIsA ? boxB : boxA).cols;
    const cols = Math.min(destCols, n);
    // As duas pilhas encostam no lado do retrato. A da direita é espelhada
    // também na horizontal, então a fileira incompleta fica junto do retrato
    // nos dois lados e a moeda 0 é a do canto de baixo, junto do retrato.
    const xOf = (c: number) => distributorIsA
      ? rt.right - r.left - (c + 1) * dot - c * gap
      : rt.left - r.left + c * (dot + gap);
    const destBottom = rt.bottom - r.top;
    // Saem do topo da pilha de quem divide.
    const fromCount = distributorIsA ? coinA : coinB;
    const fromCols = (distributorIsA ? boxA : boxB).cols;
    const fromCx = rf.left - r.left + rf.width / 2 - dot / 2;
    const fromCy = rf.bottom - r.top - gridH(fromCount, fromCols) - dot;

    setFlight(Array.from({ length: n }, (_, i) => ({
      x0: fromCx, y0: fromCy,
      x1: xOf(i % cols),
      y1: destBottom - Math.floor(i / cols) * (dot + gap) - dot,
    })));
  }, [transferring, transferCount, circleSize, distributorIsA]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col items-stretch w-full" style={{ gap: px(6) }}>
      {/* O cartão ocupa a largura da coluna (a mesma da pergunta e dos botões,
          27/11): os personagens vão para as pontas e os vãos crescem, mas nunca
          ficam menores que rowGap, que cabe a maior pilha possível (bug B2). */}
      <div ref={rowRef} className="flex items-start w-full" style={{ position: "relative" }}>
        {/* A frase do Cartão 4 (Projeto4: "[D] perdeu [x] moeda(s)"), centralizada
            no cartão, abaixo da seta, na linha dos nomes. Nunca encosta nas
            pilhas: desce o que for preciso para ficar px(3) abaixo da base delas.
            A seta continua visível. */}
        <div className="absolute left-0 right-0 flex justify-center pointer-events-none"
          style={{ top: Math.max(circleSize + 4, Math.round(circleSize / 2 + boxH / 2) + px(3)), zIndex: 5 }}>
          <AnimatePresence>
            {lossCaption && (
              <Tag key="cap" tone="loss" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                {lossCaption}
              </Tag>
            )}
          </AnimatePresence>
        </div>
        {/* Lado A (esquerda do cartão) */}
        <div className="flex flex-col items-center gap-0.5"
          data-testid="character-left" data-name={nameA}
          data-role={distributorIsA ? "distributor" : "receptor"}>
          <div style={{ position: "relative" }}>
            <CharacterCircle name={nameA} size={circleSize} isDistributor={distributorIsA} />
            {/* Moedas a direita do retrato, viradas para o centro do cartao.
                Absolutas de proposito: assim nao deslocam o nome, que segue
                centralizado sob o personagem. */}
            <div
              style={{
                position: "absolute", left: `calc(100% + ${px(8)}px)`,
                top: "50%", transform: "translateY(-50%)", pointerEvents: "none",
                width: boxA.w, height: boxH,
                display: "flex", alignItems: "flex-end", justifyContent: "flex-start",
              }}
              ref={pileARef}
              data-testid="coin-pile-left"
            >
              <div style={{ transform: "scaleY(-1)" }}>
                <CoinDotGrid count={coinA} maxDots={PILE_MAX_DOTS} dotSize={pileDot}
                  cols={boxA.cols} gap={pileGap} />
              </div>
            </div>
          </div>
          {/* px(6)→px(8) e px(9)→px(11): frases e números maiores sob os
              personagens (item 3 da Luiza, 07/10). */}
          <span className="font-nunito font-bold" style={{ fontSize: px(8), color: "#3B3850" }}>{nameA}</span>
          <span className="font-nunito font-black" style={{ fontSize: px(11), color: NUMBER_COLOR, lineHeight: 1 }}
            data-testid="coin-count-left">
            {coinA}
          </span>
        </div>

        <div className="flex-1" style={{ minWidth: rowGap }} aria-hidden />
        {/* Arrow */}
        <div className="flex-shrink-0" style={{ marginTop: Math.round(circleSize / 2) - px(5)}}>
          <DivisionArrow px={px} dir={distributorIsA ? "right" : "left"} />
        </div>
        <div className="flex-1" style={{ minWidth: rowGap }} aria-hidden />

        {/* Lado B (direita do cartão) */}
        <div className="flex flex-col items-center gap-0.5"
          data-testid="character-right" data-name={nameB}
          data-role={distributorIsA ? "receptor" : "distributor"}>
          <div style={{ position: "relative" }}>
            <CharacterCircle name={nameB} size={circleSize} isDistributor={!distributorIsA} />
            {/* Espelhado do lado A: as moedas ficam a esquerda do retrato. */}
            <div
              style={{
                position: "absolute", right: `calc(100% + ${px(8)}px)`,
                top: "50%", transform: "translateY(-50%)", pointerEvents: "none",
                width: boxB.w, height: boxH,
                display: "flex", alignItems: "flex-end", justifyContent: "flex-end",
              }}
              ref={pileBRef}
              data-testid="coin-pile-right"
            >
              <div style={{ transform: "scale(-1, -1)" }}>
                <CoinDotGrid count={coinB} maxDots={PILE_MAX_DOTS} dotSize={pileDot}
                  cols={boxB.cols} gap={pileGap} />
              </div>
            </div>
          </div>
          <span className="font-nunito font-bold" style={{ fontSize: px(8), color: "#3B3850" }}>{nameB}</span>
          <span className="font-nunito font-black" style={{ fontSize: px(11), color: NUMBER_COLOR, lineHeight: 1 }}
            data-testid="coin-count-right">
            {coinB}
          </span>
        </div>

        {/* Moedas em voo: saem da pilha do distribuidor e pousam exatamente
            onde a pilha do receptor vai aparecer, em qualquer direção. */}
        <AnimatePresence>
          {transferring && flight.map((f, i) => (
            <motion.div
              key={`fly-${i}`}
              data-testid="coin-flight"
              initial={{ x: f.x0, y: f.y0, opacity: 0, scale: 0.5 }}
              animate={{
                x: f.x1,
                y: [f.y0, Math.min(f.y0, f.y1) - px(16), f.y1],
                opacity: [0, 1, 1],
                scale: 1,
              }}
              exit={{ opacity: 0 }}
              transition={{
                duration: COIN_FLIGHT_MS / 1000,
                delay: (i * (COIN_FLIGHT_SPREAD_MS / Math.max(flight.length, 1))) / 1000,
                ease: "easeInOut",
                times: [0, 0.5, 1],
              }}
              style={{ position: "absolute", left: 0, top: 0, zIndex: 20, pointerEvents: "none" }}
            >
              <CoinDot size={px(5)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Selo de quem escolheu ─────────────────────────────────────────────────────
// Selo sobre o botão: mostra quem escolheu aquela resposta (você e/ou a dupla).
// V1 (27/11): fundo creme com o nome na cor do jogador — as mesmas cores das
// plaquinhas das laterais (Você verde, dupla azul). Antes o selo era azul
// cheio e quase sumia sobre o botão JUSTA (azul sobre azul). Tamanho 11 → 13.
function AvatarSeal({ label, side }: { label: string; side: "you" | "partner" }) {
  const color = side === "you" ? "#2F6B00" : "#0B5E99";
  return (
    <motion.span
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={MOTION.pop}
      className="inline-flex items-center font-nunito font-black uppercase rounded-full"
      style={{
        backgroundColor: SURFACE, color,
        fontSize: 13, padding: "2px 9px", lineHeight: 1.6,
        letterSpacing: 0.4, flexShrink: 0,
        boxShadow: "0 1px 2px rgba(0,0,0,.18)",
      }}
    >
      {label}
    </motion.span>
  );
}

// ── Decision card ─────────────────────────────────────────────────────────────
type BtnDef = { value: string; label: string; variant: GameButtonVariant };

function DecisionCard({
  question, buttons, playerChoice, partnerChoice,
  onChoose, partnerName, topButton, footer, disabled = false,
}: {
  question: string;
  buttons: [BtnDef, BtnDef];
  playerChoice: string | null;
  partnerChoice: string | null;
  onChoose: (value: string) => void;
  partnerName: string;
  topButton?: React.ReactNode;
  // Espaco logo abaixo dos botoes: e ali que a crianca olha depois de escolher,
  // entao o resultado da escolha aparece nesse lugar em vez de num modal.
  footer?: React.ReactNode;
  disabled?: boolean;
}) {
  const playerAnswered = playerChoice !== null;
  const partnerAnswered = partnerChoice !== null;
  const locked = playerAnswered || disabled;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={MOTION.fade}
      className="flex flex-col gap-2"
    >
      {topButton}

      <div className="px-6 py-3" style={PANEL_STYLE}>
        <p className="font-nunito font-black text-center leading-snug" style={{ fontSize: u(24), color: "#3B3850" }}>
          {question}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {buttons.map((btn) => {
          const playerHere = playerChoice === btn.value;
          const partnerHere = partnerChoice === btn.value;
          const neitherHere = !playerHere && !partnerHere;
          // Depois da resposta nenhum botão se aperta: o escolhido fica
          // afundado, o que ficou fora fica apagado e a escolha só da dupla
          // fica plana, com a cor cheia.
          const state: GameButtonState = playerHere ? "chosen"
            : playerAnswered && neitherHere ? "faded"
            : playerAnswered ? "flat" : "idle";

          return (
            <GameButton
              key={btn.value}
              variant={btn.variant}
              state={state}
              unit={u}
              onClick={() => !locked && onChoose(btn.value)}
              disabled={locked}
              className="tracking-normal gap-1.5"
              style={{ padding: `${u(12)} 8px` }}
            >
              {btn.label}
              <AnimatePresence>
                {playerHere && <AvatarSeal key="V" label="VOCÊ" side="you" />}
                {partnerHere && <AvatarSeal key="M" label={partnerName.toUpperCase()} side="partner" />}
              </AnimatePresence>
            </GameButton>
          );
        })}
      </div>

      <AnimatePresence>
        {!partnerAnswered && playerAnswered && (
          <motion.div
            key="waiting"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center justify-center gap-1.5"
          >
            <svg width="12" height="13" viewBox="0 0 12 13" fill="none">
              <circle cx="6" cy="4.5" r="2.8" fill="#545068" />
              <path d="M0.5 12.5 Q0.5 8.5 6 8.5 Q11.5 8.5 11.5 12.5" stroke="#545068" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            </svg>
            <span className="font-nunito font-bold" style={{ fontSize: u(16), color: "#545068" }}>
              {partnerName} respondendo
            </span>
            <div className="flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <motion.div key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "#1CB0F6" }}
                  animate={{ opacity: [0.3, 1, 0.3] }} transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {footer}
    </motion.div>
  );
}

// ── Linha de perda ────────────────────────────────────────────────────────────
function LossRow({ msg }: { msg: string }) {
  return (
    <Tag
      tone="loss"
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
    >
      {msg}
    </Tag>
  );
}

// ── Aviso de perda de moedas ──────────────────────────────────────────────────
// Fica embaixo dos botoes, no fluxo da tela: a crianca ve o que aconteceu sem
// perder de vista a escolha que acabou de fazer. So as linhas de perda -- um
// titulo "Punicao aplicada" por cima delas seria dizer duas vezes a mesma coisa.
// Cada linha entra quando a fila de avisos a libera (NOTICE_GAP_MS); a chave
// estável faz só a linha nova animar, sem redesenhar as que já estavam.
function LossFeedback({ lines }: { lines: { key: string; msg: string }[] }) {
  return (
    <div className="flex flex-col items-center gap-1 flex-shrink-0">
      <AnimatePresence>
        {lines.map((line) => (
          <LossRow key={line.key} msg={line.msg} />
        ))}
      </AnimatePresence>
    </div>
  );
}

// ── Ganho da dupla ────────────────────────────────────────────────────────────
// Modal em vez de tela cheia: o tabuleiro continua visivel atras, entao a crianca
// ve que o ganho veio da historia que ainda esta na tela, e nao de um lugar novo.
// O botão "Ver a próxima história" entra com fade. nextStoryAvailableAt é
// registrado quando a entrada termina (o botão está visível), e não quando ele
// é montado: na janela de ganho a entrada começa 0,75 s depois da montagem.
// onAnimationComplete também dispara no fade de saída; só a entrada conta.
const finishedEntering = (def: unknown) =>
  typeof def === "object" && def !== null && (def as { opacity?: number }).opacity === 1;

function GroupRewardModal({ amount, piggyBank, onContinue, onButtonShown, disabled = false }: {
  amount: number; piggyBank: number; onContinue: () => void; onButtonShown: () => void; disabled?: boolean;
}) {
  const T = translations[PARTICIPANT_LANG];
  const enter = (delay: number) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { delay } });
  return (
    <GameDialog key="group-reward">
        <div className="w-full flex flex-col items-center gap-4" style={{ padding: `${u(26)} ${u(28)} ${u(24)}` }}>
          {/* Janela de ganho (27/11): superfície creme como os outros painéis; o
              verde fica só no selo do troféu e no título — ainda se lê como
              ganho, sem o bloco de cor saturada. */}
          <IconBadge icon="trophy" tone="green" iconColor="#E0A800" size={u(96)}
            initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
            transition={{ ...MOTION.celebrate, delay: 0.1 }} />
          <motion.p {...enter(0.2)} className="font-nunito font-black" style={{ fontSize: u(26), lineHeight: 1.25, color: "#2F6B00" }}>
            {T.youWonCoins}
          </motion.p>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}
            className="flex items-center justify-center gap-3">
            {Array.from({ length: amount }, (_, i) => (
              <motion.div key={i} initial={{ scale: 0 }} animate={{ scale: 1 }}
                transition={{ ...MOTION.celebrate, delay: 0.42 + i * 0.1 }}>
                <Coin size={u(38)} />
              </motion.div>
            ))}
            <span className="font-nunito font-black" style={{ fontSize: u(30), color: "#6B4200", marginLeft: u(4) }}>+{amount}</span>
          </motion.div>

          {/* Mesmo visual do placar do topo: o número que a criança vê aqui é o que vai aparecer lá. */}
          <Tag tone="group" {...enter(0.6)}>{T.groupCoins}: {piggyBank}</Tag>

          <motion.div {...enter(0.75)}
            onAnimationComplete={(def) => { if (finishedEntering(def)) onButtonShown(); }}
            style={{ width: "100%", marginTop: u(4) }}
          >
            <GameButton variant="yellow" unit={u} onClick={onContinue} disabled={disabled}
              state={disabled ? "dimmed" : "idle"} className="w-full">
              {T.nextStory}
            </GameButton>
          </motion.div>
        </div>
    </GameDialog>
  );
}

// ── Tela cheia simples (espera, fim, erro) ────────────────────────────────────
// Fundo igual ao do jogo (H6) e textos legíveis para a criança (H5, 27/11):
// título 24 px, mensagem 18 px com contraste ≥4,5. `detail` é o texto técnico
// do erro (ex.: "Failed to fetch"), pequeno e discreto, só para a pesquisadora.
function FullScreenNotice({ title, message, detail, action, icon }: {
  title: string; message?: string; detail?: string; action?: React.ReactNode; icon?: React.ReactNode;
}) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 px-6 text-center" style={{ background: GAME_BG }}>
      {icon}
      <h2 className="font-nunito font-black" style={{ fontSize: 34, color: "#3B3850", lineHeight: 1.15 }}>{title}</h2>
      {message && <p className="font-nunito font-bold" style={{ fontSize: 18, color: "#545068", maxWidth: 520 }}>{message}</p>}
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <motion.div key={i} className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "#B7AFD3" }}
            animate={{ opacity: [0.3, 1, 0.3] }} transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
        ))}
      </div>
      {action}
      {detail && (
        <p className="font-nunito" data-testid="error-detail" style={{ fontSize: 12, color: "#6A6680", marginTop: 8 }}>
          Detalhe: {detail}
        </p>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export function ExperimentFlowVertical({ token }: { token: string }) {
  const {
    state, error, isLoading, isSubmitting,
    storyShownStatus, nextStoryAvailableStatus,
    refresh, retryQuery, canAutoRetry,
    submitJudgment, submitPunishment, acknowledgeResult,
    markStoryShown, markNextStoryAvailable,
  } = useParticipantState(token);
  const ui = useUiScale();

  const T = translations[PARTICIPANT_LANG];
  const { playCulturantSound, playPunishmentSound } = useGameSounds();

  const stage = state?.stage;
  const attempt = state?.currentAttempt ?? null;
  const result = state?.trialResult ?? null;
  const partner = state?.partner ?? null;
  const own = state?.own ?? null;
  const balances = state?.balances ?? null;
  const partnerName = partner?.displayName ?? "seu parceiro";
  const ownName = state?.participant?.displayName?.trim() ?? "";
  const attemptId = attempt?.id ?? null;

  // "Parceiro desconectado": só aparece enquanto EU estou esperando por ele —
  // no meu próprio turno o aviso atrapalharia a resposta sem que eu possa fazer
  // nada. Some sozinho quando secondsSinceSeen volta a ficar abaixo da janela.
  const waitingForPartner = stage === "WAITING_JUDGMENT_PARTNER" || stage === "WAITING_PUNISHMENT_PARTNER" || stage === "WAITING_RESULT_PARTNER";

  // "Chegou" = fez polling agora há pouco, ou seja, já apertou COMEÇAR e está
  // dentro do jogo. Enquanto ele ainda está na tela de nome, ninguém o viu.
  const partnerPresent = partner?.secondsSinceSeen != null
    && partner.secondsSinceSeen <= PARTNER_PRESENT_THRESHOLD_SECONDS;
  const [partnerEverSeen, setPartnerEverSeen] = useState(false);
  useEffect(() => {
    if (partnerPresent) setPartnerEverSeen(true);
  }, [partnerPresent]);

  // Só desconecta quem chegou: sem esta trava, quem ainda está digitando o nome
  // aparece como "desconectado" para o outro, que é o caso mais comum na coleta.
  const partnerDisconnected = waitingForPartner
    && partnerEverSeen
    && partner?.secondsSinceSeen != null
    && partner.secondsSinceSeen > PARTNER_DISCONNECT_THRESHOLD_SECONDS;

  const [prelude, setPrelude] = useState<Prelude>("intro");
  // Tentativa a que o prelúdio atual pertence. No primeiro render de uma
  // história nova o `prelude` ainda é o da anterior (o reset vem no efeito
  // abaixo); sem esta marca, um "ready" velho dispararia o story-shown cedo.
  const [preludeAttemptId, setPreludeAttemptId] = useState<string | null>(null);
  const [coinLostFlash, setCoinLostFlash] = useState(false);

  // Fila de avisos (ver NoticeKey): quando cada aviso desta história entrou na
  // tela (Date.now()). O estado desenha; o ref é lido pelo efeito da fila sem
  // depender de render. Zera a cada história nova.
  const [noticeShownAt, setNoticeShownAt] = useState<Partial<Record<NoticeKey, number>>>({});
  const noticeShownAtRef = useRef<Partial<Record<NoticeKey, number>>>({});
  const showNotice = (key: NoticeKey) => {
    if (noticeShownAtRef.current[key] != null) return false;
    const at = Date.now();
    noticeShownAtRef.current = { ...noticeShownAtRef.current, [key]: at };
    setNoticeShownAt(noticeShownAtRef.current);
    return true;
  };
  // Para um aviso poder entrar de novo (com som): usado quando a criança clica
  // SIM outra vez depois de um envio que falhou.
  const forgetNotice = (key: NoticeKey) => {
    if (noticeShownAtRef.current[key] == null) return;
    const next = { ...noticeShownAtRef.current };
    delete next[key];
    noticeShownAtRef.current = next;
    setNoticeShownAt(next);
  };

  // Clique único entre histórias (F2): o "Ver a próxima história" do resultado
  // já é o clique que inicia a história seguinte. Marca que esta criança
  // avançou a partir de um resultado; a próxima tentativa começa direto na
  // divisão, sem o botão "Ver História". Esse botão continua só onde não houve
  // clique anterior: primeira história da sessão e volta depois de um refresh.
  // Nenhum marco de tempo depende do botão "Ver História" (ele nunca foi ao
  // servidor): resultAcknowledgedAt continua no clique do resultado e
  // storyShownAt no fim do prelúdio.
  const advancedFromResult = useRef(false);
  const advanceToNextStory = () => {
    advancedFromResult.current = true;
    void acknowledgeResult();
  };

  // Cada história nova recomeça o prelúdio. Se a criança já respondeu (voltou
  // depois de um refresh), pula direto para a pergunta.
  useEffect(() => {
    if (!attemptId) return;
    const startDirectly = advancedFromResult.current;
    advancedFromResult.current = false;
    setPrelude(own?.judgment ? "ready" : startDirectly ? "dividing" : "intro");
    setPreludeAttemptId(attemptId);
    noticeShownAtRef.current = {};
    setNoticeShownAt({});
  }, [attemptId]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Hora de Dividir" e so um aviso: a divisao comeca sozinha.
  useEffect(() => {
    if (prelude !== "dividing") return;
    const t = setTimeout(() => setPrelude("transferring"), DIVIDE_CUE_MS);
    return () => clearTimeout(t);
  }, [prelude]);

  // O voo das moedas termina sozinho e entrega o estado ja dividido.
  useEffect(() => {
    if (prelude !== "transferring") return;
    const t = setTimeout(() => setPrelude("divided"), COIN_TRANSFER_MS);
    return () => clearTimeout(t);
  }, [prelude]);

  // "Moedas distribuídas..." segura antes da pergunta.
  useEffect(() => {
    if (prelude !== "divided") return;
    const t = setTimeout(() => setPrelude("ready"), DIVIDED_HOLD_MS);
    return () => clearTimeout(t);
  }, [prelude]);

  const earnedCoins = (result?.culturalConsequence ?? 0) > 0;

  // Item 7 da Luiza (26/10): "{parceiro} perdeu 1 moeda" aparece assim que o
  // parceiro escolhe SIM, mesmo antes da minha resposta. O servidor revela a
  // escolha dele (f54b88a) e o polling do próprio turno a traz. O som toca uma
  // vez por história: showNotice só aceita o primeiro registro da tentativa,
  // então o polling a cada 1,2 s não repete o som.
  // Só enquanto EU ainda vou responder (PUNISHMENT). Em WAITING_PUNISHMENT_PARTNER
  // o parceiro só aparece como "puniu" num instante de transição do servidor,
  // antes de virar RESULT; ali a linha dele entra pela fila, 3 s depois da minha.
  const partnerPunishedNow = stage === "PUNISHMENT" && partner?.punishment === "Punish";
  useEffect(() => {
    if (!partnerPunishedNow || !attemptId) return;
    if (showNotice("partner")) playPunishmentSound();
  }, [partnerPunishedNow, attemptId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fila de avisos do resultado ────────────────────────────────────────────
  // Quais avisos esta história tem, na ordem em que entram. As linhas de perda
  // são só as da dupla; a perda do personagem que dividiu vai no balão sobre o
  // retrato dele (bubble), e não se repete embaixo.
  const isResult = stage === "RESULT" && !!result;
  const resultNotices: NoticeKey[] = [];
  if (isResult) {
    if (result.ownIndividualCost > 0) resultNotices.push("own");
    if (partner?.punishment === "Punish") resultNotices.push("partner");
    if (result.distributorResult) resultNotices.push("bubble");
    resultNotices.push("end");
  }
  const resultNoticesKey = resultNotices.join(",");

  // Agenda os avisos que ainda não apareceram: cada um NOTICE_GAP_MS depois do
  // mais recente que já está na tela (inclusive o "Você perdeu" do clique).
  // Recalcula a partir dos horários guardados, então rodar de novo (StrictMode,
  // novo render) continua do ponto em que estava, sem repetir aviso nem som.
  useEffect(() => {
    if (!isResult || !attemptId) return;
    const keys = resultNoticesKey.split(",") as NoticeKey[];
    const shown = noticeShownAtRef.current;
    const now = Date.now();
    let last: number | null = null;
    for (const k of keys) {
      const at = shown[k];
      if (at != null) last = last == null ? at : Math.max(last, at);
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const k of keys) {
      if (shown[k] != null) continue;
      const appearAt: number = last == null ? now : Math.max(now, last + NOTICE_GAP_MS);
      timers.push(setTimeout(() => {
        if (!showNotice(k)) return;
        // Som de cada aviso, tocado quando ele entra. O balão não tem som.
        if (k === "own" || k === "partner") playPunishmentSound();
        if (k === "end" && earnedCoins) playCulturantSound();
      }, appearAt - now));
      last = appearAt;
    }
    return () => timers.forEach(clearTimeout);
  }, [isResult, attemptId, resultNoticesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Linhas de perda que já estão na tela. "Você perdeu" entra no clique do SIM
  // com o custo fixo da pergunta; no resultado usa o valor do servidor.
  // O "Você perdeu" só continua na tela enquanto a punição está sendo enviada
  // ou depois que o servidor a registrou: se o envio falhar, a linha some (e um
  // novo SIM a mostra de novo, com som).
  const ownLossValid = isResult
    ? result.ownIndividualCost > 0
    : isSubmitting || own?.punishment === "Punish";
  const lossLines: { key: string; msg: string; at: number }[] = [];
  if (noticeShownAt.own != null && ownLossValid) {
    lossLines.push({ key: "own", at: noticeShownAt.own, msg: `Você perdeu ${moedas(isResult ? result.ownIndividualCost : PUNISH_COST_TO_SELF)}` });
  }
  if (noticeShownAt.partner != null && partner?.punishment === "Punish") {
    lossLines.push({ key: "partner", at: noticeShownAt.partner, msg: `${partnerName} perdeu ${moedas(1)}` });
  }
  // Na ordem em que entraram: a linha nova vai sempre embaixo, sem empurrar a
  // que já estava (quando o parceiro pune antes, a linha dele fica em cima).
  lossLines.sort((a, b) => a.at - b.at);

  // Fim da fila: "Ver a próxima história" passa a existir (na janela de ganho
  // ou sozinho). Sem nenhuma perda, a fila é só "end" e o botão vem na hora,
  // sem esperar o efeito acima (que ainda registra o horário e toca o som).
  const onlyEndNotice = resultNoticesKey === "end";
  const resultFeedbackDone = isResult && !!attemptId
    && (noticeShownAt.end != null || onlyEndNotice);

  // ── Números em sincronia com os avisos (bug B1 / V2) ───────────────────────
  // O servidor manda o saldo da última tentativa resolvida: antes da resolução
  // ele ainda não tem a perda desta tentativa, e no resultado já tem tudo de uma
  // vez. A tela parte do saldo de ANTES desta tentativa e aplica cada diferença
  // só quando o aviso que a explica entra:
  //   - "Você perdeu"          → a minha pilha desce;
  //   - "{parceiro} perdeu"    → a pilha dele desce;
  //   - balão do distribuidor  → a pilha do personagem cai (abaixo);
  //   - fim da fila / janela   → as moedas do grupo sobem.
  // Recarregar no meio do resultado zera os avisos e a fila recomeça do saldo
  // de antes, sem desconto em dobro. `balances` continua sendo o valor do
  // servidor (tela final e CSV).
  const partnerCost = partner?.punishment === "Punish" ? 1 : 0;
  const ownCost = isResult ? result.ownIndividualCost : PUNISH_COST_TO_SELF;
  const preOwn = isResult ? (balances?.ownCoins ?? 0) + result.ownIndividualCost : (balances?.ownCoins ?? 0);
  const prePartner = isResult ? (balances?.partnerCoins ?? 0) + partnerCost : (balances?.partnerCoins ?? 0);
  const preGroup = isResult ? (balances?.groupCoins ?? 0) - result.culturalConsequence : (balances?.groupCoins ?? 0);
  const shownOwnCoins = preOwn - (noticeShownAt.own != null && ownLossValid ? ownCost : 0);
  const shownPartnerCoins = prePartner - (noticeShownAt.partner != null && partnerCost > 0 ? partnerCost : 0);
  const shownGroupCoins = preGroup + (isResult && resultFeedbackDone ? result.culturalConsequence : 0);

  // storyShownAt: a história completa (divisão final) está na tela e a criança
  // já pode julgá-la. Não vale no "Ver história" nem durante a animação; e se
  // ela já julgou (voltou depois de um refresh), não se cria registro tardio.
  const storyReadyToJudge = stage === "JUDGMENT" && !!attemptId
    && preludeAttemptId === attemptId && prelude === "ready" && !own?.judgment;
  useEffect(() => {
    if (storyReadyToJudge && storyShownStatus === "idle") void markStoryShown();
  }, [storyReadyToJudge, storyShownStatus, markStoryShown]);

  // nextStoryAvailableAt: o avanço acabou de ficar disponível para esta criança.
  // Dispara quando o botão "Ver a próxima história" termina de aparecer
  // (finishedEntering, nos dois botões), e não no fim da fila: sem ganho o
  // botão ainda espera ~0,3 s a saída do cartão da pergunta, e na janela de
  // ganho ele entra 0,75 s depois dela; nos dois casos o marco saía antes.
  const [advanceButtonFor, setAdvanceButtonFor] = useState<string | null>(null);
  const onAdvanceButtonShown = () => setAdvanceButtonFor(attemptId);
  const advanceButtonShown = resultFeedbackDone && advanceButtonFor === attemptId;
  useEffect(() => {
    if (advanceButtonShown && nextStoryAvailableStatus === "idle") void markNextStoryAvailable();
  }, [advanceButtonShown, nextStoryAvailableStatus, markNextStoryAvailable]);

  // Os botões só respondem depois que o servidor confirmou o respectivo marco.
  const judgmentBlocked = !own?.judgment && storyShownStatus !== "done";
  const advanceBlocked = nextStoryAvailableStatus !== "done";

  // Nova tentativa automática enquanto a tela de erro estiver aberta (H5, 27/11).
  // Caso típico: o servidor estava dormindo e a primeira consulta falhou com
  // "Failed to fetch". Só consulta (GET); nunca reenvia uma resposta da criança.
  useEffect(() => {
    if (!error || !canAutoRetry) return;
    const timer = setInterval(() => { void retryQuery(); }, ERROR_AUTO_RETRY_MS);
    return () => clearInterval(timer);
  }, [error, canAutoRetry, retryQuery]);

  // ── Estados que ocupam a tela inteira ──────────────────────────────────────
  if (error) {
    return <FullScreenNotice
      title={T.errorTitle}
      icon={<IconBadge icon="loss" tone="neutral" />}
      message={canAutoRetry ? T.errorRetrying : T.errorManual}
      detail={error}
      action={<GameButton variant="green" onClick={() => void refresh()}>{T.tryAgain}</GameButton>}
    />;
  }
  if (isLoading || !state || !balances) {
    return <FullScreenNotice title="Preparando o jogo..." />;
  }
  if (stage === "WAITING_SESSION") {
    return <PartnerWaiting partnerName={partnerName} partnerReady={partnerPresent} t={T} />;
  }
  if (stage === "COMPLETED") {
    // Tela final no mesmo padrão das outras (revisão de consistência, 27/11):
    // fundo do jogo, painel claro, troféu dos ícones do jogo e textos ≥16 px.
    return (
      <div className="h-full flex flex-col items-center justify-center gap-5 px-6 text-center"
        style={{ background: GAME_BG }}>
        <IconBadge icon="trophy" tone="green" iconColor="#E0A800"
          initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ ...MOTION.celebrate, delay: 0.1 }} />
        <h1 className="font-nunito font-black" style={{ fontSize: 34, color: "#3B3850", lineHeight: 1.1 }}>{T.youFinished}</h1>
        <div className="flex gap-10 px-10 py-5" style={PANEL_STYLE}>
          <div className="flex flex-col items-center gap-1">
            {/* TEXTO-05: "Suas moedas (nome)" — o nome confirma para a criança
                (e para a pesquisadora ao lado) de quem é o placar. */}
            <p className="font-nunito font-bold" style={{ color: "#545068", fontSize: 16 }} data-testid="final-own-label">
              {T.yourCoins}{ownName ? ` (${ownName})` : ""}
            </p>
            <p className="font-nunito font-black" style={{ color: "#2F6B00", fontSize: 36, lineHeight: 1 }}>{balances.ownCoins}</p>
          </div>
          <div className="flex flex-col items-center gap-1">
            {/* "Moedas do grupo", o mesmo rótulo do placar do topo (item 9 da Luiza, 26/10). */}
            <p className="font-nunito font-bold" style={{ color: "#545068", fontSize: 16 }}>{T.groupCoins}</p>
            <p className="font-nunito font-black" style={{ color: "#6B4200", fontSize: 36, lineHeight: 1 }}>{balances.groupCoins}</p>
          </div>
        </div>
        <p className="font-nunito font-bold" style={{ fontSize: 18, color: "#545068" }}>{T.tellResearcher}</p>
      </div>
    );
  }

  // ── Dados da história atual ────────────────────────────────────────────────
  if (!attempt) {
    return <FullScreenNotice title="Preparando a próxima história..." />;
  }

  // Cada par tem lado fixo no cartão original; quem divide pode estar à
  // esquerda (seta →) ou à direita (seta ←).
  const layout = stimulusLayout(attempt.distributorCharacter, attempt.receptorCharacter);
  if (!layout.known) warnUnknownPair(attempt.distributorCharacter, attempt.receptorCharacter);
  const distributorIsA = layout.distributorSide === "left";
  const nameA = layout.left;
  const nameB = layout.right;
  const distributorName = attempt.distributorCharacter;
  const total = attempt.endowment;
  const judged = own?.judgment ?? null;
  const punished = own?.punishment ?? null;

  // O reset do prelúdio para uma história nova roda num efeito, ou seja, DEPOIS
  // do primeiro render com a tentativa nova. Nesse render o `prelude` ainda é o
  // "ready" da história anterior, e a pergunta "justa ou injusta" aparecia por
  // um instante antes de "Hora de Dividir". A tela usa o estado que o efeito
  // vai aplicar, para não piscar.
  const shownPrelude: Prelude = preludeAttemptId === attemptId
    ? prelude
    : own?.judgment ? "ready" : advancedFromResult.current ? "dividing" : "intro";

  let distributorCoins = attempt.distributorDistribution;
  let receptorCoins = attempt.receptorDistribution;
  if (shownPrelude === "intro") {
    distributorCoins = 0; receptorCoins = 0;
  } else if (shownPrelude === "dividing") {
    distributorCoins = total; receptorCoins = 0;
  } else if (shownPrelude === "transferring") {
    // O distribuidor ja fica com a parte dele; as que faltam estao voando.
    distributorCoins = attempt.distributorDistribution; receptorCoins = 0;
  } else if (result?.distributorResult && noticeShownAt.bubble != null) {
    // Punido: a pilha de quem dividiu fica com o que sobrou, como no cartão
    // original ("Lucas perdeu 8 moedas" com 4 na frente dele). Só quando o
    // aviso do Cartão 4 entra, e não na chegada do resultado (bug B1).
    distributorCoins = result.distributorResult.finalCoins;
  }
  const displayCoinA = distributorIsA ? distributorCoins : receptorCoins;
  const displayCoinB = distributorIsA ? receptorCoins : distributorCoins;

  // O balão entra na vez dele na fila de avisos, não junto com o resultado.
  const distributorBubble = isResult && noticeShownAt.bubble != null && result?.distributorResult
    ? { name: result.distributorResult.character, lost: moedas(result.distributorResult.coinsLost) }
    : null;

  // Durante a fila o cartão da punição continua na tela com as linhas de perda.
  // Ele sai no fim só quando a dupla não ganhou moedas: o botão toma o lugar
  // dele. Com ganho, a janela abre por cima e o cartão fica atrás.
  const showPunishmentCard = stage === "PUNISHMENT" || stage === "WAITING_PUNISHMENT_PARTNER"
    // Pela lista da fila, não pelas linhas já mostradas: senão o cartão sumia
    // por um instante no resultado, antes da primeira linha nova entrar.
    || (isResult && (resultNotices.includes("own") || resultNotices.includes("partner"))
        && !(resultFeedbackDone && !earnedCoins));

  return (
    <div className="h-full flex flex-col relative" style={{ background: GAME_BG, ["--ui" as string]: ui }}>

      <PiggyBankCounter count={shownGroupCoins} label={T.groupCoins} />

      <div className="flex-1 flex min-h-0">

        <SidebarCoins count={shownOwnCoins} label="Você" flash={coinLostFlash} align="left" />

        {/* Coluna central com largura máxima: em tela larga os botões não esticam
            de borda a borda, e a história fica no centro do campo de visão. */}
        <div
          className="flex-1 flex flex-col min-h-0 px-10 pb-2 gap-2 w-full mx-auto"
          // "safe center": centraliza quando sobra altura e volta a alinhar no
          // topo se um dia a tela for baixa demais, sem cortar o personagem.
          // Alinhamento (27/11): a coluna começa no mesmo topo das laterais
          // (24 px abaixo do placar), em todas as alturas de tela. Esses 24 px
          // também deixam o aviso "X perdeu N moedas" (que sobe 18 px acima do
          // cartão) livre do placar.
          style={{ maxWidth: u(1000), justifyContent: "flex-start", paddingTop: 24 }}
        >

          {/* Character block — escondido na tela de abertura */}
          {shownPrelude !== "intro" && (
            <div className="flex flex-col items-stretch gap-1 flex-shrink-0">
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-stretch gap-2 rounded-2xl flex-shrink-0"
                style={{ ...PANEL_STYLE, position: "relative", padding: "20px 48px 10px", overflow: "visible" }}
              >
                <CharacterBlock
                  nameA={nameA}
                  nameB={nameB}
                  coinA={displayCoinA}
                  coinB={displayCoinB}
                  distributorIsA={distributorIsA}
                  circleSize={Math.round(160 * ui)}
                  transferring={shownPrelude === "transferring"}
                  transferCount={attempt.receptorDistribution}
                  maxA={distributorIsA ? total : attempt.receptorDistribution}
                  maxB={distributorIsA ? attempt.receptorDistribution : total}
                  lossCaption={distributorBubble ? `${distributorBubble.name} perdeu ${distributorBubble.lost}` : null}
                />
              </motion.div>
            </div>
          )}

          {/* Action area */}
          <div className="flex flex-col flex-shrink-0" style={{ minHeight: u(ACTION_AREA_MIN_H) }}>
            <AnimatePresence mode="wait">

              {shownPrelude === "intro" && (
                <motion.div
                  key="intro"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="h-full flex items-center justify-center"
                >
                  <GameButton variant="green" unit={u} onClick={() => setPrelude("dividing")} style={{ padding: `${u(12)} ${u(32)}` }}>
                    {T.seeStory}
                  </GameButton>
                </motion.div>
              )}

              {shownPrelude === "dividing" && (
                <motion.div
                  key="hora-dividir"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-center justify-center pt-1"
                >
                  {/* Aviso, não botão (item 8 da Luiza, 26/10): fundo branco e
                      a mesma borda do cartão da pergunta, sem a borda inferior
                      mais grossa que dá cara de botão. Antes amarelo, igual ao
                      "Repetir história", que é clicável. */}
                  <Tag data-testid="divide-cue">{T.distributingLabel}</Tag>
                </motion.div>
              )}

              {shownPrelude === "transferring" && (
                <motion.div
                  key="transferindo"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center justify-center pt-1"
                >
                  <Tag>{T.dividing}</Tag>
                </motion.div>
              )}

              {/* Pausa com a divisão feita (DIVIDED_HOLD_MS): sem texto — a
                  Luiza pediu a remoção de "Moedas distribuídas..." (itens 2 e
                  4, 07/10). A criança só olha as duas pilhas. */}

              {shownPrelude === "ready" && (stage === "JUDGMENT" || stage === "WAITING_JUDGMENT_PARTNER") && (
                <DecisionCard
                  key="justice"
                  question={T.justiceQuestion}
                  buttons={[
                    { value: "Just",   label: T.just,   variant: "blue" },
                    { value: "Unjust", label: T.unjust, variant: "blue-dark" },
                  ]}
                  playerChoice={judged}
                  partnerChoice={partner?.judgment ?? null}
                  onChoose={(v) => void submitJudgment(v as "Just" | "Unjust")}
                  partnerName={partnerName}
                  disabled={isSubmitting || judgmentBlocked}
                  topButton={
                    !judged ? (
                      <div className="flex justify-center">
                        <GameButton variant="yellow" size="secondary" unit={u} onClick={() => setPrelude("dividing")}>
                          {T.replayStory}
                        </GameButton>
                      </div>
                    ) : undefined
                  }
                />
              )}

              {shownPrelude === "ready" && showPunishmentCard && (
                <motion.div
                  key="punishment"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex flex-col gap-2"
                >
                  <DecisionCard
                    question={T.punishQuestion(distributorName, attempt.punishmentLoss)}
                    buttons={[
                      // Textos de game-i18n.ts (V4: antes escritos direto aqui, e
                      // numa sessão em norueguês apareceriam em português).
                      { value: "Punish",   label: T.yes.toUpperCase(), variant: "green" },
                      { value: "NoPunish", label: T.no.toUpperCase(), variant: "red" },
                    ]}
                    playerChoice={punished}
                    partnerChoice={partner?.punishment ?? null}
                    onChoose={(v) => {
                      if (v === "Punish") {
                        // "Você perdeu" sai no clique, não só quando o servidor
                        // devolve o resultado; é o primeiro aviso da fila.
                        forgetNotice("own");
                        if (showNotice("own")) playPunishmentSound();
                        setCoinLostFlash(true);
                        setTimeout(() => setCoinLostFlash(false), 600);
                      }
                      void submitPunishment(v as "Punish" | "NoPunish");
                    }}
                    partnerName={partnerName}
                    disabled={isSubmitting}
                    footer={lossLines.length > 0 ? <LossFeedback lines={lossLines} /> : undefined}
                  />
                </motion.div>
              )}

              {stage === "RESULT" && !earnedCoins && resultFeedbackDone && (
                <motion.div
                  key="result-plain"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  onAnimationComplete={(def) => { if (finishedEntering(def)) onAdvanceButtonShown(); }}
                  className="flex flex-col items-center justify-center gap-3 flex-1"
                >
                  {/* Sem a frase "Nesta história a dupla não ganhou moedas" —
                      removida a pedido da Luiza (item 5, 07/10). */}
                  <GameButton variant="yellow" unit={u} onClick={advanceToNextStory}
                    disabled={isSubmitting || advanceBlocked}
                    state={isSubmitting || advanceBlocked ? "dimmed" : "idle"}
                    style={{ padding: `${u(12)} ${u(30)}` }}>
                    {T.nextStory}
                  </GameButton>
                </motion.div>
              )}

              {stage === "WAITING_RESULT_PARTNER" && (
                <motion.div
                  key="waiting-result"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center gap-2 flex-1"
                >
                  {/* Só "Esperando {nome}" (item 12 da Luiza, 07/10). */}
                  <span className="font-nunito font-bold" style={{ fontSize: u(16), color: "#545068" }}>
                    Esperando {partnerName}
                  </span>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.div key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "#1CB0F6" }}
                        animate={{ opacity: [0.3, 1, 0.3] }} transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
                    ))}
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </div>

        </div>

        <SidebarCoins count={shownPartnerCoins} label={partnerName} align="right" />

      </div>

      {/* Ganho da dupla */}
      <AnimatePresence>
        {stage === "RESULT" && earnedCoins && resultFeedbackDone && (
          <GroupRewardModal
            amount={result?.culturalConsequence ?? 0}
            piggyBank={balances.groupCoins}
            onContinue={advanceToNextStory}
            onButtonShown={onAdvanceButtonShown}
            disabled={isSubmitting || advanceBlocked}
          />
        )}
      </AnimatePresence>

      {/* Parceiro desconectado — sinal real (secondsSinceSeen), some sozinho quando ele volta */}
      <AnimatePresence>
        {partnerDisconnected && (
          // A dupla saiu: não é culpa da criança nem perda, então a janela usa
          // tom neutro (lavanda), sem o vermelho de perda.
          <GameDialog key="partner-disconnected" zIndex={60} maxWidth={400}>
            <div className="flex flex-col items-center gap-4 p-8">
              <IconBadge icon="loss" tone="neutral" size={72} />
              <div className="flex flex-col gap-1">
                <h2 className="font-nunito font-black" style={{ fontSize: 24, color: "#3B3850", lineHeight: 1.2 }}>
                  {partnerAwayTitle(partnerName)}
                </h2>
                <p className="font-nunito font-bold" style={{ fontSize: 18, color: "#545068" }}>
                  {partnerAwayBody(partnerName)}
                </p>
              </div>
              <div className="flex gap-2" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <motion.div key={i} className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "#B7AFD3" }}
                    animate={{ opacity: [0.3, 1, 0.3] }} transition={{ ...MOTION.loop, delay: i * LOOP_STAGGER }} />
                ))}
              </div>
            </div>
          </GameDialog>
        )}
      </AnimatePresence>
    </div>
  );
}
