import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowUpDown,
  Edit2,
  Eye,
  Filter,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { deleteAsset, listAssets } from '../../services/assetService.js';
import { listCategories } from '../../services/categoryService.js';
import { listLocations, listSectors } from '../../services/locationService.js';
import { ASSET_STATUS, CONSERVATION } from '../../utils/constants.js';
import { firebaseErrorMessage, normalize } from '../../utils/formatters.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Badge from '../../components/common/Badge.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import AssetFormModal from './AssetFormModal.jsx';
import AssetDetailModal from './AssetDetailModal.jsx';

export default function AssetsPage() {
  const { isAdmin } = useAuth();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [locations, setLocations] = useState([]);

  // Filtros e ordenação
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [status, setStatus] = useState(() => searchParams.get('status') || '');
  const [conservation, setConservation] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modais
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    try {
      const [asts, cats, secs, locs] = await Promise.all([
        listAssets(),
        listCategories(),
        listSectors(),
        listLocations(),
      ]);
      setAssets(asts);
      setCategories(cats);
      setSectors(secs);
      setLocations(locs);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );
  const sectorMap = useMemo(
    () => Object.fromEntries(sectors.map((s) => [s.id, s])),
    [sectors]
  );
  const locationMap = useMemo(
    () => Object.fromEntries(locations.map((l) => [l.id, l])),
    [locations]
  );

  const roomsForFilter = useMemo(
    () => (sectorId ? locations.filter((l) => l.sectorId === sectorId) : locations),
    [locations, sectorId]
  );

  const filtered = useMemo(() => {
    const q = normalize(search);
    const list = assets.filter((a) => {
      if (q) {
        const hit =
          normalize(a.name).includes(q) ||
          normalize(a.code).includes(q) ||
          normalize(a.responsible).includes(q);
        if (!hit) return false;
      }
      if (categoryId && a.categoryId !== categoryId) return false;
      if (status && a.status !== status) return false;
      if (conservation && a.conservationStatus !== conservation) return false;
      if (locationId && a.locationId !== locationId) return false;
      if (sectorId) {
        const loc = locationMap[a.locationId];
        if (!loc || loc.sectorId !== sectorId) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort(
      (a, b) => String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''), 'pt-BR') * dir
    );

    return list;
  }, [
    assets,
    search,
    categoryId,
    sectorId,
    locationId,
    status,
    conservation,
    sortBy,
    sortDir,
    locationMap,
  ]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryId, sectorId, locationId, status, conservation, pageSize]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryId('');
    setSectorId('');
    setLocationId('');
    setStatus('');
    setConservation('');
  };

  const hasFilters = Boolean(search || categoryId || sectorId || locationId || status || conservation);

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteAsset(deleting);
      toast.success('Patrimônio excluído.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando patrimônios..." />;

  return (
    <div>
      <PageHeader
        title="Patrimônio"
        subtitle={`${assets.length} bem(ns) cadastrado(s) na instituição.`}
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn btn-primary"
            >
              <Plus className="h-4 w-4" />
              Novo Patrimônio
            </button>
          )
        }
      />

      {/* Filtros combinados */}
      <div className="card mb-5 space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por nome, código patrimonial ou responsável..."
              className="input pl-10"
            />
          </div>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn btn-secondary shrink-0">
              <RotateCcw className="h-4 w-4" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input"
            aria-label="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={sectorId}
            onChange={(e) => {
              setSectorId(e.target.value);
              setLocationId('');
            }}
            className="input"
            aria-label="Filtrar por setor"
          >
            <option value="">Todos os setores</option>
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="input"
            aria-label="Filtrar por sala"
          >
            <option value="">Todas as salas</option>
            {roomsForFilter.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input"
            aria-label="Filtrar por situação"
          >
            <option value="">Todas as situações</option>
            {ASSET_STATUS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={conservation}
            onChange={(e) => setConservation(e.target.value)}
            className="input"
            aria-label="Filtrar por estado de conservação"
          >
            <option value="">Toda conservação</option>
            {CONSERVATION.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Filter : Package}
          title={hasFilters ? 'Nenhum patrimônio encontrado com esses filtros' : 'Nenhum patrimônio cadastrado'}
          description={
            hasFilters
              ? 'Tente ajustar os filtros ou limpar a pesquisa.'
              : 'Comece cadastrando os bens e equipamentos da escola.'
          }
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn btn-secondary">
                Limpar filtros
              </button>
            ) : (
              isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                  className="btn btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Cadastrar primeiro patrimônio
                </button>
              )
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          {/* Tabela Desktop */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th className="table-th">
                    <button
                      type="button"
                      onClick={() => toggleSort('code')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Código <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="table-th">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Patrimônio <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="table-th">Categoria</th>
                  <th className="table-th">Localização</th>
                  <th className="table-th">Conservação</th>
                  <th className="table-th">Situação</th>
                  <th className="table-th">Responsável</th>
                  <th className="table-th text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((a) => {
                  const loc = locationMap[a.locationId];
                  const secName = loc ? sectorMap[loc.sectorId]?.name || loc.sector : '';
                  return (
                    <tr key={a.id} className="transition hover:bg-slate-50/70">
                      <td className="table-td font-mono text-xs font-semibold text-navy-700">
                        {a.code}
                      </td>
                      <td className="table-td">
                        <p className="font-semibold text-slate-900">{a.name}</p>
                        {a.description && (
                          <p className="line-clamp-1 text-xs text-slate-400">{a.description}</p>
                        )}
                      </td>
                      <td className="table-td text-xs">
                        {categoryMap[a.categoryId]?.name || '—'}
                      </td>
                      <td className="table-td">
                        {loc ? (
                          <div>
                            <p className="text-xs font-medium text-slate-800">{loc.name}</p>
                            {secName && <p className="text-[11px] text-slate-400">{secName}</p>}
                          </div>
                        ) : (
                          <span className="text-xs text-amber-600">Sem localização</span>
                        )}
                      </td>
                      <td className="table-td">
                        <Badge list={CONSERVATION} value={a.conservationStatus} />
                      </td>
                      <td className="table-td">
                        <Badge list={ASSET_STATUS} value={a.status} />
                      </td>
                      <td className="table-td text-xs text-slate-600">
                        {a.responsible || '—'}
                      </td>
                      <td className="table-td text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(a)}
                            className="icon-btn"
                            title="Detalhes"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(a);
                                  setFormOpen(true);
                                }}
                                className="icon-btn"
                                title="Editar"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(a)}
                                className="icon-btn hover:bg-red-50 hover:text-red-600"
                                title="Excluir"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards Mobile */}
          <div className="divide-y divide-slate-100 md:hidden">
            {paginated.map((a) => {
              const loc = locationMap[a.locationId];
              return (
                <div key={a.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-navy-700">
                        {a.code}
                      </span>
                      <h3 className="font-bold text-slate-900">{a.name}</h3>
                      <p className="text-xs text-slate-500">
                        {categoryMap[a.categoryId]?.name || 'Sem categoria'} •{' '}
                        {loc?.name || 'Sem localização'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge list={ASSET_STATUS} value={a.status} />
                      <Badge list={CONSERVATION} value={a.conservationStatus} />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewing(a)}
                        className="btn btn-secondary btn-sm"
                      >
                        <Eye className="h-3.5 w-3.5" /> Ver
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(a);
                              setFormOpen(true);
                            }}
                            className="icon-btn"
                            aria-label="Editar"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(a)}
                            className="icon-btn hover:text-red-600"
                            aria-label="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {a.responsible && (
                    <p className="text-[11px] text-slate-400">Responsável: {a.responsible}</p>
                  )}
                </div>
              );
            })}
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      <AssetFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        asset={editing}
        categories={categories}
        sectors={sectors}
        locations={locations}
        onSaved={load}
      />

      <AssetDetailModal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        asset={viewing}
        categoryMap={categoryMap}
        locationMap={locationMap}
        sectorMap={sectorMap}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Excluir patrimônio"
        message={`Deseja excluir permanentemente o patrimônio "${deleting?.name}" (${deleting?.code})? Se preferir manter o histórico, edite a situação para "Baixado".`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
