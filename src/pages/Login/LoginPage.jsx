import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, GraduationCap, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { resetUserPassword } from '../../services/authService.js';
import { APP_NAME, APP_SUBTITLE } from '../../utils/constants.js';
import { firebaseErrorMessage } from '../../utils/formatters.js';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Informe seu e-mail.');
      return;
    }

    if (resetMode) {
      setSubmitting(true);
      try {
        await resetUserPassword(email);
        toast.success('Se o e-mail estiver cadastrado, enviaremos um link de redefinição.');
        setResetMode(false);
      } catch (err) {
        toast.error(firebaseErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      toast.error('Informe sua senha.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Bem-vindo ao EduControl!');
      navigate(from, { replace: true });
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Painel institucional lateral (desktop) */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 shadow-lg shadow-primary-600/30">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight">{APP_NAME}</p>
            <p className="text-sm text-blue-200/80">{APP_SUBTITLE}</p>
          </div>
        </div>

        <div className="relative max-w-lg space-y-5">
          <h1 className="text-4xl font-bold leading-tight text-white">
            Controle completo do patrimônio da sua escola.
          </h1>
          <p className="text-base leading-relaxed text-blue-100/80">
            Cadastre bens, acompanhe localizações por setor e sala, registre movimentações com
            histórico permanente, realize inventários físicos e emita relatórios em segundos.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              'Rastreio por sala e setor',
              'Inventário físico guiado',
              'Controle de manutenções',
              'Exportação PDF, Excel e CSV',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-blue-100"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary-500" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-blue-200/60">
          Acesso restrito a colaboradores autorizados pela instituição.
        </p>
      </div>

      {/* Formulário de login */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-md">
              <GraduationCap className="h-6 w-6 text-primary-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">{APP_NAME}</p>
              <p className="text-xs text-slate-500">{APP_SUBTITLE}</p>
            </div>
          </div>

          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">
              {resetMode ? 'Recuperar senha' : 'Acessar o sistema'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {resetMode
                ? 'Informe o e-mail cadastrado para receber o link de redefinição.'
                : 'Entre com seu e-mail institucional e senha.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="login-email">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@escola.edu.br"
                    className="input pl-10"
                  />
                </div>
              </div>

              {!resetMode && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700" htmlFor="login-pass">
                      Senha
                    </label>
                    <button
                      type="button"
                      onClick={() => setResetMode(true)}
                      className="text-xs font-semibold text-primary-600 hover:text-primary-700"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-pass"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                      aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full py-3"
              >
                {submitting
                  ? 'Aguarde...'
                  : resetMode
                  ? 'Enviar link de recuperação'
                  : 'Entrar'}
              </button>

              {resetMode && (
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="btn btn-ghost w-full"
                >
                  Voltar para o login
                </button>
              )}
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Não há cadastro público. Novos usuários são criados exclusivamente pelo administrador.
          </p>
        </div>
      </div>
    </div>
  );
}
