import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Skeleton } from "./ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CreateSessionDialog } from "./create-session-dialog";
import { deleteSession, formatLanguage, formatSequence, listSessions, ResearcherApiError, type ResearcherSession } from "../lib/researcher-api";
import { formatPanelDate, usePanelLang, usePanelT, type PanelStrings } from "../lib/panel-i18n";

const STATUS_VARIANTS = {
  WAITING: "outline",
  IN_PROGRESS: "default",
  COMPLETED: "secondary",
} as const;

export function statusLabel(T: PanelStrings, status: ResearcherSession["status"]): string {
  return status === "WAITING" ? T.statusWaiting : status === "IN_PROGRESS" ? T.statusInProgress : T.statusCompleted;
}

export function ResearcherSessions() {
  const navigate = useNavigate();
  const T = usePanelT();
  const { lang } = usePanelLang();
  const [sessions, setSessions] = useState<ResearcherSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);

  // Apagar sessão: só "Aguardando início", que ainda não tem dado de criança
  // (o servidor recusa as iniciadas com 409). Prometido no tutorial de 17/09.
  const [toDelete, setToDelete] = useState<ResearcherSession | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteSession(toDelete.id);
      // Confirmação passageira (toast): a linha some da tabela e o aviso não
      // desloca a lista. Erros continuam dentro da janela de confirmação.
      toast.success(T.sessionDeleted(toDelete.name), { duration: 4000 });
      setToDelete(null);
      refresh();
    } catch (err) {
      if (err instanceof ResearcherApiError && err.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      if (err instanceof ResearcherApiError && err.status === 409) {
        setDeleteError(T.deleteStarted);
        refresh();
      } else if (err instanceof ResearcherApiError && err.status === 404) {
        setDeleteError(T.deleteGone);
        refresh();
      } else {
        setDeleteError(err instanceof Error ? err.message : T.deleteFailed);
      }
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listSessions(controller.signal).then((data) => {
      if (!controller.signal.aborted) setSessions(data);
    }).catch((err: unknown) => {
      if (controller.signal.aborted) return;
      if (err instanceof ResearcherApiError && err.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setError(err instanceof Error ? err.message : T.connectionError);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [navigate, revision]);

  const firstLoad = loading && sessions.length === 0;

  return (
    <section aria-labelledby="sessoes-titulo" aria-busy={loading}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="sessoes-titulo" className="text-2xl font-semibold tracking-tight">
            {T.sessions}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {T.sessionsSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={loading} onClick={refresh}>
            {T.refresh}
          </Button>
          <CreateSessionDialog onCreated={refresh} />
        </div>
      </div>

      <Card>
        <CardContent className="py-6">
          {error ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription className="flex flex-col items-start gap-2">
                <span>{error}</span>
                <Button variant="outline" size="sm" onClick={refresh}>
                  {T.tryAgain}
                </Button>
              </AlertDescription>
            </Alert>
          ) : !firstLoad && sessions.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium">{T.noSessions}</p>
              <p className="text-muted-foreground mx-auto mt-1 max-w-sm text-sm">
                {T.noSessionsHelp}
              </p>
              <div className="mt-4 flex justify-center">
                <CreateSessionDialog onCreated={refresh} />
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{T.colSession}</TableHead>
                  <TableHead>{T.colStatus}</TableHead>
                  <TableHead>{T.colCreated}</TableHead>
                  <TableHead>{T.colSequence}</TableHead>
                  <TableHead>{T.colLanguage}</TableHead>
                  <TableHead className="w-0"><span className="sr-only">{T.colActions}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {firstLoad
                  ? [0, 1, 2].map((row) => (
                      <TableRow key={row}>
                        <TableCell><Skeleton className="h-5 w-44" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-14" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell />
                      </TableRow>
                    ))
                  : sessions.map((session) => {
                      const statusVariant = STATUS_VARIANTS[session.status];
                      const href = `/researcher/sessions/${encodeURIComponent(session.id)}`;
                      return (
                        <TableRow
                          key={session.id}
                          className="cursor-pointer"
                          onClick={() => {
                            // Um clique que encerra uma selecao de texto nao deve navegar:
                            // copiar o nome da sessao tem que continuar possivel.
                            if (window.getSelection()?.toString()) return;
                            navigate(href);
                          }}
                        >
                          <TableCell className="font-medium">
                            <Link
                              to={href}
                              className="hover:underline"
                              onClick={(event) => event.stopPropagation()}
                            >
                              {session.name}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusVariant ?? "outline"}>
                              {statusVariant ? statusLabel(T, session.status) : session.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatPanelDate(session.createdAt, lang)}</TableCell>
                          <TableCell className="font-mono">{formatSequence(session.blockConditions)}</TableCell>
                          <TableCell>{formatLanguage(session.language)}</TableCell>
                          <TableCell className="text-right">
                            {session.status === "WAITING" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                aria-label={T.deleteSessionAria(session.name)}
                                onClick={(event) => {
                                  // Não abre a sessão ao clicar no botão da linha.
                                  event.stopPropagation();
                                  setDeleteError("");
                                  setToDelete(session);
                                }}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden />
                                {T.delete}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(open) => { if (!open && !deleting) setToDelete(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{T.deleteSessionTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {T.deleteSessionBodyBefore} <strong>{toDelete?.name}</strong> {T.deleteSessionBodyAfter}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="text-destructive text-sm">{deleteError}</p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{T.back}</AlertDialogCancel>
            {/* Button comum (não AlertDialogAction): a janela só fecha depois
                que o servidor confirma, e mostra o erro se ele recusar. */}
            <Button variant="destructive" disabled={deleting || !!deleteError} onClick={() => { void confirmDelete(); }}>
              {deleting ? T.deleting : T.deleteSession}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
