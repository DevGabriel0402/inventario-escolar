import {
  LayoutDashboard,
  Package,
  Tags,
  Building2,
  ArrowLeftRight,
  ClipboardCheck,
  Wrench,
  FileBarChart2,
  Users,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patrimonio', label: 'Patrimônio', icon: Package },
  { to: '/categorias', label: 'Categorias', icon: Tags },
  { to: '/setores', label: 'Setores e Salas', icon: Building2 },
  { to: '/movimentacoes', label: 'Movimentações', icon: ArrowLeftRight },
  { to: '/inventario', label: 'Inventário Físico', icon: ClipboardCheck },
  { to: '/manutencoes', label: 'Manutenções', icon: Wrench },
  { to: '/relatorios', label: 'Relatórios', icon: FileBarChart2 },
  { to: '/usuarios', label: 'Usuários', icon: Users, adminOnly: true },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];
