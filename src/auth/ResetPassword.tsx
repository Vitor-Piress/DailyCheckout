import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { InlineMutationProgress } from "../components/ui/ProgressBar";
import { SignatureFooter } from "../components/layout/SignatureFooter";
import { authClient } from "./authClient";
import { useAuth } from "./authContext";

export function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loading: sessionLoading, user } = useAuth();
  const token = new URLSearchParams(location.search).get("token");
  const recoveryError = new URLSearchParams(location.search).get("error");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const recoveryErrorMessage = getRecoveryErrorMessage(recoveryError);

  useEffect(() => {
    if (!recoveryErrorMessage) return;
    toast.error(recoveryErrorMessage, {
      id: "reset-password-recovery-error",
      duration: 6000,
    });
  }, [recoveryErrorMessage]);

  if (!sessionLoading && user) {
    return <Navigate replace to="/" />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      toast.error("O link de recuperação é inválido ou está incompleto.", {
        duration: 6000,
      });
      return;
    }

    if (password !== confirmation) {
      toast.error("As senhas não coincidem.", { duration: 6000 });
      return;
    }

    setSubmitting(true);

    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (resetError) {
        toast.error(getResetErrorMessage(resetError), { duration: 6000 });
        return;
      }

      setPassword("");
      setConfirmation("");
      setSuccess(true);
    } catch (cause: unknown) {
      console.error("Não foi possível redefinir a senha:", cause);
      toast.error(
        cause instanceof Error
          ? `Não foi possível definir a senha: ${cause.message}`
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
          Definir nova senha
        </h1>
        <p className="m-0 text-sm text-[#617067] sm:text-base">
          Escolha uma senha para acessar sua conta.
        </p>
      </div>
      <Panel className="p-4 sm:p-5">
        {success ? (
          <div className="grid gap-4">
            <div
              className="flex items-start gap-2.5 rounded-xl border border-[#bfe0c6] bg-[#e8f2ea] p-3.5 text-sm font-semibold text-[#245c35]"
              role="status"
            >
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              <span className="min-w-0 flex-1 leading-snug">
                Senha definida com sucesso. Agora você já pode entrar com seu e-mail e sua nova senha.
              </span>
            </div>
            <Button onClick={() => navigate("/login", { replace: true })} type="button">
              Ir para o login
            </Button>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
            <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
              Nova senha
              <input
                autoComplete="new-password"
                className="min-h-11 w-full rounded-[0.55rem] border border-[#c8d6ca] bg-white px-3 py-2 text-base font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840] sm:text-sm"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
              Confirmar nova senha
              <input
                autoComplete="new-password"
                className="min-h-11 w-full rounded-[0.55rem] border border-[#c8d6ca] bg-white px-3 py-2 text-base font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840] sm:text-sm"
                minLength={8}
                onChange={(event) => setConfirmation(event.target.value)}
                required
                type="password"
                value={confirmation}
              />
            </label>
            {!token && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-[#efd2d2] bg-[#fbeaea] p-3.5 text-sm font-semibold text-[#a83e3e]"
                role="alert"
              >
                <AlertCircle className="mt-0.5 shrink-0" size={18} />
                <span className="min-w-0 flex-1 leading-snug">
                  {recoveryErrorMessage ??
                    "Este link de recuperação é inválido ou está incompleto. Solicite um novo link."}
                </span>
              </div>
            )}
            <InlineMutationProgress
              active={submitting}
              label="Atualizando senha..."
            />
            <Button disabled={submitting || !token} type="submit">
              {submitting ? "Salvando..." : "Salvar nova senha"}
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

function getRecoveryErrorMessage(error: string | null) {
  if (!error) return null;
  if (error === "INVALID_TOKEN") {
    return "Este link de recuperação é inválido ou expirou. Solicite um novo link.";
  }
  return "Não foi possível validar o link de recuperação. Solicite um novo link.";
}

function getResetErrorMessage(error: { message?: string; code?: string }) {
  if (error.code === "INVALID_TOKEN") {
    return "Este link de recuperação é inválido ou expirou. Solicite um novo link.";
  }
  if (error.code === "PASSWORD_TOO_SHORT" || error.code === "INVALID_PASSWORD") {
    return "A senha não atende aos requisitos do Neon Auth. Escolha uma senha mais forte.";
  }
  return error.message || "Não foi possível definir a nova senha.";
}
