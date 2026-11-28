import { clearResearcherAuth } from "../lib/researcher-api";
import { Outlet, Link, useNavigate } from "react-router";
import { FlaskConical, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "../components/ui/avatar";
import { buttonVariants } from "../components/ui/button";
import { cn } from "../components/ui/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";

// Nome e e-mail de quem entrou, gravados pelo login (login.tsx) a partir da
// resposta de /auth/login. Antes o cabeçalho mostrava sempre o texto de exemplo
// "Pesquisador / pesquisador@uni.br" (prometido no tutorial de 17/09).
function readResearcher(): { name: string; email: string } {
  try {
    const stored = JSON.parse(localStorage.getItem("researcher") ?? "null") as
      { name?: unknown; email?: unknown } | null;
    return {
      name: typeof stored?.name === "string" && stored.name.trim() ? stored.name.trim() : "Pesquisadora",
      email: typeof stored?.email === "string" ? stored.email : "",
    };
  } catch {
    return { name: "Pesquisadora", email: "" };
  }
}

export function DashboardLayout() {
  const navigate = useNavigate();
  const researcher = readResearcher();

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
            <span className="font-semibold text-foreground">Hub de Pesquisa</span>
          </Link>

          {/* User Menu */}
          <DropdownMenu>
            {/* O gatilho usa o estilo do Button (buttonVariants) direto no
                DropdownMenuTrigger: o Button do shadcn nesta versão não repassa
                ref no React 18, e sem ref o menu não consegue se posicionar. */}
            <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost" }), "h-auto gap-3 px-3 py-2")}>
                <Avatar className="size-8" aria-hidden>
                  <AvatarFallback className="text-sm font-medium">
                    {researcher.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-medium text-foreground" data-testid="researcher-name">{researcher.name}</p>
                  {researcher.email && <p className="text-xs font-normal text-muted-foreground">{researcher.email}</p>}
                </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48" align="end" sideOffset={8}>
              <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                <LogOut />
                <span>Sair</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <Outlet />
    </div>
  );
}
