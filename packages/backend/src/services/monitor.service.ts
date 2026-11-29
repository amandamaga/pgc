/**
 * monitor.service.ts
 * Dados do monitoramento ao vivo da sessão (painel da pesquisadora):
 * a tabela do bloco atual e o gráfico da frequência cumulada de
 * consequências culturais.
 *
 * Reaproveita buildExportRows — a mesma fonte das exportações — sem alterar
 * nada nelas. Devolve valores crus; o texto (Justa, Desacordo…) é montado no
 * front, no idioma do painel.
 */

import type { ExportRow } from '../domain/export.contract';
import type {
  Condition,
  JudgmentResponse,
  PunishmentDecision,
  Culturant,
} from '../domain/experiment.types';
import { buildExportRows } from './export.service';

export type MonitorRow = {
  globalNumber: number;
  blockNumber: number;
  blockLabel: string;
  condition: Condition;
  trial: number;
  distributor: string;
  distributorCoins: number;
  receptorCoins: number;
  p1Judgment: JudgmentResponse | null;
  p2Judgment: JudgmentResponse | null;
  p1Punishment: PunishmentDecision | null;
  p2Punishment: PunishmentDecision | null;
  /** null enquanto a tentativa não terminou */
  culturant: Culturant | null;
  culturalConsequence: 0 | 3 | null;
  groupCoinsAfter: number | null;
};

export type MonitorBlock = {
  blockNumber: number;
  blockLabel: string;
  condition: Condition;
  /** tentativas finalizadas no bloco */
  done: number;
  total: number;
  /** consequências culturais (+3) no bloco */
  culturalConsequences: number;
  /** desacordos no bloco */
  disagreements: number;
};

export type SessionMonitor = {
  /** primeira tentativa ainda não finalizada; null antes de começar ou com tudo finalizado */
  currentAttempt: number | null;
  /** bloco mostrado na tabela: o da tentativa atual, ou o último se tudo terminou */
  currentBlock: number | null;
  rows: MonitorRow[];
  blocks: MonitorBlock[];
};

export function buildSessionMonitor(exportRows: ExportRow[]): SessionMonitor {
  const rows: MonitorRow[] = exportRows.map((r) => ({
    globalNumber: r.globalNumber,
    blockNumber: r.blockNumber,
    blockLabel: r.blockLabel,
    condition: r.condition,
    trial: r.trialInBlock,
    distributor: r.distributorCharacter,
    distributorCoins: r.distributorDistribution,
    receptorCoins: r.receptorDistribution,
    p1Judgment: r.p1Judgment,
    p2Judgment: r.p2Judgment,
    p1Punishment: r.p1Punishment,
    p2Punishment: r.p2Punishment,
    culturant: r.culturant,
    culturalConsequence: r.culturalConsequence,
    groupCoinsAfter: r.groupCoinsAfter,
  }));

  const blocksByNumber = new Map<number, MonitorBlock>();
  for (const row of rows) {
    let block = blocksByNumber.get(row.blockNumber);
    if (!block) {
      block = {
        blockNumber: row.blockNumber,
        blockLabel: row.blockLabel,
        condition: row.condition,
        done: 0,
        total: 0,
        culturalConsequences: 0,
        disagreements: 0,
      };
      blocksByNumber.set(row.blockNumber, block);
    }
    block.total += 1;
    if (row.culturant !== null) block.done += 1;
    if (row.culturalConsequence === 3) block.culturalConsequences += 1;
    if (row.culturant === 'D') block.disagreements += 1;
  }
  const blocks = [...blocksByNumber.values()].sort((a, b) => a.blockNumber - b.blockNumber);

  const current = rows.find((row) => row.culturant === null) ?? null;
  const last = rows.length > 0 ? rows[rows.length - 1] : null;

  return {
    currentAttempt: current?.globalNumber ?? null,
    currentBlock: current?.blockNumber ?? last?.blockNumber ?? null,
    rows,
    blocks,
  };
}

export async function getSessionMonitor(
  sessionId: string,
  researcherId: string,
): Promise<SessionMonitor> {
  const exportRows = await buildExportRows(sessionId, researcherId);
  return buildSessionMonitor(exportRows);
}
