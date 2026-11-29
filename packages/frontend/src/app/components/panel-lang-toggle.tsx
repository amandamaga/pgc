import { cn } from "./ui/utils";
import { PANEL_NORWEGIAN_VALIDATED, usePanelLang, usePanelT, type PanelLang } from "../lib/panel-i18n";

const OPTIONS: { value: PanelLang; label: string; full: string }[] = [
  { value: "pt", label: "PT", full: "Português" },
  { value: "no", label: "NO", full: "Norsk" },
];

/**
 * Botão PT | NO do painel da pesquisadora (28/11/2026). Troca só a interface
 * da pesquisadora; o jogo segue o idioma de cada sessão. A escolha fica no
 * navegador (panel-i18n.ts).
 */
export function PanelLangToggle({ className }: { className?: string }) {
  const { lang, setLang } = usePanelLang();
  const T = usePanelT();
  return (
    <div role="group" aria-label={T.languageSwitchLabel} className={cn("inline-flex rounded-md border p-0.5", className)}>
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.value === "no" ? "nb" : "pt-BR"}
          aria-pressed={lang === option.value}
          aria-label={option.full}
          title={option.full}
          onClick={() => setLang(option.value)}
          className={cn(
            "h-8 min-w-10 rounded px-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            lang === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Faixa discreta enquanto a Luiza não aprova o norueguês do painel. */
export function PanelNotValidatedBanner() {
  const { lang } = usePanelLang();
  const T = usePanelT();
  if (lang !== "no" || PANEL_NORWEGIAN_VALIDATED) return null;
  return (
    <div role="note" className="border-b border-amber-200 bg-amber-50 px-6 py-1.5 text-center text-xs text-amber-900">
      {T.notValidatedBanner}
    </div>
  );
}
