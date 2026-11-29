import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import type { SessionMonitor } from "../lib/researcher-api";
import { usePanelT } from "../lib/panel-i18n";

// Frequência cumulada de consequências culturais (pedido da Luiza; mesmo
// formato do gráfico da tese): soma 1 a cada +3 moedas do grupo, tentativas no
// eixo X, condições separadas por linhas tracejadas, com C (consequências
// culturais) e D (desacordos) de cada bloco. SVG feito à mão, sem biblioteca.

const W = 600;
const H = 340;
const LEFT = 50;
const RIGHT = 580;
const TOP = 12;
const BOTTOM = 290;

export function CumulativeCcChart({ monitor }: { monitor: SessionMonitor }) {
  const T = usePanelT();
  const total = monitor.rows.length;
  if (total === 0) return null;

  const x = (trial: number) => LEFT + ((trial - 1) / Math.max(total - 1, 1)) * (RIGHT - LEFT);
  const y = (value: number) => BOTTOM - (value / total) * (BOTTOM - TOP - 8);

  const finished = monitor.rows.filter((row) => row.groupCoinsAfter !== null);
  const points = finished.map((row) => `${x(row.globalNumber).toFixed(1)},${y((row.groupCoinsAfter ?? 0) / 3).toFixed(1)}`);
  const last = finished[finished.length - 1];
  const count = last ? (last.groupCoinsAfter ?? 0) / 3 : 0;

  // Limites e centro de cada bloco, na ordem da sessão.
  let start = 1;
  const blocks = monitor.blocks.map((block) => {
    const first = start;
    const lastTrial = start + block.total - 1;
    start = lastTrial + 1;
    return { ...block, first, lastTrial, center: (x(first) + x(lastTrial)) / 2 };
  });

  const yTicks = [0, 1, 2, 3, 4].map((i) => Math.round((total / 4) * i));
  const xTicks = [1, ...blocks.map((block) => block.lastTrial)];

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-base">{T.chartTitle}</CardTitle>
        <p className="text-muted-foreground text-xs">{T.chartLegend}</p>
      </CardHeader>
      <CardContent>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto h-auto w-full max-w-3xl"
          role="img"
          aria-label={T.chartAria(count, last?.globalNumber ?? null)}
        >
          {yTicks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-border" strokeWidth={tick === 0 ? 0 : 1} />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" fontSize={11} className="fill-muted-foreground">{tick}</text>
            </g>
          ))}
          {blocks.slice(0, -1).map((block) => {
            const boundary = (x(block.lastTrial) + x(block.lastTrial + 1)) / 2;
            return <line key={block.blockNumber} x1={boundary} x2={boundary} y1={TOP} y2={BOTTOM} className="stroke-muted-foreground" strokeDasharray="4 4" />;
          })}
          {blocks.map((block) => {
            const isCurrent = block.blockNumber === monitor.currentBlock && monitor.currentAttempt !== null;
            return (
              <g key={block.blockNumber} textAnchor="middle">
                <text x={block.center} y={TOP + 22} fontSize={12} className="fill-foreground font-medium">{block.condition}</text>
                <text x={block.center} y={TOP + 38} fontSize={11} className={isCurrent ? "fill-blue-700 font-semibold" : "fill-muted-foreground"}>
                  {block.done === 0 ? "—" : `C ${block.culturalConsequences} · D ${block.disagreements}`}
                </text>
              </g>
            );
          })}
          <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} className="stroke-foreground" />
          <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} className="stroke-foreground" />
          {xTicks.map((tick) => (
            <text key={tick} x={x(tick)} y={BOTTOM + 16} textAnchor="middle" fontSize={11} className="fill-muted-foreground">{tick}</text>
          ))}
          <text x={(LEFT + RIGHT) / 2} y={H - 8} textAnchor="middle" fontSize={11} className="fill-muted-foreground">{T.chartAxisX}</text>
          <text x={14} y={(TOP + BOTTOM) / 2} textAnchor="middle" fontSize={11} className="fill-muted-foreground" transform={`rotate(-90 14 ${(TOP + BOTTOM) / 2})`}>{T.chartAxisY}</text>
          {monitor.currentAttempt !== null && (
            <line x1={x(monitor.currentAttempt)} x2={x(monitor.currentAttempt)} y1={TOP + 46} y2={BOTTOM} className="stroke-blue-600" strokeDasharray="2 3" />
          )}
          {points.length > 0 && (
            <polyline points={points.join(" ")} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" />
          )}
        </svg>
      </CardContent>
    </Card>
  );
}
