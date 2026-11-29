import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { FlaskConical } from "lucide-react";
import { Alert, AlertDescription } from "../components/ui/alert";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { PasswordInput } from "../components/password-input";
import { friendlyErrorMessage } from "../lib/researcher-api";
import { usePanelT } from "../lib/panel-i18n";
import { PanelLangToggle, PanelNotValidatedBanner } from "../components/panel-lang-toggle";

// Mesmo mínimo do backend (auth.service.ts). O backend confere de novo e é a regra que vale.
const PASSWORD_MIN_LENGTH = 8;

type RegistrationStatus = "loading" | "open" | "closed";

function apiBaseUrl(): string | null {
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "");
  return base || null;
}

// O cadastro só abre quando o servidor confirma (REGISTRATION_OPEN=true no backend).
// Servidor fora do ar ou resposta estranha = tratamos como fechado.
export function RegisterPage() {
  const navigate = useNavigate();
  const T = usePanelT();
  const [status, setStatus] = useState<RegistrationStatus>("loading");
  const [formData, setFormData] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const baseUrl = apiBaseUrl();
    if (!baseUrl) {
      setStatus("closed");
      return;
    }
    const controller = new AbortController();
    fetch(`${baseUrl}/auth/registration`, { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => setStatus(body?.open === true ? "open" : "closed"))
      .catch(() => {
        if (!controller.signal.aborted) setStatus("closed");
      });
    return () => controller.abort();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (formData.password.length < PASSWORD_MIN_LENGTH) {
      setError(T.passwordTooShort(PASSWORD_MIN_LENGTH));
      return;
    }
    if (formData.password !== formData.confirm) {
      setError(T.passwordsDontMatch);
      return;
    }

    const baseUrl = apiBaseUrl();
    if (!baseUrl) {
      setError(T.connectionError);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
        }),
      });
      const data = await response.json().catch(() => null);

      if (response.status === 403) {
        // O cadastro foi fechado enquanto a página estava aberta.
        setStatus("closed");
        return;
      }
      if (!response.ok || !data?.token) {
        throw new Error(typeof data?.error === "string" ? data.error : T.registerFailed);
      }

      localStorage.setItem("researcherToken", data.token);
      localStorage.setItem("researcher", JSON.stringify(data.researcher));
      navigate("/researcher");
    } catch (err) {
      setError(friendlyErrorMessage(err, T.connectionError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-muted flex min-h-screen flex-col">
      <PanelNotValidatedBanner />
      <div className="flex justify-end p-4">
        <PanelLangToggle />
      </div>
      <div className="flex flex-1 items-center justify-center p-4 pt-0">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="bg-primary mb-4 inline-flex size-12 items-center justify-center rounded-lg">
            <FlaskConical className="text-primary-foreground size-6" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {status === "closed" ? T.registrationClosed : T.createAccount}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {status === "closed"
              ? T.appName
              : T.registerSubtitle}
          </p>
        </div>

        {status === "loading" && (
          <Card>
            <CardContent className="py-6">
              <p className="text-muted-foreground text-center text-sm" role="status">
                {T.loading}
              </p>
            </CardContent>
          </Card>
        )}

        {status === "closed" && (
          <Card>
            <CardContent className="space-y-4 py-6">
              <p className="text-sm">
                {T.registrationClosedBody}
              </p>
              <p className="text-muted-foreground text-sm">
                {T.registrationClosedHelp}
              </p>
              <Button asChild className="w-full">
                <Link to="/login">{T.goToLogin}</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {status === "open" && (
          <Card>
            <CardContent className="py-6">
              <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
                {error && (
                  <Alert variant="destructive" role="alert">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-2">
                  <Label htmlFor="name">{T.fullName}</Label>
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={120}
                    disabled={loading}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="email">{T.email}</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    disabled={loading}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder={T.emailPlaceholder}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password">{T.password}</Label>
                  <PasswordInput
                    id="password"
                    autoComplete="new-password"
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    disabled={loading}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    aria-describedby="password-hint"
                  />
                  <p id="password-hint" className="text-muted-foreground text-xs">
                    {T.passwordMin(PASSWORD_MIN_LENGTH)}
                  </p>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="confirm">{T.repeatPassword}</Label>
                  <PasswordInput
                    id="confirm"
                    autoComplete="new-password"
                    required
                    disabled={loading}
                    value={formData.confirm}
                    onChange={(e) => setFormData({ ...formData, confirm: e.target.value })}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? T.creatingAccount : T.createAccount}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {status !== "closed" && (
          <p className="text-muted-foreground mt-6 text-center text-sm">
            {T.haveAccount}{" "}
            <Link to="/login" className="text-foreground font-medium underline underline-offset-4">
              {T.signIn}
            </Link>
          </p>
        )}
      </div>
      </div>
    </div>
  );
}
