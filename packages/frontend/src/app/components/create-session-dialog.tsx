import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { IntroVideoField } from "./intro-video-field";
import {
  createSession,
  formatLanguage,
  NORWEGIAN_TEXTS_VALIDATED,
  ResearcherApiError,
  SEQUENCE_PRESETS,
  SESSION_LANGUAGE_LABELS,
  type BlockConditions,
  type Condition,
  type SessionLanguage,
} from "../lib/researcher-api";

// Cada bloco começa vazio: a pesquisadora escolhe (ou usa um atalho) antes de criar.
type BlockChoice = Condition | "";
const EMPTY_BLOCKS: BlockChoice[] = ["", "", "", ""];
const CONDITIONS: Condition[] = ["A", "B", "C"];

function isComplete(blocks: BlockChoice[]): blocks is BlockConditions {
  return blocks.length === 4 && blocks.every((c) => c !== "");
}

export function CreateSessionDialog({ onCreated }: { onCreated: () => void }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [blocks, setBlocks] = useState<BlockChoice[]>(EMPTY_BLOCKS);
  // Idioma: obrigatório e sem padrão (a pesquisadora escolhe explicitamente).
  const [language, setLanguage] = useState<SessionLanguage | "">("");
  // Vídeo de instrução: o interruptor abre desligado (decisão de 28/11/2026).
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  const complete = isComplete(blocks);
  const videoReady = !videoEnabled || videoId !== null;
  const canCreate = !!name.trim() && complete && language !== "" && videoReady && !uploading;
  const anyChosen = blocks.some((c) => c !== "");
  // Prévia curta, como na lista: "ABAC"; "?" nos blocos que faltam ("AB??").
  const preview = anyChosen ? blocks.map((c) => c || "?").join("") : "—";

  function setBlock(index: number, value: BlockChoice) {
    setBlocks((current) => current.map((c, i) => (i === index ? value : c)));
  }

  function resetForm() {
    setName("");
    setBlocks(EMPTY_BLOCKS);
    setLanguage("");
    setVideoEnabled(false);
    setVideoId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !canCreate || !isComplete(blocks) || !language) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await createSession({
        name,
        blockConditions: blocks,
        language,
        introVideoId: videoEnabled ? videoId : null,
      });
      setOpen(false);
      resetForm();
      onCreated();
    } catch (err) {
      if (err instanceof ResearcherApiError && err.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setError(err instanceof Error ? err.message : "Não foi possível criar a sessão.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (submitting.current) return;
      if (!value) resetForm();
      setOpen(value);
      setError("");
    }}>
      <DialogTrigger asChild><Button size="sm">Criar sessão</Button></DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {/* Alinhamento (documentação de 27/11, H9): em telas estreitas o título
            ficava centralizado e os botões empilhados, enquanto os campos ficam à
            esquerda. Agora título à esquerda e botões lado a lado em qualquer largura. */}
        <DialogHeader className="text-left sm:text-left">
          <DialogTitle>Criar sessão</DialogTitle>
          <DialogDescription>Defina o nome, a condição de cada bloco, o idioma e o vídeo de instrução.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={saving}>
          <div className="space-y-2">
            <Label htmlFor="session-name">Nome da sessão</Label>
            <Input id="session-name" required value={name} onChange={(event) => setName(event.target.value)} disabled={saving} />
          </div>

          <fieldset disabled={saving} className="space-y-3">
            <legend className="mb-1 text-sm font-medium leading-none">Condição de cada bloco</legend>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Atalhos:</span>
              {Object.entries(SEQUENCE_PRESETS).map(([label, conditions]) => (
                <Button
                  key={label}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  aria-label={`Preencher os blocos com ${label}`}
                  onClick={() => setBlocks([...conditions])}
                >
                  {label}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {blocks.map((value, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Label htmlFor={`session-block-${index + 1}`} className="w-16 shrink-0 font-normal">
                    Bloco {index + 1}
                  </Label>
                  {/* value={undefined} mostra o "—" (bloco ainda sem condição). */}
                  <Select value={value || undefined} onValueChange={(v) => setBlock(index, v as BlockChoice)}>
                    <SelectTrigger id={`session-block-${index + 1}`} className="w-full">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            <p className="text-sm text-muted-foreground" aria-live="polite">
              Sequência: <span className="font-mono font-medium text-foreground">{preview}</span>
            </p>
          </fieldset>

          <fieldset disabled={saving} className="space-y-2">
            <legend className="mb-2 text-sm font-medium leading-none">
              Idioma do jogo <span className="text-destructive" aria-hidden="true">*</span>
            </legend>
            <RadioGroup
              value={language}
              onValueChange={(v) => setLanguage(v as SessionLanguage)}
              className="grid grid-cols-2 gap-2"
              aria-required="true"
            >
              {(Object.keys(SESSION_LANGUAGE_LABELS) as SessionLanguage[]).map((code) => (
                <Label
                  key={code}
                  htmlFor={`session-language-${code}`}
                  className="has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 flex cursor-pointer items-center gap-3 rounded-md border p-3 font-normal"
                >
                  <RadioGroupItem id={`session-language-${code}`} value={code} />
                  <span className="flex flex-col">
                    {SESSION_LANGUAGE_LABELS[code]}
                    {code === "no-NO" && !NORWEGIAN_TEXTS_VALIDATED && (
                      <span className="text-xs text-amber-700">textos em validação</span>
                    )}
                  </span>
                </Label>
              ))}
            </RadioGroup>
            {language === "no-NO" && !NORWEGIAN_TEXTS_VALIDATED && (
              <p role="note" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Os textos em norueguês ainda não foram aprovados pela pesquisadora responsável. Use só para teste, não com crianças.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Não pode ser alterado depois de criar. Nomes dos personagens e das crianças não são traduzidos.
            </p>
          </fieldset>

          <IntroVideoField
            enabled={videoEnabled}
            onEnabledChange={(value) => { setVideoEnabled(value); if (!value) setVideoId(null); }}
            value={videoId}
            onChange={setVideoId}
            onBusyChange={setUploading}
            disabled={saving}
          />

          {language !== "" && complete && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              Resumo: <span className="font-mono font-medium text-foreground">{preview}</span>
              {" · "}{formatLanguage(language)}
              {" · "}{videoEnabled ? (videoId ? "com vídeo" : "escolha o vídeo") : "sem vídeo"}
            </p>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="flex-row justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => { setOpen(false); resetForm(); }}>Cancelar</Button>
            <Button type="submit" disabled={saving || !canCreate}>
              {saving ? "Criando..." : uploading ? "Enviando vídeo…" : "Criar sessão"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
