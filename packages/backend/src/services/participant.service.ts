/**
 * participant.service.ts
 * Acesso e estado do participante por accessToken.
 *
 * Não expõe: sequenceVariant, condition, bloco, número/total de rodadas
 * ou accessToken de qualquer participante.
 *
 * As respostas do parceiro (julgamento e punição) SÃO expostas assim que ele
 * responde — ver PartnerView. Regra alterada em 26/10/2026 a pedido da
 * pesquisadora (itens 6 e 7 do e-mail da Luiza).
 */

import { prisma } from '../config/prisma';
import { INITIAL_COINS } from '../domain/experiment.types';
import {
  calculateDistributorFinal,
  calculateDistributorLost,
  classifyDistribution,
} from '../domain/experiment.rules';
import { SessionBootstrapError } from './session.drafts';
import { deriveStage } from './participant.stage';
import type { ParticipantStage, OwnResponse, PartnerStatus } from './participant.stage';
import { resolveSessionIntroVideo } from './intro-video.service';
import type { SessionIntroVideoView } from '../domain/session.options';

export type { ParticipantStage, OwnResponse, PartnerStatus };
export { deriveStage };

export type CurrentAttemptView = {
  id: string;
  endowment: number;
  distributorDistribution: number;
  receptorDistribution: number;
  distributorCharacter: string;
  receptorCharacter: string;
  /**
   * Quantas moedas o distribuidor perde se a dupla punir nesta tentativa.
   * Valor potencial, mostrado na pergunta de punição — calculado com as
   * mesmas regras de experiment.rules.ts usadas por resolveTrial().
   */
  punishmentLoss: number;
};

/**
 * Perda potencial do distribuidor nesta tentativa, sem duplicar a fórmula:
 * compõe classifyDistribution → calculateDistributorFinal →
 * calculateDistributorLost, na mesma ordem de resolveTrial().
 */
function computePunishmentLoss(distributorDistribution: number, receptorDistribution: number): number {
  const distributionType = classifyDistribution(distributorDistribution, receptorDistribution);
  const distributorFinal = calculateDistributorFinal(
    distributionType,
    distributorDistribution,
    receptorDistribution,
  );
  return calculateDistributorLost(distributorDistribution, distributorFinal);
}

/** Dados do resultado observável — apenas consequências visíveis */
export type TrialResultView = {
  ownIndividualCost:    number;
  ownCoinsAfter:        number;
  punishmentApplied:    boolean;
  distributorResult:    { character: string; finalCoins: number; coinsLost: number } | null;
  culturalConsequence:  number;
  groupCoinsAfter:      number;
};

/**
 * Visão do parceiro.
 *
 * `judgment` e `punishment` são preenchidos assim que o PARCEIRO responde a
 * etapa, mesmo que este participante ainda não tenha respondido: a criança vê
 * a escolha do parceiro (justa/injusta, sim/não) e a perda dele antes de
 * decidir. Ficam null só enquanto o parceiro não respondeu.
 *
 * Regra alterada em 26/10/2026 a pedido da pesquisadora (itens 6 e 7 do
 * e-mail da Luiza). Até então seguia o fluxo de setembro ("esta caixa só deve
 * aparecer depois que 'você' responder") e as respostas só eram reveladas
 * depois da própria. A etapa (deriveStage) não muda: continua dependendo só
 * de quem já respondeu.
 *
 * `displayName` é sempre exposto: a dupla joga lado a lado e o fluxo chama o
 * parceiro pelo nome, não pela sigla.
 */
export type PartnerView = {
  slot:        string;
  displayName: string;
  judgment:    string | null;
  punishment:  string | null;
  hasAck:      boolean;
  /** Moedas do parceiro após a última tentativa resolvida; null antes disso. */
  coinsAfter:  number | null;
  /**
   * Segundos desde a última vez que o parceiro consultou o próprio estado
   * (lastSeenAt), calculados no servidor para não depender do relógio do
   * dispositivo do participante. Null se o parceiro nunca foi visto.
   *
   * lastSeenAt é atualizado por qualquer consulta de estado (getParticipantState)
   * e pelo heartbeat (touchParticipant, POST /participant/heartbeat), que o
   * front envia em todas as telas. Com o heartbeat ativo, este valor fica
   * abaixo do intervalo de envio enquanto o parceiro está com a página aberta;
   * o limite para considerar o parceiro desconectado é decidido no front.
   */
  secondsSinceSeen: number | null;
};

/**
 * A própria resposta desta tentativa. Devolvida para que a tela possa mostrar
 * a escolha já feita sem guardar estado no navegador — um refresh no meio da
 * tentativa não perde o que a criança marcou.
 */
export type OwnView = {
  judgment:   string | null;
  punishment: string | null;
  hasAck:     boolean;
};

/**
 * Saldos correntes, sempre presentes.
 *
 * O `trialResult` só existe quando a tentativa atual já foi resolvida, mas a
 * tela mostra as moedas o tempo todo — inclusive durante o julgamento. Estes
 * valores vêm da última tentativa resolvida da sessão, ou do estado inicial
 * quando nenhuma foi.
 */
export type BalancesView = {
  ownCoins:     number;
  partnerCoins: number;
  groupCoins:   number;
};

export type ParticipantStateResult = {
  participant: {
    id:              string;
    slot:            string;
    displayName:     string;
    participantCode: string;
    joinedAt:        Date | null;
    lastSeenAt:      Date | null;
    createdAt:       Date;
  };
  session: {
    id: string;
    name: string;
    status: string;
    /** Idioma do jogo, fixo na sessão: 'pt-BR' | 'no-NO'. */
    language: string;
    /** Vídeo de instrução da sessão; null = sessão sem vídeo. */
    introVideo: SessionIntroVideoView;
  };
  stage:          ParticipantStage;
  currentAttempt: CurrentAttemptView | null;
  trialResult:    TrialResultView | null;
  partner:        PartnerView | null;
  own:            OwnView;
  balances:       BalancesView;
};

// ---------------------------------------------------------------------------
// Helper: carrega o attempt ativo e a resposta do próprio participante
// "Ativo" = sem completedAt E sem ambos os acks dados
// ---------------------------------------------------------------------------

async function loadActiveAttemptForParticipant(sessionId: string, participantId: string) {
  // Attempt ativo: ou sem completedAt (ainda não finalizado)
  // ou finalizado mas pelo menos um participante ainda não deu ack
  const attempt = await prisma.attempt.findFirst({
    where: {
      sessionId,
      OR: [
        { completedAt: null },
        {
          completedAt: { not: null },
          trialRecord: { isNot: null },
          // tem attempt finalizado onde nem todos deram ack
          responses: {
            some: { resultAcknowledgedAt: null },
          },
        },
      ],
    },
    orderBy: { globalNumber: 'asc' },
    select: {
      id: true,
      endowment: true,
      distributorDistribution: true,
      receptorDistribution: true,
      distributorCharacter: true,
      receptorCharacter: true,
      completedAt: true,
      trialRecord: {
        select: {
          p1IndividualCost: true,
          p2IndividualCost: true,
          p1CoinsAfter: true,
          p2CoinsAfter: true,
          punishmentApplied: true,
          distributorFinal: true,
          distributorLost: true,
          culturalConsequence: true,
          groupCoinsAfter: true,
        },
      },
      responses: {
        select: {
          sessionParticipantId: true,
          judgment:             true,
          punishment:           true,
          resultAcknowledgedAt: true,
        },
      },
    },
  });

  return attempt;
}

// ---------------------------------------------------------------------------
// touchParticipant (heartbeat)
// ---------------------------------------------------------------------------

/**
 * Marca o participante como presente agora (lastSeenAt) sem ler nem devolver
 * o estado da sessão. É o heartbeat que o front envia em TODAS as telas —
 * inclusive durante o próprio turno (julgando/punindo), quando ele não faz
 * polling de estado — para que o parceiro não veja falso aviso de desconexão.
 *
 * Uma única escrita, independente do estágio. Não mexe em joinedAt: o
 * primeiro acesso sempre passa por getParticipantState (GET /participant/me),
 * que é quem preenche esse campo.
 *
 * Lança SessionBootstrapError se o token não pertencer a nenhum participante.
 */
export async function touchParticipant(accessToken: string): Promise<void> {
  const now = new Date();

  const touched = await prisma.sessionParticipant.updateMany({
    where: { accessToken },
    data:  { lastSeenAt: now },
  });

  if (touched.count === 0) {
    throw new SessionBootstrapError('Token inválido ou participante não encontrado.');
  }
}

// ---------------------------------------------------------------------------
// Sessão como a criança a vê: idioma e vídeo de instrução (F9 v2)
// ---------------------------------------------------------------------------

const SESSION_VIEW_SELECT = {
  id: true, name: true, status: true, language: true, introVideoEnabled: true,
  introVideo: { select: { kind: true, ref: true } },
} as const;

type SessionViewRow = {
  id: string; name: string; status: string; language: string;
  introVideoEnabled: boolean;
  introVideo: { kind: 'UPLOAD' | 'BUILTIN'; ref: string } | null;
};

function toSessionView(session: SessionViewRow): ParticipantStateResult['session'] {
  return {
    id: session.id,
    name: session.name,
    status: session.status,
    language: session.language,
    introVideo: resolveSessionIntroVideo(session),
  };
}

/**
 * Idioma e vídeo da sessão para a tela de entrada (nome e vídeo), antes de a
 * criança começar. Não marca presença nem joinedAt: abrir o link não conta
 * como entrar no jogo.
 */
export async function getParticipantSessionInfo(accessToken: string) {
  const sp = await prisma.sessionParticipant.findUnique({
    where: { accessToken },
    select: { joinedAt: true, session: { select: SESSION_VIEW_SELECT } },
  });
  if (!sp) {
    throw new SessionBootstrapError('Token inválido ou participante não encontrado.');
  }
  const view = toSessionView(sp.session);
  // joined: esta criança já entrou no jogo antes (apertou COMEÇAR; joinedAt é
  // gravado na primeira consulta de estado). Quem reabre o link depois disso
  // volta direto ao jogo, sem a tela de nome (melhoria de 28/11/2026). Quem
  // nunca entrou passa pela tela de nome e pelo vídeo, mesmo com a sessão
  // já iniciada.
  return { language: view.language, introVideo: view.introVideo, status: view.status, joined: sp.joinedAt !== null };
}

// ---------------------------------------------------------------------------
// getParticipantState
// ---------------------------------------------------------------------------

export async function getParticipantState(accessToken: string): Promise<ParticipantStateResult> {
  const now = new Date();

  const sp = await prisma.sessionParticipant.findUnique({
    where: { accessToken },
    include: { session: { select: SESSION_VIEW_SELECT } },
  });

  if (!sp) {
    throw new SessionBootstrapError('Token inválido ou participante não encontrado.');
  }
  const sessionView = toSessionView(sp.session);

  // Atualizar joinedAt (só no primeiro acesso) e lastSeenAt (sempre)
  await prisma.sessionParticipant.update({
    where: { id: sp.id },
    data: { joinedAt: sp.joinedAt ?? now, lastSeenAt: now },
  });

  // O parceiro da dupla. O nome está sempre disponível; as respostas são
  // reveladas assim que o parceiro responde (ver PartnerView).
  const partnerRecord = await prisma.sessionParticipant.findFirst({
    where: { sessionId: sp.sessionId, id: { not: sp.id } },
    select: { id: true, slot: true, displayName: true, lastSeenAt: true },
  });
  const partnerIdentity = partnerRecord
    ? { slot: partnerRecord.slot, displayName: partnerRecord.displayName }
    : null;
  const partnerSecondsSinceSeen = partnerRecord?.lastSeenAt
    ? Math.max(0, Math.floor((now.getTime() - partnerRecord.lastSeenAt.getTime()) / 1000))
    : null;

  // Saldo corrente: última tentativa resolvida da sessão, ou o estado inicial.
  const isP1Slot = sp.slot === 'P1';
  const lastResolved = await prisma.attempt.findFirst({
    where: { sessionId: sp.sessionId, trialRecord: { isNot: null } },
    orderBy: { globalNumber: 'desc' },
    select: {
      trialRecord: {
        select: { p1CoinsAfter: true, p2CoinsAfter: true, groupCoinsAfter: true },
      },
    },
  });
  const lastTr = lastResolved?.trialRecord ?? null;
  const balances: BalancesView = {
    ownCoins:     lastTr ? (isP1Slot ? lastTr.p1CoinsAfter : lastTr.p2CoinsAfter) : INITIAL_COINS,
    partnerCoins: lastTr ? (isP1Slot ? lastTr.p2CoinsAfter : lastTr.p1CoinsAfter) : INITIAL_COINS,
    groupCoins:   lastTr ? lastTr.groupCoinsAfter : 0,
  };

  const sessionStatus = sp.session.status;

  if (sessionStatus === 'WAITING' || sessionStatus === 'COMPLETED') {
    const stage = deriveStage(sessionStatus, false, null, null, false);
    return {
      participant: {
        id: sp.id, slot: sp.slot, displayName: sp.displayName,
        participantCode: sp.participantCode,
        joinedAt: sp.joinedAt ?? now, lastSeenAt: now, createdAt: sp.createdAt,
      },
      session: sessionView,
      stage,
      currentAttempt: null,
      trialResult:    null,
      partner: partnerIdentity
        ? { ...partnerIdentity, judgment: null, punishment: null, hasAck: false, coinsAfter: null, secondsSinceSeen: partnerSecondsSinceSeen }
        : null,
      own: { judgment: null, punishment: null, hasAck: false },
      balances,
    };
  }

  // IN_PROGRESS: carregar attempt ativo
  const attempt = await loadActiveAttemptForParticipant(sp.sessionId, sp.id);

  let currentAttempt: CurrentAttemptView | null = null;
  let trialResult:    TrialResultView | null    = null;
  let ownResponse:    OwnResponse               = null;
  let partnerStatus:  PartnerStatus | null      = null;
  let partnerView:    PartnerView | null        = partnerIdentity
    ? { ...partnerIdentity, judgment: null, punishment: null, hasAck: false, coinsAfter: null, secondsSinceSeen: partnerSecondsSinceSeen }
    : null;
  let ownView:        OwnView                   = { judgment: null, punishment: null, hasAck: false };

  if (attempt) {
    currentAttempt = {
      id:                      attempt.id,
      endowment:               attempt.endowment,
      distributorDistribution: attempt.distributorDistribution,
      receptorDistribution:    attempt.receptorDistribution,
      distributorCharacter:    attempt.distributorCharacter,
      receptorCharacter:       attempt.receptorCharacter,
      punishmentLoss:          computePunishmentLoss(
        attempt.distributorDistribution,
        attempt.receptorDistribution,
      ),
    };

    // Resposta do próprio participante
    type RawResponse = typeof attempt.responses[number];
    const ownRaw = attempt.responses.find((r: RawResponse) => r.sessionParticipantId === sp.id);
    ownResponse = ownRaw
      ? { judgment: ownRaw.judgment, punishment: ownRaw.punishment,
          resultAcknowledgedAt: ownRaw.resultAcknowledgedAt }
      : null;

    ownView = {
      judgment:   ownRaw?.judgment   ?? null,
      punishment: ownRaw?.punishment ?? null,
      hasAck:     !!(ownRaw?.resultAcknowledgedAt),
    };

    // Status do parceiro (o outro slot)
    const partnerRaw = attempt.responses.find((r: RawResponse) => r.sessionParticipantId !== sp.id);
    partnerStatus = {
      hasJudgment:   !!(partnerRaw?.judgment),
      hasPunishment: !!(partnerRaw?.punishment),
      hasAck:        !!(partnerRaw?.resultAcknowledgedAt),
    };

    // A resposta do parceiro aparece assim que ele responde, sem esperar a
    // própria — regra alterada em 26/10/2026 a pedido da pesquisadora (antes
    // só era revelada depois que este participante respondia a mesma etapa).
    // Vem da mesma tentativa ativa que ownRaw: nunca mistura tentativas.
    if (partnerIdentity) {
      partnerView = {
        ...partnerIdentity,
        judgment:   partnerRaw?.judgment   ?? null,
        punishment: partnerRaw?.punishment ?? null,
        hasAck:     !!(partnerRaw?.resultAcknowledgedAt),
        // Preenchido logo abaixo, quando a tentativa já tem TrialRecord.
        coinsAfter: partnerView?.coinsAfter ?? null,
        secondsSinceSeen: partnerSecondsSinceSeen,
      };
    }

    // Resultado observável (apenas se attempt já foi finalizado com TrialRecord)
    const attemptFinalized = !!(attempt.trialRecord && attempt.completedAt);
    if (attempt.trialRecord && attempt.completedAt) {
      const tr = attempt.trialRecord;
      const isP1 = sp.slot === 'P1';
      const ownCost   = isP1 ? tr.p1IndividualCost : tr.p2IndividualCost;
      const ownCoins  = isP1 ? tr.p1CoinsAfter     : tr.p2CoinsAfter;
      trialResult = {
        ownIndividualCost:   ownCost,
        ownCoinsAfter:       ownCoins,
        punishmentApplied:   tr.punishmentApplied,
        distributorResult:   tr.punishmentApplied
          ? { character: attempt.distributorCharacter,
              finalCoins: tr.distributorFinal,
              coinsLost:  tr.distributorLost }
          : null,
        culturalConsequence: tr.culturalConsequence,
        groupCoinsAfter:     tr.groupCoinsAfter,
      };

      // Moedas do parceiro — desfecho da tentativa, revelado junto com o resto.
      if (partnerView) partnerView.coinsAfter = isP1 ? tr.p2CoinsAfter : tr.p1CoinsAfter;
    }
  }

  const stage = deriveStage(sessionStatus, attempt !== null, ownResponse, partnerStatus, attempt ? !!(attempt.trialRecord && attempt.completedAt) : false);

  return {
    participant: {
      id: sp.id, slot: sp.slot, displayName: sp.displayName,
      participantCode: sp.participantCode,
      joinedAt: sp.joinedAt ?? now, lastSeenAt: now, createdAt: sp.createdAt,
    },
    session: sessionView,
    stage,
    currentAttempt,
    trialResult,
    partner: partnerView,
    own: ownView,
    balances,
  };
}
