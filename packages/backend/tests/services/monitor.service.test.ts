/**
 * monitor.service.test.ts
 * Testa buildSessionMonitor — sem banco, sem I/O.
 */

import { describe, expect, it, vi } from 'vitest';

// monitor.service importa export.service, que importa o Prisma: sem banco aqui.
vi.mock('../../src/config/prisma', () => ({ prisma: {} }));
import { buildSessionMonitor } from '../../src/services/monitor.service';
import type { ExportRow } from '../../src/domain/export.contract';
import type { SessionState } from '../../src/domain/experiment.types';
import { blockLabel } from '../../src/domain/experiment.types';
import { resolveTrial } from '../../src/domain/experiment.rules';
import { REAL_SESSION } from '../fixtures/real-session.reference';

function makeRow(overrides: Partial<ExportRow> = {}): ExportRow {
  const row: ExportRow = {
    sessionId: 'sess-001', sessionName: 'Turma A',
    blockSequence: 'A1-B2-A3-C4', sessionStatus: 'IN_PROGRESS',
    p1ParticipantCode: 'G1P1', p2ParticipantCode: 'G1P2',
    globalNumber: 1, blockNumber: 1, trialInBlock: 1,
    condition: 'A', blockLabel: 'A1',
    endowment: 16,
    distributorCharacter: 'Lucas', receptorCharacter: 'Isaac',
    distributorDistribution: 12, receptorDistribution: 4,
    p1StoryShownAt: null, p1Judgment: null, p1JudgmentAt: null,
    p1Punishment: null, p1PunishmentAt: null,
    p1NextStoryAvailableAt: null, p1ResultAcknowledgedAt: null,
    p2StoryShownAt: null, p2Judgment: null, p2JudgmentAt: null,
    p2Punishment: null, p2PunishmentAt: null,
    p2NextStoryAvailableAt: null, p2ResultAcknowledgedAt: null,
    consensus: null, culturant: null,
    p1IndividualCost: null, p2IndividualCost: null,
    punishmentApplied: null,
    distributorFinal: null, distributorLost: null,
    culturalConsequence: null,
    p1CoinsAfter: null, p2CoinsAfter: null,
    groupCoinsAfter: null, disagreementCountAfter: null,
    attemptStartedAt: null, attemptCompletedAt: null,
    ...overrides,
  };
  if (overrides.blockLabel === undefined) {
    row.blockLabel = blockLabel(row.condition, row.blockNumber);
  }
  return row;
}

describe('buildSessionMonitor — casos simples', () => {
  it('sessão sem tentativas (WAITING): tudo vazio', () => {
    expect(buildSessionMonitor([])).toEqual({
      currentAttempt: null, currentBlock: null, rows: [], blocks: [],
    });
  });

  it('copia os campos da linha de exportação, com respostas parciais', () => {
    const monitor = buildSessionMonitor([
      makeRow({ p1Judgment: 'Unjust', p1Punishment: 'Punish' }),
    ]);
    expect(monitor.rows[0]).toEqual({
      globalNumber: 1, blockNumber: 1, blockLabel: 'A1', condition: 'A',
      trial: 1, distributor: 'Lucas', distributorCoins: 12, receptorCoins: 4,
      p1Judgment: 'Unjust', p2Judgment: null,
      p1Punishment: 'Punish', p2Punishment: null,
      culturant: null, culturalConsequence: null, groupCoinsAfter: null,
    });
  });

  it('não expõe códigos dos participantes nem horários', () => {
    const monitor = buildSessionMonitor([makeRow()]);
    const keys = Object.keys(monitor.rows[0]);
    expect(keys).not.toContain('p1ParticipantCode');
    expect(keys.some((k) => k.endsWith('At'))).toBe(false);
  });

  it('tentativa atual = primeira sem resultado; bloco atual = o dela', () => {
    const monitor = buildSessionMonitor([
      makeRow({ globalNumber: 16, trialInBlock: 16, culturant: 'Cp', culturalConsequence: 3, groupCoinsAfter: 3 }),
      makeRow({ globalNumber: 17, blockNumber: 2, trialInBlock: 1, condition: 'B', p1Judgment: 'Just' }),
      makeRow({ globalNumber: 18, blockNumber: 2, trialInBlock: 2, condition: 'B' }),
    ]);
    expect(monitor.currentAttempt).toBe(17);
    expect(monitor.currentBlock).toBe(2);
  });

  it('tudo finalizado: sem tentativa atual e bloco atual = último', () => {
    const monitor = buildSessionMonitor([
      makeRow({ globalNumber: 1, culturant: 'Cp', culturalConsequence: 3 }),
      makeRow({ globalNumber: 17, blockNumber: 2, condition: 'B', culturant: 'D', culturalConsequence: 0 }),
    ]);
    expect(monitor.currentAttempt).toBeNull();
    expect(monitor.currentBlock).toBe(2);
  });

  it('por bloco: finalizadas, consequências culturais e desacordos', () => {
    const monitor = buildSessionMonitor([
      makeRow({ globalNumber: 1, trialInBlock: 1, culturant: 'Cp', culturalConsequence: 3 }),
      makeRow({ globalNumber: 2, trialInBlock: 2, culturant: 'D', culturalConsequence: 0 }),
      makeRow({ globalNumber: 3, trialInBlock: 3, culturant: 'Cnp', culturalConsequence: 3 }),
      makeRow({ globalNumber: 4, trialInBlock: 4 }),
    ]);
    expect(monitor.blocks).toEqual([
      { blockNumber: 1, blockLabel: 'A1', condition: 'A', done: 3, total: 4, culturalConsequences: 2, disagreements: 1 },
    ]);
  });
});

describe('buildSessionMonitor — sessão real G1P1 (64 tentativas)', () => {
  let state: SessionState = { p1Coins: 80, p2Coins: 80, groupCoins: 0, disagreementCount: 0 };
  const rows: ExportRow[] = REAL_SESSION.map((fx, i) => {
    const { result, nextState } = resolveTrial(fx.input.condition, fx.input.stimulus, fx.input.responses, state);
    state = nextState;
    return makeRow({
      globalNumber: i + 1,
      blockNumber: fx.input.block,
      trialInBlock: fx.input.trialInBlock,
      condition: fx.input.condition,
      culturant: result.culturant,
      culturalConsequence: result.culturalConsequence,
      groupCoinsAfter: nextState.groupCoins,
    });
  });
  const monitor = buildSessionMonitor(rows);

  it('4 blocos de 16, todos finalizados', () => {
    expect(monitor.blocks.map((b) => [b.blockLabel, b.done, b.total])).toEqual([
      ['A1', 16, 16], ['B2', 16, 16], ['A3', 16, 16], ['C4', 16, 16],
    ]);
    expect(monitor.currentAttempt).toBeNull();
    expect(monitor.currentBlock).toBe(4);
  });

  it('consequências culturais e desacordos por bloco batem com a planilha', () => {
    for (const block of monitor.blocks) {
      const expected = REAL_SESSION.filter((fx) => fx.input.block === block.blockNumber);
      expect(block.culturalConsequences)
        .toBe(expected.filter((fx) => fx.expected.culturalConsequence === 3).length);
      expect(block.disagreements)
        .toBe(expected.filter((fx) => fx.expected.disagreement === 1).length);
    }
  });

  it('G.Coins Cum. de cada tentativa bate com a planilha (base do gráfico)', () => {
    monitor.rows.forEach((row, i) => {
      expect(row.groupCoinsAfter).toBe(REAL_SESSION[i].expected.groupCoinsCumulative);
    });
  });
});
