import { NavLink } from 'react-router-dom';
import { GraduationCap, LogOut, ShieldCheck, X } from 'lucide-react';
import { APP_NAME, APP_SUBTITLE } from '../../utils/constants.js';
import { NAV_ITEMS } from './navItems.js';

function Brand({ onClose }) {
  return (
    <div className="flex items-center justify-between px-5 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white shadow-md shadow-primary-600/30">
          <GraduationCap className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold leading-tight text-white">{APP_NAME}</p>
          <p className="truncate text-[11px] font-medium text-blue-200/80">{APP_SUBTITLE}</p>
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export default function Sidebar({ isAdmin, onLogout, open, onClose }) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const navContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950 text-white">
      <Brand onClose={onClose} />

      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {visibleItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-primary-600 text-white shadow-md shadow-primary-600/25'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}

        <div className="my-3 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-blue-100/80 transition hover:bg-red-500/20 hover:text-red-200"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            <span>Sair</span>
          </button>
        </div>
      </nav>

      <div className="p-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-blue-200">
            <ShieldCheck className="h-4 w-4 text-primary-500" />
            <span>Controle Patrimonial</span>
          </div>
          <p className="text-xs leading-relaxed text-blue-100/75">
            Uma escola melhor começa com um controle eficiente e transparente!
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar fixo */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
