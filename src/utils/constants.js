export const APP_NAME = 'EduControl';
export const APP_SUBTITLE = 'Gestão de Patrimônio Escolar';

export const ROLES = {
  admin: 'Administrador',
  consulta: 'Consulta',
};

export const CONSERVATION = [
  { value: 'excelente', label: 'Excelente', color: '#16a34a', badge: 'bg-green-100 text-green-700' },
  { value: 'bom', label: 'Bom', color: '#2563eb', badge: 'bg-blue-100 text-blue-700' },
  { value: 'regular', label: 'Regular', color: '#f59e0b', badge: 'bg-amber-100 text-amber-700' },
  { value: 'ruim', label: 'Ruim', color: '#f97316', badge: 'bg-orange-100 text-orange-700' },
  { value: 'inservivel', label: 'Inservível', color: '#dc2626', badge: 'bg-red-100 text-red-700' },
];

export const ASSET_STATUS = [
  { value: 'em_uso', label: 'Em uso', color: '#16a34a', badge: 'bg-green-100 text-green-700' },
  { value: 'disponivel', label: 'Disponível', color: '#2563eb', badge: 'bg-blue-100 text-blue-700' },
  { value: 'manutencao', label: 'Em manutenção', color: '#f59e0b', badge: 'bg-amber-100 text-amber-700' },
  { value: 'baixado', label: 'Baixado', color: '#64748b', badge: 'bg-slate-200 text-slate-700' },
  { value: 'extraviado', label: 'Extraviado', color: '#dc2626', badge: 'bg-red-100 text-red-700' },
];

export const CHECK_STATUS = [
  { value: 'pendente', label: 'Pendente', badge: 'bg-slate-100 text-slate-600' },
  { value: 'encontrado', label: 'Encontrado', badge: 'bg-green-100 text-green-700' },
  { value: 'nao_encontrado', label: 'Não encontrado', badge: 'bg-red-100 text-red-700' },
  { value: 'divergencia', label: 'Com divergência', badge: 'bg-amber-100 text-amber-700' },
  { value: 'avaliacao', label: 'Necessita de avaliação', badge: 'bg-purple-100 text-purple-700' },
];

export const INVENTORY_TYPES = [
  { value: 'escola', label: 'Toda a escola' },
  { value: 'setor', label: 'Setor específico' },
  { value: 'sala', label: 'Sala específica' },
  { value: 'categoria', label: 'Categoria específica' },
];

export const INVENTORY_STATUS = [
  { value: 'em_andamento', label: 'Em andamento', badge: 'bg-amber-100 text-amber-700' },
  { value: 'finalizado', label: 'Finalizado', badge: 'bg-green-100 text-green-700' },
];

export const MAINTENANCE_STATUS = [
  { value: 'aberta', label: 'Aberta', badge: 'bg-blue-100 text-blue-700' },
  { value: 'andamento', label: 'Em andamento', badge: 'bg-amber-100 text-amber-700' },
  { value: 'aguardando', label: 'Aguardando atendimento', badge: 'bg-purple-100 text-purple-700' },
  { value: 'concluida', label: 'Concluída', badge: 'bg-green-100 text-green-700' },
  { value: 'cancelada', label: 'Cancelada', badge: 'bg-slate-200 text-slate-600' },
];

export const ACTIVE_MAINTENANCE = ['aberta', 'andamento', 'aguardando'];

export const MAINTENANCE_TYPES = [
  { value: 'corretiva', label: 'Corretiva' },
  { value: 'preventiva', label: 'Preventiva' },
  { value: 'instalacao', label: 'Instalação / Configuração' },
  { value: 'outros', label: 'Outros' },
];

export const PAGE_SIZES = [10, 20, 50, 100];

export const CHART_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#f97316', '#8b5cf6', '#0ea5e9', '#ec4899', '#14b8a6', '#64748b', '#ef4444', '#84cc16'];

/** Retorna o rótulo de um valor em uma lista de opções. */
export function labelOf(list, value, fallback = '—') {
  return list.find((o) => o.value === value)?.label ?? fallback;
}

export function optionOf(list, value) {
  return list.find((o) => o.value === value);
}
