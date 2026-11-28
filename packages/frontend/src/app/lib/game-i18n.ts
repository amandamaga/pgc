import { createContext, useContext } from "react";

export type Lang = "pt" | "no";

export const translations = {
  pt: {
    // Intro
    selectLanguage: "Escolha o idioma",
    hello: "Olá!",
    whatIsYourName: "Qual é o seu nome?",
    namePlaceholder: "Meu nome é...",
    writeYourName: "Escreva o seu nome!",
    hiName: (name: string) => `Oi, ${name}!`,
    next: "PRÓXIMO",
    watchTutorial: "VER TUTORIAL",
    closeVideo: "FECHAR VÍDEO",
    start: "COMEÇAR",
    back: "← Voltar",

    // Waiting
    waitingFor: (name: string) => `Aguardando ${name}...`,
    allReady: "Todos prontos!",
    gameStarting: "Espere a pesquisadora começar o jogo",
    partnerNotReady: (name: string) => `${name} ainda não clicou em COMEÇAR`,
    waitingConnection: "Aguardando conexão...",
    pairComplete: "✓ Dupla completa!",

    // Tela de erro (H5, 27/11)
    errorTitle: "Ops! O jogo parou um pouquinho",
    errorRetrying: "Estamos tentando de novo. Se demorar, chame a pesquisadora.",
    errorManual: "Toque em Tentar de novo ou chame a pesquisadora.",
    tryAgain: "Tentar de novo",
    you: "Você",

    // Game flow
    seeStory: "Ver História",
    distributingLabel: "Hora de dividir",
    // Revisão de consistência (27/11): textos que estavam fixos no jogo.
    dividing: "Dividindo...",
    replayStory: "Repetir história",
    nextStory: "Ver a próxima história",
    youFinished: "Você terminou!",
    tellResearcher: "Avise a pesquisadora.",
    distributorBadgePresent: "DIVIDE",
    distributorBadgePast: "DIVIDIU",
    // Rótulo da faixa do topo. "Moedas do grupo" (item 9 da Luiza, 26/10);
    // antes "Cofrinho do grupo" (item 10, 07/10). O ícone do porquinho fica.
    together: "MOEDAS DO GRUPO",
    justiceQuestion: "Você acha que essa divisão foi justa ou injusta?",
    just: "Justa",
    unjust: "Injusta",
    punishQuestion: (name: string, loss: number) =>
      `Você daria 1 das suas moedas para que ${name} perca ${loss === 1 ? "1 moeda" : `${loss} moedas`}?`,
    yes: "Sim",
    no: "Não",
    continue: "Continuar",
    seeResult: "Ver Resultado Final",

    // Trial result — culturant
    youWonCoins: "Vocês ganharam moedas!",
    culturantMessage: "Vocês concordaram e puniram juntos!\nAs moedas foram para o cofrinho do grupo",

    // Trial result — punished
    youPunished: "Você puniu!",
    youLost1: "Você perdeu 1 moeda",
    nameLost3: (name: string) => `${name} perdeu 3 moedas`,
    partnerAlsoPunished: (name: string) => `${name} também puniu`,
    partnerDidNotPunish: (name: string) => `${name} não puniu`,

    // HUD labels
    labelYou: "Você",
    labelGroup: "Grupo",

    // Sons
    winSound: "Som de vitória",
    loseSound: "Som de perda",

    // End
    congrats: "Parabéns!",
    completedExperiment: "Você completou o jogo",
    yourResults: "Seus Resultados",
    yourCoins: "Suas moedas",
    groupCoins: "Moedas do grupo",
    thankYou: "Obrigado por participar!",
    finish: "Finalizar",
    canClose: "Você pode fechar esta página agora",

    // Idioma da sessão (F9 v2, 28/11): textos que estavam escritos direto no jogo.
    coinWord: (n: number) => (n === 1 ? "moeda" : "moedas"),
    coins: (n: number) => (n === 1 ? "1 moeda" : `${n} moedas`),
    youLostCoins: (n: number) => `Você perdeu ${n === 1 ? "1 moeda" : `${n} moedas`}`,
    nameLostCoins: (name: string, n: number) => `${name} perdeu ${n === 1 ? "1 moeda" : `${n} moedas`}`,
    partnerFallback: "seu parceiro",
    youBadge: "VOCÊ",
    partnerAwayTitle: (name: string) => `Esperando ${name} voltar`,
    partnerAwayBody: (name: string) =>
      `Parece que ${name} saiu do jogo. Quando voltar, o jogo continua sozinho. Se demorar, chame a pesquisadora.`,
    preparingGame: "Preparando o jogo...",
    preparingNextStory: "Preparando a próxima história...",
    videoUnavailable: "Não foi possível abrir o vídeo.",
    videoUnavailableHelp: "Chame a pesquisadora. Vocês podem começar o jogo mesmo assim.",
    tryVideoAgain: "TENTAR DE NOVO",
    partnerAnswering: (name: string) => `${name} respondendo`,
    errorDetail: "Detalhe",
  },

  no: {
    // Intro
    selectLanguage: "Velg språk",
    hello: "Hei!",
    whatIsYourName: "Hva heter du?",
    namePlaceholder: "Mitt navn er...",
    writeYourName: "Skriv navnet ditt!",
    hiName: (name: string) => `Hei, ${name}!`,
    next: "NESTE",
    watchTutorial: "SE VIDEO",
    closeVideo: "LUKK VIDEO",
    start: "START",
    back: "← Tilbake",

    // Waiting
    waitingFor: (name: string) => `Venter på ${name}...`,
    allReady: "Alle klare!",
    gameStarting: "Vent til forskeren starter spillet",
    partnerNotReady: (name: string) => `${name} har ikke klikket START ennå`,
    waitingConnection: "Venter på tilkobling...",
    pairComplete: "✓ Par komplett!",

    // Feilskjerm (H5, 27/11) — a Luiza valida o norueguês
    errorTitle: "Oi! Spillet stoppet litt",
    errorRetrying: "Vi prøver igjen. Hvis det tar lang tid, si fra til forskeren.",
    errorManual: "Trykk på Prøv igjen eller si fra til forskeren.",
    tryAgain: "Prøv igjen",
    you: "Deg",

    // Game flow
    seeStory: "Se historien",
    distributingLabel: "Tid for å dele!",
    // Revisão de consistência (27/11) — a Luiza valida o norueguês
    dividing: "Deler...",
    replayStory: "Se historien igjen",
    nextStory: "Se neste historie",
    youFinished: "Du er ferdig!",
    tellResearcher: "Si fra til forskeren.",
    distributorBadgePresent: "DELER",
    distributorBadgePast: "DELTE",
    // "MOEDAS DO GRUPO" (antes "GRUPPENS SPAREGRIS", cofrinho) — a Luiza valida o norueguês
    together: "GRUPPENS MYNTER",
    justiceQuestion: "Synes du denne fordelingen var rettferdig eller urettferdig?",
    just: "Rettferdig",
    unjust: "Urettferdig",
    punishQuestion: (name: string, loss: number) =>
      `Vil du gi 1 mynt slik at ${name} mister ${loss === 1 ? "1 mynt" : `${loss} mynter`}?`,
    yes: "Ja",
    no: "Nei",
    continue: "Fortsett",
    seeResult: "Se sluttresultat",

    // Trial result — culturant
    youWonCoins: "Dere fikk mynter!",
    culturantMessage: "Dere var enige og straffet sammen!\nMyntene gikk til gruppens sparegris",

    // Trial result — punished
    youPunished: "Du straffet!",
    youLost1: "Du mistet 1 mynt",
    nameLost3: (name: string) => `${name} mistet 3 mynter`,
    partnerAlsoPunished: (name: string) => `${name} straffet også`,
    partnerDidNotPunish: (name: string) => `${name} straffet ikke`,

    // HUD labels
    labelYou: "Deg",
    labelGroup: "Gruppe",

    // Sons
    winSound: "Vinnerlyd",
    loseSound: "Taperlyd",

    // End
    congrats: "Gratulerer!",
    completedExperiment: "Du fullførte spillet",
    yourResults: "Dine resultater",
    yourCoins: "Dine mynter",
    groupCoins: "Gruppens mynter",
    thankYou: "Takk for at du deltok!",
    finish: "Avslutt",
    canClose: "Du kan lukke denne siden nå",

    // Idioma da sessão (F9 v2, 28/11) — a Luiza valida o norueguês
    coinWord: (n: number) => (n === 1 ? "mynt" : "mynter"),
    coins: (n: number) => (n === 1 ? "1 mynt" : `${n} mynter`),
    youLostCoins: (n: number) => `Du mistet ${n === 1 ? "1 mynt" : `${n} mynter`}`,
    nameLostCoins: (name: string, n: number) => `${name} mistet ${n === 1 ? "1 mynt" : `${n} mynter`}`,
    partnerFallback: "partneren din",
    youBadge: "DEG",
    partnerAwayTitle: (name: string) => `Venter på at ${name} kommer tilbake`,
    partnerAwayBody: (name: string) =>
      `Det ser ut som ${name} har gått ut av spillet. Når ${name} kommer tilbake, fortsetter spillet av seg selv. Hvis det tar lang tid, si fra til forskeren.`,
    preparingGame: "Gjør klar spillet...",
    preparingNextStory: "Gjør klar neste historie...",
    videoUnavailable: "Videoen kunne ikke åpnes.",
    videoUnavailableHelp: "Si fra til forskeren. Dere kan starte spillet likevel.",
    tryVideoAgain: "PRØV IGJEN",
    partnerAnswering: (name: string) => `${name} svarer`,
    errorDetail: "Detaljer",
  },
} as const;

// Language is a property of the SESSION (per spec). For real sessions, it is
// read from the session-store keyed by sessionId. The `gameLang` key in
// sessionStorage is used ONLY by /game-preview (no real session exists yet).
const PREVIEW_KEY = "gameLang:preview";

// Idioma da tela da criança: vem da SESSÃO (F9 v2, 28/11/2026), escolhido pela
// pesquisadora na criação e gravado no servidor — as duas crianças jogam no
// mesmo idioma, cada uma no seu dispositivo. A página de acesso lê o idioma
// (GET /participant/session-info) e o entrega por GameLangContext; sem ele,
// português. Nunca vem do navegador (gameLang:preview / researchLang), para que
// uma escolha antiga guardada não mude o jogo de uma criança.
export const PARTICIPANT_LANG: Lang = "pt";

/** 'pt-BR' | 'no-NO' (servidor) → chave das traduções. */
export function langFromSessionLanguage(language: string | null | undefined): Lang {
  return language === "no-NO" ? "no" : "pt";
}

export const GameLangContext = createContext<Lang>(PARTICIPANT_LANG);

/** Textos do jogo no idioma da sessão. */
export function useGameT(): (typeof translations)[Lang] {
  return translations[useContext(GameLangContext)];
}

export function getPreviewLang(): Lang | null {
  return (sessionStorage.getItem(PREVIEW_KEY) as Lang) || null;
}

export function setPreviewLang(lang: Lang) {
  sessionStorage.setItem(PREVIEW_KEY, lang);
}

export function getLang(sessionId?: string): Lang {
  if (sessionId) {
    const raw = sessionStorage.getItem(`session:${sessionId}`);
    if (raw) {
      try {
        const code = (JSON.parse(raw) as { language?: string }).language;
        if (code === "no-NO") return "no";
        if (code === "pt-BR") return "pt";
      } catch {
        // fall through
      }
    }
  }
  // Fallback: idioma escolhido pela pesquisadora no dashboard
  const researchLang = localStorage.getItem("researchLang") as Lang | null;
  return getPreviewLang() ?? researchLang ?? "pt";
}

// Tipo de retorno por idioma: com typeof translations["pt"] o tsc recusava o
// norueguês (os textos são literais diferentes).
export function t(sessionId?: string): (typeof translations)[Lang] {
  return translations[getLang(sessionId)];
}
