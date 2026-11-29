import { useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { Alert, AlertDescription } from "../components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Skeleton } from "../components/ui/skeleton";
import { ParticipantAccessLinks } from "../components/participant-access";
import { useSessionDetail } from "./session-detail";
import { addSessionParticipant, startSession, updateSessionParticipant, ResearcherApiError } from "../lib/researcher-api";
import { Pencil } from "lucide-react";
import { usePanelT } from "../lib/panel-i18n";

const SLOTS = ["P1", "P2"] as const;

export function SessionParticipantsPage() {
  const navigate = useNavigate();
  const { sessionId = "" } = useParams();
  // Nome, status e recarga vivem no layout da sessao — esta aba so cuida da dupla.
  const { details, loading, reload } = useSessionDetail();
  const T = usePanelT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Janela "Iniciar a sessão?": iniciar monta as 64 tentativas e trava a dupla,
  // sem volta. A pesquisadora confere os dois códigos antes (prometido no
  // tutorial de 17/09, "Próxima versão").
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [localRevision, setLocalRevision] = useState(0);
  const [drafts, setDrafts] = useState({
    P1: { displayName: "", participantCode: "" },
    P2: { displayName: "", participantCode: "" },
  });
  // Participante salvo em edição (F9 v2): só enquanto a sessão não começou.
  const [editing, setEditing] = useState<"P1" | "P2" | null>(null);
  const [editDraft, setEditDraft] = useState({ displayName: "", participantCode: "" });
  const busy = useRef(false);

  function refresh() {
    setLocalRevision((value) => value + 1);
    reload();
  }

  function reportError(err: unknown) {
    if (err instanceof ResearcherApiError && err.status === 401) {
      navigate("/login", { replace: true });
    } else {
      setError(err instanceof Error ? err.message : T.saveParticipantFailed);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>, slot: "P1" | "P2") {
    event.preventDefault();
    if (busy.current || !details || details.participants.some((p) => p.slot === slot)) return;
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get("displayName") ?? "").trim();
    const participantCode = String(data.get("participantCode") ?? "").trim();
    if (!displayName || !participantCode) {
      setError(T.fillNameAndCode);
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await addSessionParticipant(sessionId, { slot, displayName, participantCode });
      setDrafts((current) => ({ ...current, [slot]: { displayName: "", participantCode: "" } }));
      setNotice(T.slotRegistered(slot));
      refresh();
    } catch (err) {
      reportError(err);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function startEditing(slot: "P1" | "P2") {
    const participant = details?.participants.find((p) => p.slot === slot);
    if (!participant) return;
    setError("");
    setNotice("");
    setEditDraft({ displayName: participant.displayName, participantCode: participant.participantCode });
    setEditing(slot);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, slot: "P1" | "P2") {
    event.preventDefault();
    if (busy.current) return;
    const displayName = editDraft.displayName.trim();
    const participantCode = editDraft.participantCode.trim();
    if (!displayName || !participantCode) {
      setError(T.fillNameAndCode);
      return;
    }
    busy.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateSessionParticipant(sessionId, slot, { displayName, participantCode });
      setEditing(null);
      setNotice(T.slotUpdated(slot));
      refresh();
    } catch (err) {
      if (err instanceof ResearcherApiError && err.status === 409 && /já foi iniciada/.test(err.message)) {
        setEditing(null);
        setError(T.editStarted);
        refresh();
      } else if (err instanceof ResearcherApiError && err.status === 409) {
        setError(T.duplicateCode);
      } else {
        reportError(err);
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function start() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await startSession(sessionId);
      setNotice(T.sessionStarted);
      refresh();
    } catch (err) {
      reportError(err);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const bothRegistered = SLOTS.every((slot) =>
    details?.participants.some((p) => p.slot === slot),
  );

  return (
    <div className="space-y-6">
      {notice && (
        <p role="status" className="text-sm font-medium">
          {notice}
        </p>
      )}

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>{error}</span>
            <Button variant="outline" size="sm" disabled={saving || loading} onClick={refresh}>
              {T.reloadParticipants}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        {SLOTS.map((slot) => {
          const participant = details?.participants.find((p) => p.slot === slot);
          return (
            <Card key={slot}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  {slot}
                  {participant && (
                    <span className="text-muted-foreground font-normal">
                      · {participant.displayName}
                    </span>
                  )}
                  <Badge variant={participant ? "secondary" : "outline"}>
                    {editing === slot ? T.editing : participant ? T.registered : T.pending}
                  </Badge>
                  {participant && details?.status === "WAITING" && editing !== slot && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="ml-auto"
                      disabled={saving || editing !== null}
                      onClick={() => startEditing(slot)}
                      aria-label={T.editSlotAria(slot)}
                    >
                      <Pencil />
                      {T.edit}
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                {loading && !details ? (
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                ) : participant && editing === slot && details?.status === "WAITING" ? (
                  <form onSubmit={(event) => saveEdit(event, slot)} className="space-y-4" aria-busy={saving}>
                    <div className="grid gap-2">
                      <Label htmlFor={`${slot}-edit-displayName`}>{T.displayName}</Label>
                      <Input
                        id={`${slot}-edit-displayName`}
                        required
                        disabled={saving}
                        value={editDraft.displayName}
                        onChange={(event) => setEditDraft((d) => ({ ...d, displayName: event.target.value }))}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`${slot}-edit-participantCode`}>{T.participantCode}</Label>
                      <Input
                        id={`${slot}-edit-participantCode`}
                        required
                        disabled={saving}
                        value={editDraft.participantCode}
                        onChange={(event) => setEditDraft((d) => ({ ...d, participantCode: event.target.value }))}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={saving}>{saving ? T.saving : T.save}</Button>
                      <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setEditing(null)}>
                        {T.cancel}
                      </Button>
                    </div>
                    <p className="text-muted-foreground text-xs">{T.linkStaysSame}</p>
                  </form>
                ) : participant ? (
                  <p className="text-muted-foreground">
                    {T.codeLabel} {participant.participantCode}
                  </p>
                ) : details?.status !== "WAITING" ? (
                  <p className="text-muted-foreground">{T.noParticipants}</p>
                ) : (
                  <form
                    onSubmit={(event) => submit(event, slot)}
                    className="space-y-4"
                    aria-busy={saving}
                  >
                    <div className="grid gap-2">
                      <Label htmlFor={`${slot}-displayName`}>{T.displayName}</Label>
                      <Input
                        id={`${slot}-displayName`}
                        name="displayName"
                        required
                        disabled={saving}
                        value={drafts[slot].displayName}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [slot]: { ...current[slot], displayName: event.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`${slot}-participantCode`}>{T.participantCode}</Label>
                      <Input
                        id={`${slot}-participantCode`}
                        name="participantCode"
                        required
                        disabled={saving}
                        value={drafts[slot].participantCode}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [slot]: { ...current[slot], participantCode: event.target.value },
                          }))
                        }
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={saving}>
                      {saving ? T.saving : T.registerSlot(slot)}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {details?.status === "WAITING" && (
        <div>
          <Button disabled={saving || !bothRegistered || editing !== null} onClick={() => setConfirmOpen(true)}>
            {saving ? T.wait : T.startSession}
          </Button>
          <p className="text-muted-foreground mt-2 text-sm">
            {!bothRegistered
              ? T.registerBothToStart
              : editing
                ? T.finishEditFirst
                : T.editUntilStart}
          </p>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{T.startSessionTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {T.checkCodes}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid gap-2 rounded-md border p-3 text-sm" data-testid="start-confirm-participants">
            {SLOTS.map((slot) => {
              const participant = details?.participants.find((p) => p.slot === slot);
              return (
                <div key={slot} className="flex flex-wrap items-baseline gap-x-2">
                  <dt className="font-semibold">{slot}</dt>
                  <dd className="flex flex-wrap gap-x-2">
                    <span>{participant?.displayName ?? "—"}</span>
                    <span className="text-muted-foreground">·</span>
                    <span>
                      {T.codeWord} <span className="font-mono font-semibold">{participant?.participantCode ?? "—"}</span>
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="text-muted-foreground text-sm">
            {T.afterStartWarning}
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>{T.back}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { void start(); }}>
              {T.startSession}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {details && <ParticipantAccessLinks key={localRevision} sessionId={sessionId} />}
    </div>
  );
}
