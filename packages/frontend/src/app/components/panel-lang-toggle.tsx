import { Check, ChevronDown, Globe } from "lucide-react";
import { cn } from "./ui/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { PANEL_NORWEGIAN_VALIDATED, usePanelLang, usePanelT, type PanelLang } from "../lib/panel-i18n";

// Nome de cada idioma escrito no próprio idioma, para quem não lê o outro
// conseguir achar o seu.
const OPTIONS: { value: PanelLang; name: string; htmlLang: string }[] = [
  { value: "pt", name: "Português", htmlLang: "pt-BR" },
  { value: "no", name: "Norsk", htmlLang: "nb" },
];

/**
 * Seletor de idioma do painel da pesquisadora: menu com globo e o nome do
 * idioma atual (29/11/2026; antes eram dois botões PT | NO). Troca só a
 * interface da pesquisadora; o jogo segue o idioma de cada sessão. A escolha
 * fica no navegador (panel-i18n.ts).
 */
export function PanelLangToggle({ className }: { className?: string }) {
  const { lang, setLang } = usePanelLang();
  const T = usePanelT();
  const current = OPTIONS.find((option) => option.value === lang) ?? OPTIONS[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${T.languageSwitchLabel}: ${current.name}`}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent data-[state=open]:text-foreground",
          className,
        )}
      >
        <Globe className="size-4" aria-hidden="true" />
        <span lang={current.htmlLang}>{current.name}</span>
        <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        {OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            lang={option.htmlLang}
            aria-current={lang === option.value ? "true" : undefined}
            onSelect={() => setLang(option.value)}
            className="justify-between"
          >
            {option.name}
            {lang === option.value && <Check className="size-4" aria-hidden="true" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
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
