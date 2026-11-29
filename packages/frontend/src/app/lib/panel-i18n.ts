// Idioma do painel da pesquisadora (PT | NO), 28/11/2026.
//
// - Independente do idioma do jogo: o jogo segue o idioma escolhido em cada
//   sessão (game-i18n.ts). Este arquivo só traduz a interface da pesquisadora
//   (login, cadastro, lista de sessões, criação, detalhe, participantes,
//   monitoramento e acessos).
// - A escolha fica guardada no navegador (localStorage "panelLang"). Chave
//   própria de propósito: "researchLang" ainda é lida pelas telas de prévia do
//   jogo e não pode mudar o jogo de uma criança.
// - Os comentários P001… são os IDs da aba "Painel" da planilha de validação
//   (Hub_de_Pesquisa_Textos_PT-NO_validacao.xlsx); N001… são os textos novos
//   depois de 23/11, na aba "Painel — novos (28/11)".
// - O norueguês é proposta: a Luiza valida antes de valer para a coleta.
//   Enquanto isso, PANEL_NORWEGIAN_VALIDATED = false mostra a faixa de aviso.
// - Não traduzido: nomes digitados (sessões, participantes, vídeos), o nome do
//   sistema "Hub de Pesquisa" e as exportações (CSV).
import { createContext, createElement, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type PanelLang = "pt" | "no";

export const PANEL_NORWEGIAN_VALIDATED = false;

const STORAGE_KEY = "panelLang";

const pt = {
  // Comum
  appName: "Hub de Pesquisa", // P001 — nome do sistema, não traduzido
  email: "Email", // P003
  emailPlaceholder: "pesquisador@universidade.br", // P004
  password: "Senha", // P005
  showPassword: "Mostrar senha", // P006
  hidePassword: "Ocultar senha", // P006
  signIn: "Entrar", // P007
  tryAgain: "Tentar novamente", // P032
  refresh: "Atualizar", // P031
  back: "Voltar", // P047
  cancel: "Cancelar", // P062
  save: "Salvar", // N020
  saving: "Salvando...", // P074
  wait: "Aguarde...", // P079
  loading: "Carregando...", // P014
  connectionError: "Erro ao conectar com o servidor.", // P012
  networkError:
    "Não foi possível falar com o servidor. Confira a internet e tente de novo. Se o sistema estava parado, ele pode levar alguns segundos para acordar.", // N001
  signInAgain: "Entre novamente para continuar.", // N002
  sessionExpired: "Sua sessão expirou. Entre novamente.", // N003
  loadDataError: "Não foi possível carregar os dados do servidor.", // N004
  invalidServerResponse: "O servidor retornou uma resposta inválida.", // N005
  notValidatedBanner: "Os textos em norueguês ainda estão em validação.", // N006
  languageSwitchLabel: "Idioma do painel", // N007

  // Login
  loginSubtitle: "Entre para gerenciar seus experimentos", // P002
  signingIn: "Entrando...", // P008
  noAccount: "Não tem conta?", // P009
  createAccount: "Criar conta", // P010
  loginFailed: "Não foi possível fazer login.", // P011

  // Cadastro
  registerSubtitle: "Crie sua conta de pesquisadora para gerenciar seus experimentos", // P013
  registrationClosed: "Cadastro fechado", // P015
  registrationClosedBody: "No momento, as contas de pesquisadora são criadas pela equipe responsável pelo estudo.", // P016
  registrationClosedHelp: "Se você participa da pesquisa e ainda não tem acesso, peça suas credenciais à responsável pelo estudo.", // P017
  goToLogin: "Ir para o login", // P018
  fullName: "Nome completo", // P019
  passwordMin: (n: number) => `Mínimo de ${n} caracteres.`, // P020
  repeatPassword: "Repetir senha", // P021
  creatingAccount: "Criando conta...", // P022
  haveAccount: "Já tem conta?", // P023
  passwordTooShort: (n: number) => `A senha precisa ter pelo menos ${n} caracteres.`, // P024
  passwordsDontMatch: "As senhas não conferem.", // P025
  registerFailed: "Não foi possível criar a conta.", // P026

  // Cabeçalho
  researcherFallback: "Pesquisadora", // P027
  signOut: "Sair", // P028

  // Lista de sessões
  sessions: "Sessões", // P029
  sessionsSubtitle: "Gerencie e monitore as sessões dos participantes", // P030
  noSessions: "Nenhuma sessão cadastrada", // P033
  noSessionsHelp: "Crie a primeira sessão para gerar os links de acesso dos participantes.", // P034
  colSession: "Sessão", // P035
  colStatus: "Status", // P036
  colCreated: "Criada em", // P037
  colSequence: "Sequência", // P038
  colLanguage: "Idioma", // N008
  colActions: "Ações", // P039
  statusWaiting: "Aguardando início", // P040
  statusInProgress: "Em execução", // P041
  statusCompleted: "Concluída", // P042
  delete: "Apagar", // P043
  deleteSessionAria: (name: string) => `Apagar a sessão ${name}`, // P044
  deleteSessionTitle: "Apagar a sessão?", // P045
  deleteSessionBodyBefore: "A sessão", // P046
  deleteSessionBodyAfter:
    "e os participantes cadastrados nela serão apagados. Ela ainda não foi iniciada, então nenhuma resposta de criança é perdida. Não dá para desfazer.", // P046
  deleting: "Apagando...", // P048
  deleteSession: "Apagar sessão", // P049
  sessionDeleted: (name: string) => `Sessão "${name}" apagada`, // P050
  deleteStarted: "Esta sessão já foi iniciada e não pode mais ser apagada.", // P051
  deleteGone: "Esta sessão não existe mais. A lista foi atualizada.", // P052
  deleteFailed: "Não foi possível apagar a sessão.", // P053

  // Criar sessão
  createSession: "Criar sessão", // P054
  createSessionSubtitle: "Defina o nome, a condição de cada bloco, o idioma e o vídeo de instrução.", // P055 (atualizado)
  sessionName: "Nome da sessão", // P056
  blockConditions: "Condição de cada bloco", // P057
  shortcuts: "Atalhos:", // P058
  fillBlocksWith: (seq: string) => `Preencher os blocos com ${seq}`, // P059
  block: "Bloco", // P060
  sequenceLabel: "Sequência:", // P061
  creating: "Criando...", // P063
  createFailed: "Não foi possível criar a sessão.", // P064
  gameLanguage: "Idioma do jogo", // N009
  langPortuguese: "Português", // N010
  langNorwegian: "Norueguês", // N011
  textsInValidation: "textos em validação", // N012
  norwegianWarning: "Os textos em norueguês ainda não foram aprovados pela pesquisadora responsável. Use só para teste, não com crianças.", // N013
  languageFixedHelp: "Não pode ser alterado depois de criar. Nomes dos personagens e das crianças não são traduzidos.", // N014
  summary: "Resumo:", // N015
  withVideo: "com vídeo", // N016
  chooseVideoShort: "escolha o vídeo", // N017
  withoutVideo: "sem vídeo", // N018
  uploadingVideo: "Enviando vídeo…", // N019

  // Vídeo de instrução
  introVideo: "Vídeo de instrução", // N021
  showIntroVideo: "Mostrar vídeo de instrução às crianças", // N022
  showIntroVideoHelp: "Desligado: as crianças não veem o botão de ver o vídeo.", // N023
  whichVideo: "Qual vídeo", // N024
  previewVideo: "Ver prévia", // N025
  loadingVideos: "Carregando vídeos…", // N026
  chooseVideo: "Escolha o vídeo", // N027
  noVideosYet: "Nenhum vídeo enviado ainda", // N028
  yourVideos: "Vídeos que você já enviou", // N029
  uploadNewVideo: "Enviar novo vídeo… (abre os arquivos do computador)", // N030
  uploadUnavailable: "Envio de arquivo indisponível no momento", // N031
  videoTypeNotAccepted: "Tipo não aceito. Envie .mp4 ou .webm.", // N032
  videoTooBig: (mb: string) => `O arquivo passa de ${mb}.`, // N033
  videoName: "Nome do vídeo (aparece na lista)", // N034
  cancelUpload: "Cancelar envio", // N035
  uploadProgress: "Envio do vídeo", // N036
  videoHelpUpload: (mb: string) => `A sessão guarda o vídeo escolhido. Arquivos .mp4 ou .webm, até ${mb}.`, // N037
  videoHelpNoUpload: "A sessão guarda o vídeo escolhido. O envio de novos arquivos está indisponível no momento.", // N038
  loadVideosFailed: "Não foi possível carregar os seus vídeos.", // N039
  uploadFailed: "Não foi possível enviar o vídeo.", // N040
  uploadPutFailed: "O envio do arquivo falhou. Tente de novo.", // N041
  of: "de", // N042
  videoOff: "Desligado", // N043
  defaultVideoName: "Vídeo de instrução", // N044

  // Detalhe da sessão
  backToSessions: "Sessões", // P029
  sequenceWord: "Sequência", // P038
  languageWord: "Idioma", // N008
  tabParticipants: "Participantes", // P065
  tabMonitor: "Monitoramento", // P066
  loadSessionFailed: "Não foi possível carregar a sessão.", // N045

  // Participantes
  reloadParticipants: "Recarregar participantes", // P067
  registered: "Cadastrado", // P068
  pending: "Pendente", // P069
  editing: "Editando", // N046
  codeLabel: "Código:", // P070
  noParticipants: "Nenhum participante cadastrado.", // P071
  displayName: "Nome de exibição", // P072
  participantCode: "Código do participante", // P073
  registerSlot: (slot: string) => `Cadastrar ${slot}`, // P075
  fillNameAndCode: "Preencha o nome e o código do participante.", // P076
  slotRegistered: (slot: string) => `${slot} cadastrado com sucesso.`, // P077
  saveParticipantFailed: "Não foi possível salvar o participante.", // P078
  startSession: "Iniciar sessão", // P080
  registerBothToStart: "Cadastre P1 e P2 para poder iniciar.", // P081
  startSessionTitle: "Iniciar a sessão?", // P082
  checkCodes: "Confira os códigos. Eles são a identificação das crianças na planilha de dados.", // P083
  codeWord: "código", // P084
  afterStartWarning: "Depois de iniciar, não dá para corrigir os participantes nem apagar a sessão.", // P085
  sessionStarted: "Sessão iniciada. Os participantes receberão a história automaticamente.", // P086
  edit: "Editar", // N047
  editSlotAria: (slot: string) => `Editar ${slot}`, // N048
  slotUpdated: (slot: string) => `${slot} atualizado. O link de acesso continua o mesmo.`, // N049
  editStarted: "A sessão já foi iniciada: os participantes não podem mais ser editados.", // N050
  duplicateCode: "Já existe um participante com esse código nesta sessão.", // N051
  linkStaysSame: "O link de acesso da criança continua o mesmo depois de salvar.", // N052
  finishEditFirst: "Salve ou cancele a edição antes de iniciar.", // N053
  editUntilStart: "Dá para editar os participantes até iniciar. Depois, nome e código ficam fixos nos dados.", // N054

  // Acesso dos participantes
  participantAccess: "Acesso dos participantes", // P087
  participantAccessHelp: "Cada participante deve abrir o seu próprio link para entrar no jogo.", // P088
  loadingAccess: "Carregando acessos", // P089
  registerToGetAccess: "Cadastre os participantes para gerar os acessos.", // P090
  accessOf: (slot: string) => `Acesso de ${slot}`, // P091
  accessLink: "Link de acesso", // P092
  copyLink: "Copiar link", // P093
  copied: "Copiado ✓", // N055
  linkCopied: (slot: string, name: string) => `Link de ${slot} (${name}) copiado`, // P094
  copyManually: "Não deu para copiar sozinho. Selecione e copie o link no campo acima.", // P095
  loadAccessFailed: "Não foi possível carregar os acessos.", // P096

  // Monitoramento
  currentAttempt: "Tentativa atual", // P097
  attemptsCreated: "Tentativas criadas", // P098
  finalized: "Finalizadas", // P099
  confirmedByPair: "Confirmadas pela dupla", // P100
  refreshPanel: "Atualizar painel", // P101
  loadingPanel: "Carregando painel", // P102
  panelRefreshFailed: "Não foi possível atualizar o painel.", // P103
  lastGoodData: "Os dados abaixo são da última atualização bem-sucedida.", // P104
  panelRetrying: "O painel continua tentando sozinho a cada poucos segundos.", // P105
  sessionProgress: "Progresso da sessão", // P106
  progressLegend: "Finalizadas: resultado resolvido. Confirmadas: os dois participantes já confirmaram o resultado.", // P107
  startEnd: (start: string, end: string) => `Início: ${start} · Encerramento: ${end}`, // P108
  stageWaitingSession: "Aguardando início", // P040
  stageJudgment: "Respondendo justo/injusto", // P109
  stageWaitingJudgment: "Aguardando julgamento do parceiro", // P110
  stagePunishment: "Respondendo punir/não punir", // P111
  stageWaitingPunishment: "Aguardando punição do parceiro", // P112
  stageResult: "Visualizando resultado", // P113
  stageWaitingResult: "Aguardando confirmação do parceiro", // P114
  stageCompleted: "Concluído", // P115
  stageUnknown: "Estado desconhecido", // P116
  firstAccess: "Primeiro acesso:", // P117
  notAccessedYet: "Ainda não acessou", // P118
  lastAccess: "Último acesso:", // P119
  participantNotRegistered: "Participante não cadastrado.", // P120
  exportData: "Exportar dados", // P121
  exportHelp: "Os arquivos são gerados pelo servidor a partir das tentativas registradas. Exportar antes do encerramento traz apenas o que já foi resolvido.", // P122
  downloadFullCsv: "Baixar CSV completo", // P123
  downloadModelCsv: "Baixar CSV para modelagem", // P124
  downloading: "Baixando...", // P125
  exportFailed: "Não foi possível exportar os dados da sessão.", // P126
  lastUpdate: "Última atualização:", // P127
  sessionEnded: "Sessão encerrada.", // P128
  autoRefresh: "Atualização automática a cada 2 segundos.", // P129
  // Acompanhamento da partida (monitor, 29/11) — IDs M001–M027 na planilha de validação
  conditionName: { A: "Consenso", B: "Punir igual; não punir desigual", C: "Punir desigual; não punir igual" } as Record<"A" | "B" | "C", string>, // M001–M003
  monitorCurrentBlock: (label: string, condition: string) => `Bloco atual: ${label} · ${condition}`, // M004
  monitorLastBlock: (label: string, condition: string) => `Último bloco: ${label} · ${condition}`, // M029
  monitorBlockHint: "Os outros blocos aparecem no gráfico.", // M005
  monitorColStory: "História", // M006
  monitorColJudged: "Julgou", // M007
  monitorColPunished: "Puniu?", // M008
  monitorColResult: "Resultado", // M009
  monitorColPair: "Dupla", // M010
  monitorColGroupCoins: "Moedas do grupo", // M011
  monitorFair: "Justa", // M012
  monitorUnfair: "Injusta", // M013
  monitorYes: "Sim", // M014
  monitorNo: "Não", // M015
  monitorEqual: "igual", // M016
  monitorUnequal: "desigual", // M017
  monitorAgreePunish: "Acordo: puniram", // M018
  monitorAgreeNoPunish: "Acordo: não puniram", // M019
  monitorDisagreement: "Desacordo", // M020
  monitorAnswering: "respondendo…", // M021
  monitorCurrentAttempt: "Tentativa atual", // M022
  chartTitle: "Frequência cumulada de consequências culturais", // M023
  chartLegend: "C = consequências culturais · D = desacordos, por bloco", // M024
  chartAxisX: "Tentativas", // M025
  chartAxisY: "Frequência cumulada", // M026
  chartAria: (count: number, attempt: number | null) =>
    attempt === null
      ? "Nenhuma tentativa finalizada ainda."
      : `${count} consequências culturais até a tentativa ${attempt}, de 64.`, // M027
  monitorLoadFailed: "Não foi possível atualizar o acompanhamento da partida.", // M028
};

export type PanelStrings = typeof pt;

// Proposta em norueguês (bokmål) — a Luiza valida antes de valer para a coleta.
const no: PanelStrings = {
  appName: "Hub de Pesquisa",
  email: "E-post",
  emailPlaceholder: "forsker@universitet.no",
  password: "Passord",
  showPassword: "Vis passord",
  hidePassword: "Skjul passord",
  signIn: "Logg inn",
  tryAgain: "Prøv igjen",
  refresh: "Oppdater",
  back: "Tilbake",
  cancel: "Avbryt",
  save: "Lagre",
  saving: "Lagrer...",
  wait: "Vent litt...",
  loading: "Laster inn...",
  connectionError: "Feil ved tilkobling til serveren.",
  networkError:
    "Fikk ikke kontakt med serveren. Sjekk internettforbindelsen og prøv igjen. Hvis systemet har stått i ro, kan det ta noen sekunder før det våkner.",
  signInAgain: "Logg inn på nytt for å fortsette.",
  sessionExpired: "Innloggingen har utløpt. Logg inn på nytt.",
  loadDataError: "Kunne ikke laste inn data fra serveren.",
  invalidServerResponse: "Serveren sendte et ugyldig svar.",
  notValidatedBanner: "Den norske teksten er under validering.",
  languageSwitchLabel: "Språk i panelet",

  loginSubtitle: "Logg inn for å administrere eksperimentene dine",
  signingIn: "Logger inn...",
  noAccount: "Har du ikke konto?",
  createAccount: "Opprett konto",
  loginFailed: "Kunne ikke logge inn.",

  registerSubtitle: "Opprett forskerkontoen din for å administrere eksperimentene dine",
  registrationClosed: "Registreringen er stengt",
  registrationClosedBody: "Forskerkontoer opprettes foreløpig av teamet som har ansvar for studien.",
  registrationClosedHelp: "Hvis du er med i forskningen og ikke har tilgang ennå, kan du be studieansvarlig om innloggingsopplysninger.",
  goToLogin: "Gå til innlogging",
  fullName: "Fullt navn",
  passwordMin: (n) => `Minst ${n} tegn.`,
  repeatPassword: "Gjenta passord",
  creatingAccount: "Oppretter konto...",
  haveAccount: "Har du allerede konto?",
  passwordTooShort: (n) => `Passordet må ha minst ${n} tegn.`,
  passwordsDontMatch: "Passordene er ikke like.",
  registerFailed: "Kunne ikke opprette kontoen.",

  researcherFallback: "Forsker",
  signOut: "Logg ut",

  sessions: "Økter",
  sessionsSubtitle: "Administrer og følg deltakernes økter",
  noSessions: "Ingen registrerte økter",
  noSessionsHelp: "Opprett den første økten for å lage tilgangslenker til deltakerne.",
  colSession: "Økt",
  colStatus: "Status",
  colCreated: "Opprettet",
  colSequence: "Sekvens",
  colLanguage: "Språk",
  colActions: "Handlinger",
  statusWaiting: "Venter på start",
  statusInProgress: "Pågår",
  statusCompleted: "Fullført",
  delete: "Slett",
  deleteSessionAria: (name) => `Slett økten ${name}`,
  deleteSessionTitle: "Vil du slette økten?",
  deleteSessionBodyBefore: "Økten",
  deleteSessionBodyAfter:
    "og deltakerne som er registrert i den, blir slettet. Økten er ikke startet, så ingen svar fra barn går tapt. Dette kan ikke angres.",
  deleting: "Sletter...",
  deleteSession: "Slett økt",
  sessionDeleted: (name) => `Økten «${name}» er slettet`,
  deleteStarted: "Denne økten er allerede startet og kan ikke lenger slettes.",
  deleteGone: "Denne økten finnes ikke lenger. Listen er oppdatert.",
  deleteFailed: "Kunne ikke slette økten.",

  createSession: "Opprett økt",
  createSessionSubtitle: "Angi navn, betingelse for hver blokk, språk og instruksjonsvideo.",
  sessionName: "Øktnavn",
  blockConditions: "Betingelse for hver blokk",
  shortcuts: "Snarveier:",
  fillBlocksWith: (seq) => `Fyll blokkene med ${seq}`,
  block: "Blokk",
  sequenceLabel: "Sekvens:",
  creating: "Oppretter...",
  createFailed: "Kunne ikke opprette økten.",
  gameLanguage: "Spillets språk",
  langPortuguese: "Portugisisk",
  langNorwegian: "Norsk",
  textsInValidation: "tekst under validering",
  norwegianWarning: "Den norske teksten er ennå ikke godkjent av forskningsansvarlig. Bruk den bare til testing, ikke med barn.",
  languageFixedHelp: "Kan ikke endres etter at økten er opprettet. Navnene på figurene og barna oversettes ikke.",
  summary: "Sammendrag:",
  withVideo: "med video",
  chooseVideoShort: "velg video",
  withoutVideo: "uten video",
  uploadingVideo: "Laster opp video…",

  introVideo: "Instruksjonsvideo",
  showIntroVideo: "Vis instruksjonsvideo for barna",
  showIntroVideoHelp: "Av: barna ser ikke knappen for å se videoen.",
  whichVideo: "Hvilken video",
  previewVideo: "Forhåndsvis",
  loadingVideos: "Laster inn videoer…",
  chooseVideo: "Velg video",
  noVideosYet: "Ingen videoer lastet opp ennå",
  yourVideos: "Videoer du har lastet opp",
  uploadNewVideo: "Last opp ny video… (åpner filene på datamaskinen)",
  uploadUnavailable: "Opplasting av filer er ikke tilgjengelig akkurat nå",
  videoTypeNotAccepted: "Filtypen godtas ikke. Last opp .mp4 eller .webm.",
  videoTooBig: (mb) => `Filen er større enn ${mb}.`,
  videoName: "Navn på videoen (vises i listen)",
  cancelUpload: "Avbryt opplasting",
  uploadProgress: "Opplasting av videoen",
  videoHelpUpload: (mb) => `Økten lagrer den valgte videoen. Filer i .mp4 eller .webm, opptil ${mb}.`,
  videoHelpNoUpload: "Økten lagrer den valgte videoen. Opplasting av nye filer er ikke tilgjengelig akkurat nå.",
  loadVideosFailed: "Kunne ikke laste inn videoene dine.",
  uploadFailed: "Kunne ikke laste opp videoen.",
  uploadPutFailed: "Opplastingen av filen mislyktes. Prøv igjen.",
  of: "av",
  videoOff: "Av",
  defaultVideoName: "Instruksjonsvideo",

  backToSessions: "Økter",
  sequenceWord: "Sekvens",
  languageWord: "Språk",
  tabParticipants: "Deltakere",
  tabMonitor: "Oppfølging",
  loadSessionFailed: "Kunne ikke laste inn økten.",

  reloadParticipants: "Last inn deltakerne på nytt",
  registered: "Registrert",
  pending: "Venter",
  editing: "Redigerer",
  codeLabel: "Kode:",
  noParticipants: "Ingen registrerte deltakere.",
  displayName: "Visningsnavn",
  participantCode: "Deltakerkode",
  registerSlot: (slot) => `Registrer ${slot}`,
  fillNameAndCode: "Fyll inn navnet og koden til deltakeren.",
  slotRegistered: (slot) => `${slot} er registrert.`,
  saveParticipantFailed: "Kunne ikke lagre deltakeren.",
  startSession: "Start økten",
  registerBothToStart: "Registrer P1 og P2 for å kunne starte.",
  startSessionTitle: "Vil du starte økten?",
  checkCodes: "Kontroller kodene. De identifiserer barna i datafilen.",
  codeWord: "kode",
  afterStartWarning: "Når økten er startet, kan du ikke rette deltakerne eller slette økten.",
  sessionStarted: "Økten er startet. Deltakerne får historien automatisk.",
  edit: "Rediger",
  editSlotAria: (slot) => `Rediger ${slot}`,
  slotUpdated: (slot) => `${slot} er oppdatert. Tilgangslenken er den samme.`,
  editStarted: "Økten er allerede startet: deltakerne kan ikke lenger redigeres.",
  duplicateCode: "Det finnes allerede en deltaker med denne koden i økten.",
  linkStaysSame: "Barnets tilgangslenke er den samme etter at du lagrer.",
  finishEditFirst: "Lagre eller avbryt redigeringen før du starter.",
  editUntilStart: "Du kan redigere deltakerne til økten starter. Etterpå er navn og kode låst i dataene.",

  participantAccess: "Deltakernes tilgang",
  participantAccessHelp: "Hver deltaker må åpne sin egen lenke for å komme inn i spillet.",
  loadingAccess: "Laster inn tilganger",
  registerToGetAccess: "Registrer deltakerne for å lage tilgangene.",
  accessOf: (slot) => `Tilgang for ${slot}`,
  accessLink: "Tilgangslenke",
  copyLink: "Kopier lenke",
  copied: "Kopiert ✓",
  linkCopied: (slot, name) => `Lenken til ${slot} (${name}) er kopiert`,
  copyManually: "Kunne ikke kopiere automatisk. Merk og kopier lenken i feltet over.",
  loadAccessFailed: "Kunne ikke laste inn tilgangene.",

  currentAttempt: "Nåværende forsøk",
  attemptsCreated: "Opprettede forsøk",
  finalized: "Avsluttede",
  confirmedByPair: "Bekreftet av paret",
  refreshPanel: "Oppdater panelet",
  loadingPanel: "Laster inn panelet",
  panelRefreshFailed: "Kunne ikke oppdatere panelet.",
  lastGoodData: "Dataene nedenfor er fra siste vellykkede oppdatering.",
  panelRetrying: "Panelet prøver automatisk på nytt med få sekunders mellomrom.",
  sessionProgress: "Fremdrift i økten",
  progressLegend: "Avsluttede: resultatet er klart. Bekreftede: begge deltakerne har bekreftet resultatet.",
  startEnd: (start, end) => `Start: ${start} · Slutt: ${end}`,
  stageWaitingSession: "Venter på start",
  stageJudgment: "Svarer rettferdig/urettferdig",
  stageWaitingJudgment: "Venter på partnerens vurdering",
  stagePunishment: "Svarer straffe/ikke straffe",
  stageWaitingPunishment: "Venter på partnerens straffevalg",
  stageResult: "Ser på resultatet",
  stageWaitingResult: "Venter på partnerens bekreftelse",
  stageCompleted: "Ferdig",
  stageUnknown: "Ukjent status",
  firstAccess: "Første tilgang:",
  notAccessedYet: "Har ikke logget inn ennå",
  lastAccess: "Siste tilgang:",
  participantNotRegistered: "Deltakeren er ikke registrert.",
  exportData: "Eksporter data",
  exportHelp: "Filene lages av serveren ut fra de registrerte forsøkene. Eksporterer du før økten er slutt, får du bare det som allerede er avgjort.",
  downloadFullCsv: "Last ned fullstendig CSV",
  downloadModelCsv: "Last ned CSV for modellering",
  downloading: "Laster ned...",
  exportFailed: "Kunne ikke eksportere dataene fra økten.",
  lastUpdate: "Sist oppdatert:",
  sessionEnded: "Økten er avsluttet.",
  autoRefresh: "Oppdateres automatisk hvert 2. sekund.",
  conditionName: { A: "Konsensus", B: "Straffe lik; ikke straffe ulik", C: "Straffe ulik; ikke straffe lik" },
  monitorCurrentBlock: (label: string, condition: string) => `Gjeldende blokk: ${label} · ${condition}`,
  monitorLastBlock: (label: string, condition: string) => `Siste blokk: ${label} · ${condition}`,
  monitorBlockHint: "De andre blokkene vises i grafen.",
  monitorColStory: "Historie",
  monitorColJudged: "Vurderte",
  monitorColPunished: "Straffet?",
  monitorColResult: "Resultat",
  monitorColPair: "Paret",
  monitorColGroupCoins: "Gruppens mynter",
  monitorFair: "Rettferdig",
  monitorUnfair: "Urettferdig",
  monitorYes: "Ja",
  monitorNo: "Nei",
  monitorEqual: "lik",
  monitorUnequal: "ulik",
  monitorAgreePunish: "Enige: straffet",
  monitorAgreeNoPunish: "Enige: straffet ikke",
  monitorDisagreement: "Uenige",
  monitorAnswering: "svarer…",
  monitorCurrentAttempt: "Gjeldende forsøk",
  chartTitle: "Kumulativ frekvens av kulturelle konsekvenser",
  chartLegend: "C = kulturelle konsekvenser · D = uenigheter, per blokk",
  chartAxisX: "Forsøk",
  chartAxisY: "Kumulativ frekvens",
  chartAria: (count: number, attempt: number | null) =>
    attempt === null
      ? "Ingen forsøk er fullført ennå."
      : `${count} kulturelle konsekvenser fram til forsøk ${attempt} av 64.`,
  monitorLoadFailed: "Kunne ikke oppdatere oppfølgingen av spillet.",
};

export const panelTranslations: Record<PanelLang, PanelStrings> = { pt, no };

// ---------------------------------------------------------------------------
// Idioma atual
// ---------------------------------------------------------------------------

export function getPanelLang(): PanelLang {
  try {
    return localStorage.getItem(STORAGE_KEY) === "no" ? "no" : "pt";
  } catch {
    return "pt";
  }
}

/** Textos no idioma atual, para código fora de componentes (ex.: researcher-api.ts). */
export function panelText(): PanelStrings {
  return panelTranslations[getPanelLang()];
}

export function panelLocale(lang: PanelLang = getPanelLang()): string {
  return lang === "no" ? "nb-NO" : "pt-BR";
}

/** Data e hora curtas no formato do idioma do painel. */
export function formatPanelDate(value: string | Date | null | undefined, lang: PanelLang = getPanelLang()): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(panelLocale(lang), { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

type PanelLangContextValue = { lang: PanelLang; setLang: (lang: PanelLang) => void };

const PanelLangContext = createContext<PanelLangContextValue>({ lang: "pt", setLang: () => {} });

export function PanelLangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<PanelLang>(getPanelLang);
  const setLang = useCallback((next: PanelLang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sem localStorage a escolha vale só até recarregar a página.
    }
    setLangState(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "no" ? "nb" : "pt-BR";
  }, [lang]);
  return createElement(PanelLangContext.Provider, { value: { lang, setLang } }, children);
}

export function usePanelLang(): PanelLangContextValue {
  return useContext(PanelLangContext);
}

/** Textos do painel no idioma escolhido (re-renderiza ao trocar). */
export function usePanelT(): PanelStrings {
  return panelTranslations[useContext(PanelLangContext).lang];
}

// ---------------------------------------------------------------------------
// Mensagens do servidor
// O backend responde em português. No modo norueguês, as mensagens conhecidas
// são traduzidas aqui; as desconhecidas aparecem como vieram.
// ---------------------------------------------------------------------------

const SERVER_MESSAGES_NO: [RegExp, string][] = [
  [/^Credenciais inválidas\.?$/, "Ugyldig e-post eller passord."],
  [/^Informe seu nome\.?$/, "Skriv inn navnet ditt."],
  [/^Informe um e-mail válido\.?$/, "Skriv inn en gyldig e-postadresse."],
  [/^A senha precisa ter pelo menos (\d+) caracteres\.?$/, "Passordet må ha minst $1 tegn."],
  [/^A senha é longa demais \(máximo de (\d+) caracteres\)\.?$/, "Passordet er for langt (maks $1 tegn)."],
  [/^O nome pode ter no máximo (\d+) caracteres\.?$/, "Navnet kan ha maks $1 tegn."],
  [/^O cadastro está fechado no momento\.?$/, "Registreringen er stengt akkurat nå."],
  [/^Este e-mail já tem cadastro\. Tente entrar\.?$/, "Denne e-postadressen er allerede registrert. Prøv å logge inn."],
  [/^Conflito: registro duplicado\.?$/, "Konflikt: registreringen finnes allerede."],
  [/já foi iniciada: os participantes não podem mais ser editados/, "Økten er allerede startet: deltakerne kan ikke lenger redigeres."],
  [/já foi iniciada e não pode ser apagada/, "Denne økten er allerede startet og kan ikke lenger slettes."],
  [/^Session não encontrada/, "Økten ble ikke funnet."],
  [/^Recurso não encontrado\.?$/, "Fant ikke det du ba om."],
  [/^Dê um nome ao vídeo\.?$/, "Gi videoen et navn."],
  [/^O nome do vídeo pode ter até (\d+) caracteres\.?$/, "Navnet på videoen kan ha opptil $1 tegn."],
  [/^Envio de arquivo indisponível no momento\.?$/, "Opplasting av filer er ikke tilgjengelig akkurat nå."],
  [/^Envio não encontrado\. Tente enviar o arquivo de novo\.?$/, "Fant ikke opplastingen. Prøv å laste opp filen på nytt."],
  [/^O arquivo passa de 200 MB\.?$/, "Filen er større enn 200 MB."],
  [/^Tamanho do arquivo inválido\.?$/, "Ugyldig filstørrelse."],
  [/^Tipo não aceito\. Envie \.mp4 ou \.webm\.?$/, "Filtypen godtas ikke. Last opp .mp4 eller .webm."],
  [/^Vídeo de instrução não encontrado\.?$/, "Fant ikke instruksjonsvideoen."],
  [/^Escolha o vídeo de instrução ou desligue o vídeo\.?$/, "Velg instruksjonsvideo eller slå av videoen."],
  [/^Erro interno do servidor\.?$/, "Intern feil på serveren."],
];

/** Mensagem de erro no idioma do painel (as do servidor vêm em português). */
export function translateServerMessage(message: string, lang: PanelLang = getPanelLang()): string {
  if (lang !== "no") return message;
  for (const [pattern, replacement] of SERVER_MESSAGES_NO) {
    const match = message.match(pattern);
    if (match) return replacement.replace(/\$(\d)/g, (_, i: string) => match[Number(i)] ?? "");
  }
  return message;
}
