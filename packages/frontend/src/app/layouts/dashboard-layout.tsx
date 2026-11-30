import { clearResearcherAuth } from "../lib/researcher-api";
import { usePanelT } from "../lib/panel-i18n";
import { PanelLangToggle, PanelNotValidatedBanner } from "../components/panel-lang-toggle";
import { Outlet, Link, useNavigate } from "react-router";
import { ChevronDown, FlaskConical, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { buttonVariants } from "../components/ui/button";
import { cn } from "../components/ui/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";

// Nome e e-mail de quem entrou, gravados pelo login (login.tsx) a partir da
// resposta de /auth/login. Antes o cabeçalho mostrava sempre o texto de exemplo
// "Pesquisador / pesquisador@uni.br" (prometido no tutorial de 17/09).
function readResearcher(fallbackName: string): { name: string; email: string } {
  try {
    const stored = JSON.parse(localStorage.getItem("researcher") ?? "null") as
      { name?: unknown; email?: unknown } | null;
    return {
      name: typeof stored?.name === "string" && stored.name.trim() ? stored.name.trim() : fallbackName,
      email: typeof stored?.email === "string" ? stored.email : "",
    };
  } catch {
    return { name: fallbackName, email: "" };
  }
}

export function DashboardLayout() {
  const navigate = useNavigate();
  const T = usePanelT();
  const researcher = readResearcher(T.researcherFallback);

  const handleLogout = () => {
    clearResearcherAuth();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="h-16 border-b bg-background sticky top-0 z-10">
        <div className="h-full px-6 flex items-center justify-between">
          {/* Logo */}
          <Link to="/researcher" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <FlaskConical className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-foreground">{T.appName}</span>
          </Link>

          <div className="flex items-center gap-2">
          {/* Idioma do painel (o jogo segue o idioma de cada sessão) */}
          <PanelLangToggle />
          <div className="h-6 w-px bg-border" aria-hidden="true" />
          {/* User Menu */}
          <DropdownMenu>
            {/* O gatilho usa o estilo do Button (buttonVariants) direto no
                DropdownMenuTrigger: o Button do shadcn nesta versão não repassa
                ref no React 18, e sem ref o menu não consegue se posicionar. */}
            <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost" }), "h-auto gap-3 px-3 py-1.5 data-[state=open]:bg-accent")}>
                <Avatar className="size-8" aria-hidden>
                  <AvatarFallback className="text-sm font-medium">
                    {researcher.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-medium text-foreground" data-testid="researcher-name">{researcher.name}</p>
                  {researcher.email && <p className="text-xs font-normal text-muted-foreground">{researcher.email}</p>}
                </div>
                <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48" align="end" sideOffset={8}>
              <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                <LogOut />
                <span>{T.signOut}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </header>
      <PanelNotValidatedBanner />

      {/* Main Content */}
      <Outlet />
    </div>
  );
}
