import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { cn } from "./ui/utils";
import { usePanelT } from "../lib/panel-i18n";

// Campo de senha com o "olhinho" para mostrar/ocultar o que foi digitado.
// Aceita as mesmas props do <Input> (id, value, onChange, autoComplete, required...),
// exceto `type`, que o próprio componente controla.
export function PasswordInput({ className, disabled, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const T = usePanelT();
  const label = visible ? T.hidePassword : T.showPassword;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={cn("pr-10", className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 h-full w-10 rounded-l-none hover:bg-transparent"
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
