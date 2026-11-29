import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Alert, AlertDescription } from "../components/ui/alert";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import {
  downloadSessionExport,
  getSessionMonitor,
  getSessionPanel,
  ResearcherApiError,
  saveResearcherFile,
  type SessionExportKind,
  type SessionMonitor,
  type SessionPanel,
} from "../lib/researcher-api";
import { MonitorBlockTable } from "../components/monitor-block-table";
import { CumulativeCcChart } from "../components/cumulative-cc-chart";
import type { Stage } from "../lib/participant-api";
import { formatPanelDate, usePanelLang, usePanelT, type PanelStrings } from "../lib/panel-i18n";

function stageLabels(T: PanelStrings): Record<Stage, string> {
  return {
    WAITING_SESSION: T.stageWaitingSession,
    JUDGMENT: T.stageJudgment,
    WAITING_JUDGMENT_PARTNER: T.stageWaitingJudgment,
    PUNISHMENT: T.stagePunishment,
    WAITING_PUNISHMENT_PARTNER: T.stageWaitingPunishment,
    RESULT: T.stageResult,
    WAITING_RESULT_PARTNER: T.stageWaitingResult,
    COMPLETED: T.stageCompleted,
  };
}

// Atualização automática do painel e nova tentativa depois de um erro.
const REFRESH_MS = 2000;
const RETRY_MS = 3000;


export function ResearcherSessionPanelPage() {
  const { sessionId } = useParams();
  // Remount on navigation to prevent showing data from the previous session.
  return <SessionPanelView key={sessionId} sessionId={sessionId ?? ""} />;
}

function SessionPanelView({ sessionId }: { sessionId: string }) {
  const navigate = useNavigate();
  const T = usePanelT();
  const { lang } = usePanelLang();
  const dateLabel = (value: string | null) => formatPanelDate(value, lang);
  const [panel, setPanel] = useState<SessionPanel | null>(null);
  // Acompanhamento da partida (tabela do bloco atual + gráfico). Falhar aqui
  // não derruba o painel: fica o último dado bom e um aviso discreto.
  const [monitor, setMonitor] = useState<SessionMonitor | null>(null);
  const [monitorError, setMonitorError] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [exporting, setExporting] = useState<SessionExportKind | null>(null);
  const [exportError, setExportError] = useState("");
  // true enquanto o painel está esperando para tentar de novo depois de um erro.
  const [retrying, setRetrying] = useState(false);

  async function handleExport(kind: SessionExportKind) {
    if (exporting) return;
    setExporting(kind);
    setExportError("");
    try {
      // O CSV vem pronto do backend; o frontend só entrega o arquivo.
      saveResearcherFile(await downloadSessionExport(sessionId, kind));
    } catch (err) {
      if (err instanceof ResearcherApiError && err.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setExportError(err instanceof Error ? err.message : T.exportFailed);
    } finally {
      setExporting(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      setLoading(true);
      try {
        const [data, monitorResult] = await Promise.all([
          getSessionPanel(sessionId, controller.signal),
          getSessionMonitor(sessionId, controller.signal).then(
            (value) => ({ ok: true as const, value }),
            () => ({ ok: false as const }),
          ),
        ]);
        if (controller.signal.aborted) return;
        setPanel(data);
        if (monitorResult.ok) {
          setMonitor(monitorResult.value);
          setMonitorError(false);
        } else {
          setMonitorError(true);
        }
        setError("");
        setRetrying(false);
        setUpdatedAt(new Date().toISOString());
        if (data.session.status !== "COMPLETED") timer = setTimeout(() => { void load(); }, REFRESH_MS);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ResearcherApiError && err.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        setError(err instanceof Error ? err.message : T.panelRefreshFailed);
        if (err instanceof ResearcherApiError && (err.status === 403 || err.status === 404)) {
          // Sessão inexistente ou de outra pesquisadora: tentar de novo não resolve.
          setPanel(null);
          setRetrying(false);
          return;
        }
        // Erro de rede ou servidor acordando (o Render hiberna): o painel segue
        // tentando sozinho. Antes ele congelava até alguém clicar em
        // "Atualizar painel" (prometido no tutorial de 17/09, "Próxima versão").
        setRetrying(true);
        timer = setTimeout(() => { void load(); }, RETRY_MS);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => { controller.abort(); if (timer) clearTimeout(timer); };
  }, [sessionId, revision, navigate]);

  const metrics = panel
    ? ([
        [T.currentAttempt, panel.progress.activeAttemptNumber ?? "—"],
        [T.attemptsCreated, panel.progress.totalAttempts],
        [T.finalized, panel.progress.finalizedAttempts],
        [T.confirmedByPair, panel.progress.acknowledgedAttempts],
      ] as const)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          {T.refreshPanel}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>{error}</span>
            {panel && <span>{T.lastGoodData}</span>}
            {retrying && <span>{T.panelRetrying}</span>}
            <Button variant="outline" size="sm" onClick={() => setRevision((value) => value + 1)}>
              {T.tryAgain}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!panel && loading && (
        <div className="space-y-6">
          <span className="sr-only" role="status">{T.loadingPanel}</span>
          <Skeleton className="h-36 w-full" />
          <div className="grid gap-6 sm:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        </div>
      )}

      {panel && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{T.sessionProgress}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {metrics.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground text-sm">{label}</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-muted-foreground text-sm">
                {T.progressLegend}
              </p>
              <p className="text-muted-foreground text-sm">
                {T.startEnd(dateLabel(panel.session.startedAt), dateLabel(panel.session.completedAt))}
              </p>
            </CardContent>
          </Card>

          {monitor && monitor.rows.length > 0 && (
            <section className="space-y-2">
              {monitorError && (
                <p role="status" className="text-sm text-amber-800">{T.monitorLoadFailed}</p>
              )}
              <div className="space-y-6">
                <MonitorBlockTable
                  monitor={monitor}
                  p1Name={panel.participants.find((item) => item.slot === "P1")?.displayName ?? "P1"}
                  p2Name={panel.participants.find((item) => item.slot === "P2")?.displayName ?? "P2"}
                />
                <CumulativeCcChart monitor={monitor} />
              </div>
            </section>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            {(["P1", "P2"] as const).map((slot) => {
              const participant = panel.participants.find((item) => item.slot === slot);
              return (
                <Card key={slot}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {slot}
                      {participant ? ` · ${participant.displayName}` : ""}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {participant ? (
                      <>
                        <p className="text-muted-foreground">
                          {T.codeLabel} {participant.participantCode}
                        </p>
                        <Badge variant="secondary">
                          {stageLabels(T)[participant.stage] ?? T.stageUnknown}
                        </Badge>
                        <p className="text-muted-foreground">
                          {T.firstAccess}{" "}
                          {participant.joinedAt ? dateLabel(participant.joinedAt) : T.notAccessedYet}
                        </p>
                        <p className="text-muted-foreground">
                          {T.lastAccess} {dateLabel(participant.lastSeenAt)}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">{T.participantNotRegistered}</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{T.exportData}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-sm">
                {T.exportHelp}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={exporting !== null}
                  onClick={() => { void handleExport("raw"); }}
                >
                  {exporting === "raw" ? T.downloading : T.downloadFullCsv}
                </Button>
                <Button
                  variant="outline"
                  disabled={exporting !== null}
                  onClick={() => { void handleExport("model"); }}
                >
                  {exporting === "model" ? T.downloading : T.downloadModelCsv}
                </Button>
              </div>
              {exportError && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{exportError}</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <p className="text-muted-foreground text-xs">
            {T.lastUpdate} {dateLabel(updatedAt)}.{" "}
            {panel.session.status === "COMPLETED"
              ? T.sessionEnded
              : T.autoRefresh}
          </p>
        </>
      )}
    </div>
  );
}
