"use client";

import { Toaster as Sonner, ToasterProps } from "sonner";

// Avisos passageiros (toasts) da área da pesquisadora (revisão de 27/11).
// - Seguem o visual do painel (cartão branco, borda cinza, texto escuro), e não
//   as cores "ricas" do sonner: a confirmação é discreta e o ícone verde basta.
// - Tema claro fixo: o app não tem modo escuro, e sem isso o aviso ficava
//   escuro em computadores com o sistema no modo escuro.
// - Sem botão de fechar: o aviso some sozinho e não cobre nada importante.
// - Embaixo, no centro: perto de onde a pesquisadora está olhando, sem
//   esconder o canto da tabela.
// O jogo da criança não usa toasts.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--success-text": "var(--popover-foreground)",
        } as React.CSSProperties
      }
      toastOptions={{
        duration: 3000,
        classNames: {
          toast: "!rounded-xl !shadow-lg !text-sm !font-medium !px-4 !py-3 !gap-3",
          icon: "!text-green-600",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
