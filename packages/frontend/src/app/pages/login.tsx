import { useState } from "react";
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

export function LoginPage() {
  const navigate = useNavigate();
  const T = usePanelT();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || T.loginFailed);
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
          <h1 className="text-2xl font-semibold tracking-tight">{T.appName}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {T.loginSubtitle}
          </p>
        </div>

        <Card>
          <CardContent className="py-6">
            <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
              {error && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-2">
                <Label htmlFor="email">{T.email}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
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
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? T.signingIn : T.signIn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-muted-foreground mt-6 text-center text-sm">
          {T.noAccount}{" "}
          <Link to="/register" className="text-foreground font-medium underline underline-offset-4">
            {T.createAccount}
          </Link>
        </p>
      </div>
      </div>
    </div>
  );
}
