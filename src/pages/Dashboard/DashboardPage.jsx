import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MapPinOff,
  Package,
  PackageCheck,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { listAssets } from '../../services/assetService.js';
import { listCategories } from '../../services/categoryService.js';
import { listLocations, listSectors } from '../../services/locationService.js';
import { listMovements } from '../../services/movementService.js';
import { listInventories } from '../../services/inventoryService.js';
import { CHART_COLORS, CONSERVATION } from '../../utils/constants.js';
import {
  formatDateTime,
  formatLongDate,
  formatNumber,
  lastMonths,
  monthKey,
  monthLabel,
  toDate,
} from '../../utils/formatters.js';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';

export default function DashboardPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    assets: [],
    categories: [],
    sectors: [],
    locations: [],
    movements: [],
    inventories: [],
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      listAssets(),
      listCategories(),
      listSectors(),
      listLocations(),
      listMovements(),
      listInventories(),
    ])
      .then(([assets, categories, sectors, locations, movements, inventories]) => {
        if (active) {
          setData({ assets, categories, sectors, locations, movements, inventories });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const { assets, categories, sectors, locations, movements, inventories } = data;
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const secMap = Object.fromEntries(sectors.map((s) => [s.id, s.name]));
    const locMap = Object.fromEntries(locations.map((l) => [l.id, l]));
    const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));

    let emUso = 0;
    let manutencao = 0;
    let disponivel = 0;
    let baixado = 0;
    let totalValue = 0;
    let semLocal = 0;
    let precisaAvaliacao = 0;

    const byCatCount = {};
    const bySectorCount = {};
    const byConsCount = Object.fromEntries(CONSERVATION.map((c) => [c.value, 0]));

    assets.forEach((a) => {
      if (a.status === 'em_uso') emUso += 1;
      else if (a.status === 'manutencao') manutencao += 1;
      else if (a.status === 'disponivel') disponivel += 1;
      else if (a.status === 'baixado') baixado += 1;

      if (a.status !== 'baixado') {
        totalValue += Number(a.acquisitionValue) || 0;
        if (!a.locationId) semLocal += 1;
        if (a.conservationStatus === 'ruim' || a.conservationStatus === 'inservivel') {
          precisaAvaliacao += 1;
        }
      }

      const catName = catMap[a.categoryId] || 'Sem categoria';
      byCatCount[catName] = (byCatCount[catName] || 0) + 1;

      const loc = locMap[a.locationId];
      const secName = loc ? secMap[loc.sectorId] || loc.sector || 'Sem setor' : 'Sem localização';
      bySectorCount[secName] = (bySectorCount[secName] || 0) + 1;

      if (a.conservationStatus in byConsCount) {
        byConsCount[a.conservationStatus] += 1;
      }
    });

    const byCategory = Object.entries(byCatCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const bySector = Object.entries(bySectorCount)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const byConservation = CONSERVATION.map((c) => ({
      name: c.label,
      value: byConsCount[c.value] || 0,
      color: c.color,
    }));

    // Últimos 6 meses: evolução de patrimônios e movimentações
    const months = lastMonths(6);
    const assetMonthly = Object.fromEntries(months.map((m) => [m, 0]));
    const movMonthly = Object.fromEntries(months.map((m) => [m, 0]));

    assets.forEach((a) => {
      const d = toDate(a.createdAt) || toDate(a.acquisitionDate);
      if (!d) return;
      const k = monthKey(d);
      if (k in assetMonthly) assetMonthly[k] += 1;
    });

    movements.forEach((m) => {
      const d = toDate(m.date);
      if (!d) return;
      const k = monthKey(d);
      if (k in movMonthly) movMonthly[k] += 1;
    });

    const evolutionData = months.map((k) => ({
      mes: monthLabel(k),
      cadastros: assetMonthly[k],
    }));

    const movementTrendData = months.map((k) => ({
      mes: monthLabel(k),
      movimentacoes: movMonthly[k],
    }));

    const pendingInventories = inventories.filter((i) => i.status === 'em_andamento').length;

    const recentMovements = movements.slice(0, 5).map((m) => ({
      ...m,
      assetName: assetMap[m.assetId]?.name || 'Patrimônio removido',
      assetCode: assetMap[m.assetId]?.code || '',
      originName: m.originLocationId ? locMap[m.originLocationId]?.name || 'Sala anterior' : 'Sem localização',
      destName: locMap[m.destinationLocationId]?.name || 'Nova sala',
    }));

    return {
      total: assets.length,
      emUso,
      manutencao,
      disponivel,
      baixado,
      totalValue,
      semLocal,
      precisaAvaliacao,
      pendingInventories,
      byCategory,
      bySector,
      byConservation,
      evolutionData,
      movementTrendData,
      recentMovements,
    };
  }, [data]);

  if (loading) {
    return <LoadingSpinner label="Carregando indicadores do patrimônio..." />;
  }

  const firstName = (profile?.name || 'Administrador').split(' ')[0];

  const kpis = [
    {
      label: 'Total de Patrimônios',
      value: formatNumber(stats.total),
      icon: Package,
      bg: 'from-primary-600 to-blue-500',
      to: '/patrimonio',
    },
    {
      label: 'Em Uso',
      value: formatNumber(stats.emUso),
      icon: CheckCircle2,
      bg: 'from-emerald-600 to-green-500',
      to: '/patrimonio?status=em_uso',
    },
    {
      label: 'Em Manutenção',
      value: formatNumber(stats.manutencao),
      icon: Wrench,
      bg: 'from-amber-500 to-orange-500',
      to: '/manutencoes',
    },
    {
      label: 'Disponíveis',
      value: formatNumber(stats.disponivel),
      icon: PackageCheck,
      bg: 'from-sky-600 to-cyan-500',
      to: '/patrimonio?status=disponivel',
    },
    {
      label: 'Baixados',
      value: formatNumber(stats.baixado),
      icon: Archive,
      bg: 'from-slate-600 to-slate-500',
      to: '/patrimonio?status=baixado',
    },
    {
      label: 'Sem Localização',
      value: formatNumber(stats.semLocal),
      icon: MapPinOff,
      bg: 'from-navy-800 to-indigo-700',
      to: '/patrimonio',
    },
  ];

  const alerts = [
    {
      label: 'Equipamentos em manutenção',
      count: stats.manutencao,
      icon: Wrench,
      color: 'text-amber-600 bg-amber-50',
      to: '/manutencoes',
    },
    {
      label: 'Itens que precisam de avaliação (ruim / inservível)',
      count: stats.precisaAvaliacao,
      icon: AlertTriangle,
      color: 'text-red-600 bg-red-50',
      to: '/patrimonio',
    },
    {
      label: 'Inventários físicos pendentes',
      count: stats.pendingInventories,
      icon: ClipboardList,
      color: 'text-purple-600 bg-purple-50',
      to: '/inventario',
    },
    {
      label: 'Patrimônios sem localização definida',
      count: stats.semLocal,
      icon: MapPinOff,
      color: 'text-sky-600 bg-sky-50',
      to: '/patrimonio',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Saudação e data */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Olá, {firstName}!
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Aqui está o resumo atualizado do patrimônio da sua escola.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm">
          <Calendar className="h-4 w-4 text-primary-600" />
          <span className="capitalize">{formatLongDate()}</span>
        </div>
      </div>

      {/* Cards KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map(({ label, value, icon: Icon, bg, to }) => (
          <Link
            key={label}
            to={to}
            className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${bg} p-5 text-white shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-white/85">{label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{value}</p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                <Icon className="h-5 w-5 text-white" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Linha 1 de gráficos: Por Categoria + Movimentações Recentes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Patrimônio por Categoria</h2>
              <p className="text-xs text-slate-500">Distribuição total dos bens cadastrados</p>
            </div>
            <Link
              to="/categorias"
              className="text-xs font-semibold text-primary-600 hover:text-primary-700"
            >
              Ver categorias
            </Link>
          </div>

          {stats.byCategory.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-400">
              Nenhum patrimônio cadastrado ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.byCategory}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {stats.byCategory.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v} item(ns)`, 'Quantidade']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {stats.byCategory.map((item, idx) => {
                  const pct = stats.total ? Math.round((item.value / stats.total) * 100) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate font-medium text-slate-700">{item.name}</span>
                      </div>
                      <span className="shrink-0 font-semibold text-slate-900">
                        {item.value} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Movimentações Recentes */}
        <div className="card flex flex-col p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Movimentações Recentes</h2>
              <p className="text-xs text-slate-500">Últimas transferências entre salas</p>
            </div>
            <Link
              to="/movimentacoes"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
            >
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.recentMovements.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-10 text-sm text-slate-400">
              Nenhuma movimentação registrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.recentMovements.map((m) => (
                <div key={m.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                      <ArrowLeftRight className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {m.assetName}{' '}
                        {m.assetCode && (
                          <span className="font-mono text-xs font-normal text-slate-400">
                            ({m.assetCode})
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {m.originName} → <strong className="text-slate-700">{m.destName}</strong>
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatDateTime(m.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Linha 2 de gráficos: Por Setor + Estado de Conservação */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Patrimônio por Setor</h2>
              <p className="text-xs text-slate-500">Quantidade de bens por área física</p>
            </div>
            <Link
              to="/setores"
              className="text-xs font-semibold text-primary-600 hover:text-primary-700"
            >
              Gerenciar setores
            </Link>
          </div>
          {stats.bySector.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Nenhum dado disponível.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.bySector} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(v) => [`${v} bem(ns)`, 'Quantidade']} />
                  <Bar dataKey="value" fill="#2563eb" radius={[8, 8, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Estado de Conservação</h2>
            <p className="text-xs text-slate-500">Condição atual dos bens cadastrados</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.byConservation}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="name" width={74} tick={{ fontSize: 12, fill: '#334155' }} />
                <Tooltip formatter={(v) => [`${v} bem(ns)`, 'Quantidade']} />
                <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={20}>
                  {stats.byConservation.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Linha 3: Evolução + Quantidade de Movimentações */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Evolução do Patrimônio Cadastrado</h2>
            <p className="text-xs text-slate-500">Novos bens registrados nos últimos 6 meses</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.evolutionData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="evolGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => [`${v} cadastro(s)`, 'Total']} />
                <Area
                  type="monotone"
                  dataKey="cadastros"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#evolGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Quantidade de Movimentações</h2>
            <p className="text-xs text-slate-500">Transferências realizadas nos últimos 6 meses</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.movementTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip formatter={(v) => [`${v} movimentação(ões)`, 'Total']} />
                <Bar dataKey="movimentacoes" fill="#0ea5e9" radius={[8, 8, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Alertas e Banner de Relatórios */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-8">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Alertas do Patrimônio</h2>
            <p className="text-xs text-slate-500">Pontos de atenção calculados automaticamente</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {alerts.map(({ label, count, icon: Icon, color, to }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200 hover:bg-white"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">{label}</span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    count > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {count}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-primary-50 via-blue-50 to-indigo-100 p-6 lg:col-span-4">
          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-600 text-white shadow-md shadow-primary-600/25">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">Inventário sempre atualizado!</h3>
            <p className="mt-1 text-sm text-slate-600">
              Exporte relatórios completos em PDF, Excel e CSV com filtros por setor, sala, categoria e período.
            </p>
          </div>
          <Link to="/relatorios" className="btn btn-primary mt-5 w-fit">
            Ver Relatórios <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
