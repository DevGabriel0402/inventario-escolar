import { Link } from 'react-router-dom';
import { Bell, GraduationCap, Menu, User } from 'lucide-react';
import { APP_NAME, APP_SUBTITLE, ROLES } from '../../utils/constants.js';

export default function Header({ profile, schoolName, onOpenMenu, alertCount = 0 }) {
  const initials = (profile?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-navy-900 text-white lg:bg-white lg:text-slate-800">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white/90 hover:bg-white/10 lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Logo mobile */}
          <Link to="/" className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-white">{APP_NAME}</p>
              <p className="truncate text-[10px] text-blue-200/80">{APP_SUBTITLE}</p>
            </div>
          </Link>

          {/* Nome da escola no desktop */}
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-sm font-semibold text-slate-800">
              {schoolName || APP_SUBTITLE}
            </p>
            <p className="text-xs text-slate-400">Sistema de Inventário e Patrimônio</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/manutencoes"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/10 lg:text-slate-600 lg:hover:bg-slate-100"
            title="Manutenções e alertas"
            aria-label="Manutenções e alertas"
          >
            <Bell className="h-5 w-5" />
            {alertCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {alertCount > 99 ? '99+' : alertCount}
              </span>
            )}
          </Link>

          <Link
            to="/configuracoes"
            className="hidden items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 transition hover:bg-slate-100 sm:flex"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-xs font-bold text-white">
              {initials || <User className="h-4 w-4" />}
            </div>
            <div className="text-left leading-tight">
              <p className="max-w-[140px] truncate text-xs font-semibold text-slate-800">
                {profile?.name || 'Usuário'}
              </p>
              <p className="text-[11px] text-slate-500">
                {ROLES[profile?.role] || 'Acesso'}
              </p>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
