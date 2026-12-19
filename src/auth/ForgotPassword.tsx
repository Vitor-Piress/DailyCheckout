import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { InlineMutationProgress } from "../components/ui/ProgressBar";
import { SignatureFooter } from "../components/layout/SignatureFooter";
import { authClient } from "./authClient";
import { useAuth } from "./authContext";

export function ForgotPassword() {
  const navigate = useNavigate();
  const { loading: sessionLoading, user } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  if (!sessionLoading && user) {
    return <Navigate replace to="/" />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);

    try {
      const { error: requestError } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      if (requestError) {
        toast.error(getAuthErrorMessage(requestError), { duration: 6000 });
        return;
      }

      setSent(true);
    } catch (cause: unknown) {
      console.error("Não foi possível solicitar a recuperação de senha:", cause);
      toast.error(
        cause instanceof Error
          ? `Não foi possível enviar o link: ${cause.message}`
          : "Não foi possível conectar ao serviço de autenticação.",
        { duration: 6000 },
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="motion-page mx-auto grid min-h-dvh w-full max-w-[28rem] content-center gap-5 px-5 py-8 sm:px-6">
      <div className="px-0.5">
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
          DailyCheckout
        </p>
        <h1 className="mb-1.5 text-[clamp(1.75rem,7vw,2.5rem)] font-bold leading-tight tracking-[-0.04em]">
          Recuperar senha
        </h1>
        <p className="m-0 text-sm text-[#617067] sm:text-base">
          Informe seu e-mail para receber um link seguro de recuperação.
        </p>
      </div>
      <Panel className="p-4 sm:p-5">
        {sent ? (
          <div className="grid gap-4">
            <div
              className="flex items-start gap-2.5 rounded-xl border border-[#bfe0c6] bg-[#e8f2ea] p-3.5 text-sm font-semibold text-[#245c35]"
              role="status"
            >
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              <span className="min-w-0 flex-1 leading-snug">
                Se existir uma conta para este e-mail, enviaremos um link de recuperação. Verifique sua caixa de entrada.
              </span>
            </div>
            <Button onClick={() => navigate("/login")} type="button">
              Voltar para o login
            </Button>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
            <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
              E-mail
              <input
                autoComplete="email"
                className="min-h-11 w-full rounded-[0.55rem] border border-[#c8d6ca] bg-white px-3 py-2 text-base font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840] sm:text-sm"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <InlineMutationProgress
              active={submitting}
              label="Enviando link de recuperação..."
            />
            <Button disabled={submitting} type="submit">
              {submitting ? "Enviando..." : "Enviar link de recuperação"}
            </Button>
            <button
              className="min-h-10 rounded-lg px-2 py-1.5 text-sm font-bold text-[#2f6840] underline underline-offset-2 transition hover:bg-[#f5f7f4]"
              onClick={() => navigate("/login")}
              type="button"
            >
              Voltar para o login
            </button>
          </form>
        )}
      </Panel>
      <SignatureFooter className="mt-1" />
    </section>
  );
}

function getAuthErrorMessage(error: { message?: string; code?: string }) {
  if (error.code === "USER_NOT_FOUND") {
    return "Não encontramos uma conta com esse e-mail.";
  }

  return error.message || "Não foi possível solicitar a recuperação de senha.";
}
