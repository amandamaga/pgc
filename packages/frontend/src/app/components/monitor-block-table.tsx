import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import type { MonitorRow, SessionMonitor } from "../lib/researcher-api";
import { usePanelT, type PanelStrings } from "../lib/panel-i18n";

// Tabela do bloco atual (16 linhas, sem rolagem): o que cada criança respondeu
// em cada tentativa e o resultado da dupla. Os outros blocos estão no gráfico
// e, em detalhe, no CSV.

function judgmentText(T: PanelStrings, value: MonitorRow["p1Judgment"]) {
  if (value === null) return "";
  return value === "Unjust" ? T.monitorUnfair : T.monitorFair;
}

function punishmentText(T: PanelStrings, value: MonitorRow["p1Punishment"]) {
  if (value === null) return "";
  return value === "Punish" ? T.monitorYes : T.monitorNo;
}

function AnswerCell({ text, strong, answering, T }: { text: string; strong: boolean; answering: boolean; T: PanelStrings }) {
  if (text) return <td className={`px-2.5 py-1.5 ${strong ? "font-semibold" : "text-muted-foreground"}`}>{text}</td>;
  if (answering) return <td className="px-2.5 py-1.5 italic text-blue-700">{T.monitorAnswering}</td>;
  return <td className="px-2.5 py-1.5" />;
}

function PairCell({ row, T }: { row: MonitorRow; T: PanelStrings }) {
  if (row.culturant === null) return <td className="px-2.5 py-1.5" />;
  if (row.culturant === "D") {
    return (
      <td className="px-2.5 py-1.5 whitespace-nowrap">
        <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">{T.monitorDisagreement}</span>
      </td>
    );
  }
  return (
    <td className="px-2.5 py-1.5 whitespace-nowrap text-muted-foreground">
      {row.p1Punishment === "Punish" ? T.monitorAgreePunish : T.monitorAgreeNoPunish}
    </td>
  );
}

export function MonitorBlockTable({
  monitor,
  p1Name,
  p2Name,
}: {
  monitor: SessionMonitor;
  p1Name: string;
  p2Name: string;
}) {
  const T = usePanelT();
  const rows = monitor.rows.filter((row) => row.blockNumber === monitor.currentBlock);
  const block = monitor.blocks.find((item) => item.blockNumber === monitor.currentBlock);

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-4 space-y-0">
        <CardTitle className="text-base">
          {block
            ? (monitor.currentAttempt === null ? T.monitorLastBlock : T.monitorCurrentBlock)(block.blockLabel, T.conditionName[block.condition])
            : ""}
        </CardTitle>
        <span className="text-muted-foreground text-xs">{T.monitorBlockHint}</span>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        <table className="w-full border-collapse text-sm">
          <thead className="text-left">
            <tr className="text-xs">
              <th colSpan={2} />
              <th colSpan={2} className="border-l px-3 pt-1 font-semibold">{p1Name} (P1)</th>
              <th colSpan={2} className="border-l px-3 pt-1 font-semibold">{p2Name} (P2)</th>
              <th colSpan={2} className="border-l px-3 pt-1 font-semibold">{T.monitorColResult}</th>
            </tr>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="w-8 px-2.5 py-1.5 text-right font-medium">#</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColStory}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColJudged}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColPunished}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColJudged}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColPunished}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColPair}</th>
              <th className="px-2.5 py-1.5 font-medium">{T.monitorColGroupCoins}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isCurrent = row.globalNumber === monitor.currentAttempt;
              const isFuture = monitor.currentAttempt !== null && row.globalNumber > monitor.currentAttempt;
              const division = row.distributorCoins === row.receptorCoins ? T.monitorEqual : T.monitorUnequal;
              return (
                <tr
                  key={row.globalNumber}
                  aria-current={isCurrent ? "true" : undefined}
                  className={`border-b last:border-b-0 ${isCurrent ? "bg-blue-50" : ""} ${isFuture ? "text-muted-foreground/60" : ""}`}
                >
                  <td
                    className={`px-2.5 py-1.5 text-right tabular-nums ${isCurrent ? "font-semibold text-blue-700" : "text-muted-foreground"}`}
                    style={isCurrent ? { boxShadow: "inset 3px 0 0 #2563eb" } : undefined}
                  >
                    {isCurrent && <span className="sr-only">{T.monitorCurrentAttempt}: </span>}
                    {row.trial}
                  </td>
                  <td className="px-2.5 py-1.5 whitespace-nowrap">
                    <span className="text-muted-foreground">{row.distributor}</span>
                    {!isFuture && <> {row.distributorCoins} → {row.receptorCoins} · {division}</>}
                  </td>
                  <AnswerCell T={T} text={judgmentText(T, row.p1Judgment)} strong={row.p1Judgment === "Unjust"} answering={isCurrent} />
                  <AnswerCell T={T} text={punishmentText(T, row.p1Punishment)} strong={row.p1Punishment === "Punish"} answering={isCurrent} />
                  <AnswerCell T={T} text={judgmentText(T, row.p2Judgment)} strong={row.p2Judgment === "Unjust"} answering={isCurrent} />
                  <AnswerCell T={T} text={punishmentText(T, row.p2Punishment)} strong={row.p2Punishment === "Punish"} answering={isCurrent} />
                  <PairCell row={row} T={T} />
                  <td className="px-2.5 py-1.5 tabular-nums whitespace-nowrap">
                    {row.culturalConsequence === null
                      ? ""
                      : `${row.culturalConsequence === 3 ? "+3" : "0"} → ${row.groupCoinsAfter ?? ""}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
