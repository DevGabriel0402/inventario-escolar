import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileBarChart2, FileSpreadsheet, FileText } from 'lucide-react';
import { listAssets } from '../../services/assetService.js';
import { listCategories } from '../../services/categoryService.js';
import { listLocations, listSectors } from '../../services/locationService.js';
import { listMovements } from '../../services/movementService.js';
import { listInventories, listInventoryItems } from '../../services/inventoryService.js';
import { listUsers } from '../../services/authService.js';
import { getSchoolSettings } from '../../services/schoolService.js';
import { exportToCSV, exportToExcel, exportToPDF } from '../../services/reportService.js';
import {
  ASSET_STATUS,
  CHECK_STATUS,
  CONSERVATION,
  labelOf,
} from '../../utils/constants.js';
import {
  firebaseErrorMessage,
  formatDateTime,
  toISODate,
  toDate,
} from '../../utils/formatters.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import DateInput from '../../components/forms/DateInput.jsx';
import FormField from '../../components/forms/FormField.jsx';

const REPORT_TYPES = [
  { id: 'completo', label: 'Inventário completo' },
  { id: 'categoria', label: 'Patrimônio por categoria' },
  { id: 'setor', label: 'Patrimônio por setor' },
  { id: 'sala', label: 'Patrimônio por sala' },
  { id: 'manutencao', label: 'Patrimônio em manutenção' },
  { id: 'disponivel', label: 'Patrimônio disponível' },
  { id: 'baixado', label: 'Patrimônio baixado' },
  { id: 'conservacao', label: 'Patrimônio por estado de conservação' },
  { id: 'movimentacoes', label: 'Histórico de movimentações' },
  { id: 'inventario_fisico', label: 'Resultado do inventário físico' },
  { id: 'resumo_categoria', label: 'Resumo por categoria' },
];

export default function ReportsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    assets: [],
    categories: [],
    sectors: [],
    locations: [],
    movements: [],
    inventories: [],
    users: [],
    school: null,
  });

  const [reportType, setReportType] = useState('completo');
  const [categoryId, setCategoryId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [conservation, setConservation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedInvId, setSelectedInvId] = useState('');
  const [invItems, setInvItems] = useState([]);
  const [loadingInv, setLoadingInv] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      listAssets(),
      listCategories(),
      listSectors(),
      listLocations(),
      listMovements(),
      listInventories(),
      listUsers().catch(() => []),
      getSchoolSettings().catch(() => null),
    ])
      .then(([assets, categories, sectors, locations, movements, inventories, users, school]) => {
        if (!active) return;
        setData({ assets, categories, sectors, locations, movements, inventories, users, school });
        if (inventories[0]) setSelectedInvId(inventories[0].id);
      })
      .catch((err) => toast.error(firebaseErrorMessage(err)))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (reportType !== 'inventario_fisico' || !selectedInvId) return;
    let active = true;
    setLoadingInv(true);
    listInventoryItems(selectedInvId)
      .then((list) => {
        if (active) setInvItems(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingInv(false);
      });
    return () => {
      active = false;
    };
  }, [reportType, selectedInvId]);

  const maps = useMemo(() => {
    const cat = Object.fromEntries(data.categories.map((c) => [c.id, c.name]));
    const sec = Object.fromEntries(data.sectors.map((s) => [s.id, s.name]));
    const loc = Object.fromEntries(data.locations.map((l) => [l.id, l]));
    const ast = Object.fromEntries(data.assets.map((a) => [a.id, a]));
    const usr = Object.fromEntries(data.users.map((u) => [u.id, u.name]));
    return { cat, sec, loc, ast, usr };
  }, [data]);

  const assetColumns = [
    { key: 'code', label: 'Código' },
    { key: 'name', label: 'Patrimônio' },
    { key: 'category', label: 'Categoria' },
    { key: 'sector', label: 'Setor' },
    { key: 'room', label: 'Sala' },
    { key: 'responsible', label: 'Responsável' },
    { key: 'conservation', label: 'Conservação' },
    { key: 'status', label: 'Situação' },
  ];

  const reportData = useMemo(() => {
    const { assets, movements, inventories } = data;
    const { cat, sec, loc, ast, usr } = maps;

    const mapAssetRow = (a) => {
      const room = loc[a.locationId];
      const sectorName = room ? sec[room.sectorId] || room.sector || '—' : '—';
      return {
        code: a.code,
        name: a.name,
        category: cat[a.categoryId] || 'Sem categoria',
        sector: sectorName,
        room: room?.name || 'Sem localização',
        responsible: a.responsible || '—',
        conservation: labelOf(CONSERVATION, a.conservationStatus),
        status: labelOf(ASSET_STATUS, a.status),
      };
    };

    const title = REPORT_TYPES.find((r) => r.id === reportType)?.label || 'Relatório';

    if (reportType === 'movimentacoes') {
      const filtered = movements.filter((m) => {
        const iso = toISODate(toDate(m.date));
        if (startDate && startDate !== 'invalid' && iso && iso < startDate) return false;
        if (endDate && endDate !== 'invalid' && iso && iso > endDate) return false;
        return true;
      });
      return {
        title,
        subtitle: `Total de movimentações: ${filtered.length}`,
        summaryText: `Total de movimentações no período: ${filtered.length}`,
        columns: [
          { key: 'date', label: 'Data' },
          { key: 'code', label: 'Código' },
          { key: 'asset', label: 'Patrimônio' },
          { key: 'origin', label: 'Origem' },
          { key: 'destination', label: 'Destino' },
          { key: 'reason', label: 'Motivo' },
          { key: 'responsible', label: 'Responsável' },
        ],
        rows: filtered.map((m) => ({
          date: formatDateTime(m.date),
          code: ast[m.assetId]?.code || '—',
          asset: ast[m.assetId]?.name || 'Patrimônio removido',
          origin: m.originLocationId ? loc[m.originLocationId]?.name || '—' : 'Sem localização',
          destination: loc[m.destinationLocationId]?.name || '—',
          reason: m.reason || '—',
          responsible: usr[m.responsibleUserId] || 'Administrador',
        })),
      };
    }

    if (reportType === 'inventario_fisico') {
      const inv = inventories.find((i) => i.id === selectedInvId);
      const rows = invItems.map((it) => {
        const a = ast[it.assetId];
        const room = a?.locationId ? loc[a.locationId] : null;
        return {
          code: a?.code || '—',
          asset: a?.name || 'Patrimônio removido',
          room: room?.name || 'Sem localização',
          checkingStatus: labelOf(CHECK_STATUS, it.checkingStatus),
          checkedAt: formatDateTime(it.checkedAt),
          observations: it.observations || '—',
        };
      });
      const found = invItems.filter((i) => i.checkingStatus === 'encontrado').length;
      return {
        title: inv ? `${title} — ${inv.name}` : title,
        subtitle: inv ? `Início: ${formatDateTime(inv.startDate)}` : '',
        summaryText: `Total conferido: ${invItems.length} • Encontrados: ${found}`,
        columns: [
          { key: 'code', label: 'Código' },
          { key: 'asset', label: 'Patrimônio' },
          { key: 'room', label: 'Sala esperada' },
          { key: 'checkingStatus', label: 'Resultado' },
          { key: 'checkedAt', label: 'Conferido em' },
          { key: 'observations', label: 'Observações' },
        ],
        rows,
      };
    }

    if (reportType === 'resumo_categoria') {
      const byCat = {};
      let grandQty = 0;
      assets
        .filter((a) => a.status !== 'baixado')
        .forEach((a) => {
          const name = cat[a.categoryId] || 'Sem categoria';
          if (!byCat[name]) byCat[name] = { category: name, qty: 0 };
          byCat[name].qty += 1;
          grandQty += 1;
        });
      const rows = Object.values(byCat)
        .sort((a, b) => b.qty - a.qty)
        .map((r) => ({
          category: r.category,
          qty: r.qty,
          pct: grandQty > 0 ? `${((r.qty / grandQty) * 100).toFixed(1)}%` : '0%',
        }));
      return {
        title,
        subtitle: 'Resumo quantitativo dos bens ativos (exclui patrimônios baixados)',
        summaryText: `Total de bens ativos: ${grandQty}`,
        columns: [
          { key: 'category', label: 'Categoria' },
          { key: 'qty', label: 'Quantidade' },
          { key: 'pct', label: '% do Total' },
        ],
        rows,
      };
    }

    // Demais relatórios baseados na lista de patrimônios
    let list = [...assets];
    if (reportType === 'categoria' && categoryId) {
      list = list.filter((a) => a.categoryId === categoryId);
    } else if (reportType === 'setor' && sectorId) {
      list = list.filter((a) => loc[a.locationId]?.sectorId === sectorId);
    } else if (reportType === 'sala' && locationId) {
      list = list.filter((a) => a.locationId === locationId);
    } else if (reportType === 'manutencao') {
      list = list.filter((a) => a.status === 'manutencao');
    } else if (reportType === 'disponivel') {
      list = list.filter((a) => a.status === 'disponivel');
    } else if (reportType === 'baixado') {
      list = list.filter((a) => a.status === 'baixado');
    } else if (reportType === 'conservacao' && conservation) {
      list = list.filter((a) => a.conservationStatus === conservation);
    }

    const rows = list.map(mapAssetRow);

    return {
      title,
      subtitle: `Registros encontrados: ${rows.length}`,
      summaryText: `Total de registros: ${rows.length} item(ns)`,
      columns: assetColumns,
      rows,
    };
  }, [
    data,
    maps,
    reportType,
    categoryId,
    sectorId,
    locationId,
    conservation,
    startDate,
    endDate,
    selectedInvId,
    invItems,
  ]);

  const handleExport = (format) => {
    if (reportData.rows.length === 0) {
      toast.error('Não há dados para exportar neste relatório.');
      return;
    }
    const schoolName = data.school?.name || 'EduControl — Gestão de Patrimônio Escolar';
    try {
      if (format === 'pdf') {
        exportToPDF({ ...reportData, schoolName });
      } else if (format === 'excel') {
        exportToExcel(reportData);
      } else {
        exportToCSV(reportData);
      }
      toast.success(`Relatório exportado em ${format.toUpperCase()}!`);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Preparando relatórios..." />;

  return (
    <div>
      <PageHeader
        title="Relatórios"
        subtitle="Gere relatórios gerenciais e exporte gratuitamente em PDF, Excel ou CSV."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleExport('pdf')} className="btn btn-primary">
              <FileText className="h-4 w-4" />
              Exportar PDF
            </button>
            <button
              type="button"
              onClick={() => handleExport('excel')}
              className="btn btn-secondary"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Excel
            </button>
            <button type="button" onClick={() => handleExport('csv')} className="btn btn-secondary">
              <Download className="h-4 w-4 text-slate-600" />
              CSV
            </button>
          </div>
        }
      />

      {/* Seletor de relatório e filtros */}
      <div className="card mb-5 p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormField label="Tipo de relatório" className="md:col-span-2">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="input font-medium"
            >
              {REPORT_TYPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </FormField>

          {reportType === 'categoria' && (
            <FormField label="Filtrar categoria">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="input"
              >
                <option value="">Todas as categorias</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {reportType === 'setor' && (
            <FormField label="Filtrar setor">
              <select
                value={sectorId}
                onChange={(e) => setSectorId(e.target.value)}
                className="input"
              >
                <option value="">Todos os setores</option>
                {data.sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {reportType === 'sala' && (
            <FormField label="Filtrar sala">
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="input"
              >
                <option value="">Todas as salas</option>
                {data.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {reportType === 'conservacao' && (
            <FormField label="Estado de conservação">
              <select
                value={conservation}
                onChange={(e) => setConservation(e.target.value)}
                className="input"
              >
                <option value="">Todos os estados</option>
                {CONSERVATION.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {reportType === 'inventario_fisico' && (
            <FormField label="Inventário físico">
              <select
                value={selectedInvId}
                onChange={(e) => setSelectedInvId(e.target.value)}
                className="input"
              >
                {data.inventories.length === 0 && <option value="">Nenhum inventário</option>}
                {data.inventories.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        {reportType === 'movimentacoes' && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:max-w-lg">
            <FormField label="Data inicial">
              <DateInput value={startDate} onChange={setStartDate} />
            </FormField>
            <FormField label="Data final">
              <DateInput value={endDate} onChange={setEndDate} />
            </FormField>
          </div>
        )}

        <div className="mt-4 rounded-xl bg-navy-50 px-4 py-2.5 text-xs font-semibold text-navy-800">
          {reportData.summaryText}
        </div>
      </div>

      {/* Prévia da tabela */}
      {loadingInv ? (
        <LoadingSpinner label="Carregando resultado do inventário..." />
      ) : reportData.rows.length === 0 ? (
        <EmptyState
          icon={FileBarChart2}
          title="Nenhum registro encontrado para este relatório"
          description="Ajuste os filtros ou cadastre dados no sistema para visualizar e exportar."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  {reportData.columns.map((c) => (
                    <th key={c.key} className="table-th">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.rows.slice(0, 100).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {reportData.columns.map((c) => (
                      <td key={c.key} className="table-td whitespace-nowrap text-xs">
                        {row[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reportData.rows.length > 100 && (
            <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center text-xs text-slate-500">
              Exibindo os primeiros 100 registros na prévia. A exportação inclui todos os{' '}
              <strong>{reportData.rows.length}</strong> registros.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
