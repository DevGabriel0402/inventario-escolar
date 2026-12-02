import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Package, FileBarChart2, Menu } from 'lucide-react';

export default function MobileNav({ onOpenMenu }) {
  const linkClass = ({ isActive }) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
      isActive ? 'text-primary-600' : 'text-slate-500'
    }`;

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden">
      <NavLink to="/" end className={linkClass}>
        <LayoutDashboard className="h-5 w-5" />
        <span>Início</span>
      </NavLink>
      <NavLink to="/patrimonio" className={linkClass}>
        <Package className="h-5 w-5" />
        <span>Patrimônio</span>
      </NavLink>
      <NavLink to="/relatorios" className={linkClass}>
        <FileBarChart2 className="h-5 w-5" />
        <span>Relatórios</span>
      </NavLink>
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-slate-500"
      >
        <Menu className="h-5 w-5" />
        <span>Mais</span>
      </button>
    </nav>
  );
}
