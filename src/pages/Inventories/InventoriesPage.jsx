import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { listAssets } from '../../services/assetService.js';
import { listCategories } from '../../services/categoryService.js';
import { listLocations, listSectors } from '../../services/locationService.js';
import {
  checkInventoryItem,
  createInventory,
  deleteInventory,
  finalizeInventory,
  listInventories,
  listInventoryItems,
} from '../../services/inventoryService.js';
import { listUsers } from '../../services/authService.js';
import {
  CHECK_STATUS,
  INVENTORY_STATUS,
  INVENTORY_TYPES,
  labelOf,
} from '../../utils/constants.js';
import { firebaseErrorMessage, formatDateTime, normalize } from '../../utils/formatters.js';
import { required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Badge from '../../components/common/Badge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY = {
  name: '',
  type: 'escola',
  sectorId: '',
  locationId: '',
  categoryId: '',
};

export default function InventoriesPage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [inventories, setInventories] = useState([]);
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);

  // Modal novo inventário
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);

  // Conferência aberta
  const [activeInv, setActiveInv] = useState(null);
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemSearch, setItemSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [obsDraft, setObsDraft] = useState({});
  const [savingItemId, setSavingItemId] = useState(null);

  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [deletingInv, setDeletingInv] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const [invs, asts, cats, secs, locs, usrs] = await Promise.all([
        listInventories(),
        listAssets(),
        listCategories(),
        listSectors(),
        listLocations(),
        listUsers().catch(() => []),
      ]);
      setInventories(invs);
      setAssets(asts);
      setCategories(cats);
      setSectors(secs);
      setLocations(locs);
      setUsers(usrs);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const secMap = useMemo(() => Object.fromEntries(sectors.map((s) => [s.id, s])), [sectors]);
  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l])), [locations]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const openInventory = async (inv) => {
    setActiveInv(inv);
    setItemSearch('');
    setStatusFilter('');
    setLoadingItems(true);
    try {
      const list = await listInventoryItems(inv.id);
      setItems(list);
      setObsDraft(Object.fromEntries(list.map((it) => [it.id, it.observations || ''])));
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setLoadingItems(false);
    }
  };

  const expectedForForm = useMemo(() => {
    const activeAssets = assets.filter((a) => a.status !== 'baixado');
    if (form.type === 'escola') return activeAssets;
    if (form.type === 'setor') {
      if (!form.sectorId) return [];
      const roomIds = new Set(
        locations.filter((l) => l.sectorId === form.sectorId).map((l) => l.id)
      );
      return activeAssets.filter((a) => roomIds.has(a.locationId));
    }
    if (form.type === 'sala') {
      return form.locationId ? activeAssets.filter((a) => a.locationId === form.locationId) : [];
    }
    if (form.type === 'categoria') {
      return form.categoryId ? activeAssets.filter((a) => a.categoryId === form.categoryId) : [];
    }
    return [];
  }, [assets, locations, form.type, form.sectorId, form.locationId, form.categoryId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = runValidators(form, {
      name: [(v) => required(v, 'Informe um nome para este inventário.')],
      sectorId: [() => (form.type === 'setor' && !form.sectorId ? 'Selecione o setor.' : '')],
      locationId: [() => (form.type === 'sala' && !form.locationId ? 'Selecione a sala.' : '')],
      categoryId: [
        () => (form.type === 'categoria' && !form.categoryId ? 'Selecione a categoria.' : ''),
      ],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      const created = await createInventory({
        ...form,
        expectedAssets: expectedForForm,
      });
      toast.success('Inventário físico iniciado!');
      setCreateOpen(false);
      await load();
      await openInventory(created);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleMarkItem = async (item, checkingStatus) => {
    setSavingItemId(item.id);
    try {
      const observations = obsDraft[item.id] ?? item.observations ?? '';
      await checkInventoryItem(item.id, { checkingStatus, observations });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, checkingStatus, observations, checkedAt: new Date() }
            : it
        )
      );
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSavingItemId(null);
    }
  };

  const summary = useMemo(() => {
    const total = items.length;
    let encontrado = 0;
    let nao_encontrado = 0;
    let divergencia = 0;
    let avaliacao = 0;
    let pendente = 0;
    items.forEach((it) => {
      if (it.checkingStatus === 'encontrado') encontrado += 1;
      else if (it.checkingStatus === 'nao_encontrado') nao_encontrado += 1;
      else if (it.checkingStatus === 'divergencia') divergencia += 1;
      else if (it.checkingStatus === 'avaliacao') avaliacao += 1;
      else pendente += 1;
    });
    const checked = total - pendente;
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
    return { total, encontrado, nao_encontrado, divergencia, avaliacao, pendente, pct };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = normalize(itemSearch);
    return items.filter((it) => {
      if (statusFilter && it.checkingStatus !== statusFilter) return false;
      if (!q) return true;
      const ast = assetMap[it.assetId];
      return normalize(ast?.name).includes(q) || normalize(ast?.code).includes(q);
    });
  }, [items, itemSearch, statusFilter, assetMap]);

  const handleFinalize = async () => {
    if (!activeInv) return;
    setFinalizing(true);
    try {
      await finalizeInventory(activeInv.id, summary);
      toast.success('Inventário físico finalizado!');
      setConfirmFinalize(false);
      setActiveInv((prev) => ({ ...prev, status: 'finalizado', endDate: new Date(), summary }));
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setFinalizing(false);
    }
  };

  const handleDeleteInv = async () => {
    if (!deletingInv) return;
    setDeleting(true);
    try {
      await deleteInventory(deletingInv.id, deletingInv.name);
      toast.success('Inventário removido.');
      setDeletingInv(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const scopeLabel = (inv) => {
    if (inv.type === 'escola') return 'Toda a escola';
    if (inv.type === 'setor') return `Setor: ${secMap[inv.sectorId]?.name || '—'}`;
    if (inv.type === 'sala') return `Sala: ${locMap[inv.locationId]?.name || '—'}`;
    if (inv.type === 'categoria') return `Categoria: ${catMap[inv.categoryId]?.name || '—'}`;
    return labelOf(INVENTORY_TYPES, inv.type);
  };

  if (loading) return <LoadingSpinner label="Carregando inventários físicos..." />;

  // ---------- Tela de Conferência do Inventário Selecionado ----------
  if (activeInv) {
    const isOpen = activeInv.status === 'em_andamento';
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setActiveInv(null)}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:text-primary-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar para lista de inventários
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">{activeInv.name}</h1>
              <Badge list={INVENTORY_STATUS} value={activeInv.status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {scopeLabel(activeInv)} • Início: {formatDateTime(activeInv.startDate)}
              {activeInv.endDate ? ` • Fim: ${formatDateTime(activeInv.endDate)}` : ''}
            </p>
          </div>

          {isAdmin && isOpen && (
            <button
              type="button"
              onClick={() => setConfirmFinalize(true)}
              className="btn btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" />
              Finalizar Inventário
            </button>
          )}
        </div>

        {/* Resumo */}
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">Progresso da conferência</span>
            <span className="font-bold text-primary-600">{summary.pct}% concluído</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-primary-600 transition-all"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ['Total esperado', summary.total, 'text-slate-900'],
              ['Encontrados', summary.encontrado, 'text-emerald-600'],
              ['Não encontrados', summary.nao_encontrado, 'text-red-600'],
              ['Com divergência', summary.divergencia, 'text-amber-600'],
              ['Avaliação', summary.avaliacao, 'text-purple-600'],
            ].map(([lbl, val, cls]) => (
              <div key={lbl} className="rounded-xl bg-slate-50 p-3 text-center">
                <p className="text-[11px] font-medium text-slate-500">{lbl}</p>
                <p className={`mt-1 text-xl font-bold ${cls}`}>{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Filtros dos itens */}
        <div className="card flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Buscar patrimônio por nome ou código..."
              className="input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input sm:w-56"
          >
            <option value="">Todos os status</option>
            {CHECK_STATUS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {loadingItems ? (
          <LoadingSpinner label="Carregando itens da conferência..." />
        ) : (
          <div className="space-y-3">
            {filteredItems.map((it) => {
              const ast = assetMap[it.assetId];
              const loc = ast?.locationId ? locMap[ast.locationId] : null;
              return (
                <div
                  key={it.id}
                  className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-navy-700">
                        {ast?.code || '—'}
                      </span>
                      <h3 className="font-bold text-slate-900">
                        {ast?.name || 'Patrimônio removido'}
                      </h3>
                      <Badge list={CHECK_STATUS} value={it.checkingStatus} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Localização esperada: {loc?.name || 'Sem localização'}
                      {it.checkedAt ? ` • Conferido em ${formatDateTime(it.checkedAt)}` : ''}
                    </p>
                  </div>

                  {isAdmin && isOpen ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={obsDraft[it.id] ?? ''}
                        onChange={(e) =>
                          setObsDraft((prev) => ({ ...prev, [it.id]: e.target.value }))
                        }
                        placeholder="Observação (opcional)"
                        className="input py-1.5 text-xs sm:w-52"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['encontrado', 'Encontrado', 'bg-emerald-600 text-white'],
                          ['nao_encontrado', 'Não encontrado', 'bg-red-600 text-white'],
                          ['divergencia', 'Divergência', 'bg-amber-500 text-white'],
                          ['avaliacao', 'Avaliar', 'bg-purple-600 text-white'],
                        ].map(([val, lbl, activeCls]) => {
                          const selected = it.checkingStatus === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              disabled={savingItemId === it.id}
                              onClick={() => handleMarkItem(it, val)}
                              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                                selected
                                  ? activeCls
                                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    it.observations && (
                      <p className="text-xs text-slate-500">Obs.: {it.observations}</p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}

        <ConfirmDialog
          open={confirmFinalize}
          onClose={() => setConfirmFinalize(false)}
          onConfirm={handleFinalize}
          loading={finalizing}
          variant="primary"
          title="Finalizar inventário físico"
          message={`Deseja finalizar este inventário? ${
            summary.pendente > 0
              ? `Ainda existem ${summary.pendente} item(ns) pendente(s). `
              : ''
          }Após finalizar, os registros ficarão bloqueados apenas para consulta histórica.`}
          confirmLabel="Finalizar agora"
        />
      </div>
    );
  }

  // ---------- Lista de Inventários ----------
  return (
    <div>
      <PageHeader
        title="Inventário Físico"
        subtitle="Realize conferências físicas periódicas dos bens por escola, setor, sala ou categoria."
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY);
                setErrors({});
                setCreateOpen(true);
              }}
              className="btn btn-primary"
            >
              <Plus className="h-4 w-4" />
              Iniciar Inventário
            </button>
          )
        }
      />

      {inventories.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhum inventário físico realizado"
          description="Inicie uma conferência para verificar se todos os bens estão nas salas esperadas e em boas condições."
          action={
            isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY);
                  setErrors({});
                  setCreateOpen(true);
                }}
                className="btn btn-primary"
              >
                <Plus className="h-4 w-4" />
                Iniciar primeiro inventário
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {inventories.map((inv) => (
            <div key={inv.id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">{inv.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{scopeLabel(inv)}</p>
                  </div>
                  <Badge list={INVENTORY_STATUS} value={inv.status} />
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p>
                    Responsável:{' '}
                    <strong className="text-slate-700">
                      {userMap[inv.responsibleUserId]?.name || 'Administrador'}
                    </strong>
                  </p>
                  <p>Início: {formatDateTime(inv.startDate)}</p>
                  {inv.endDate && <p>Conclusão: {formatDateTime(inv.endDate)}</p>}
                  {inv.summary && (
                    <p className="pt-1 font-medium text-slate-700">
                      Resultado: {inv.summary.encontrado}/{inv.summary.total} encontrados •{' '}
                      {inv.summary.nao_encontrado} não encontrados • {inv.summary.divergencia}{' '}
                      divergências
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openInventory(inv)}
                  className="btn btn-primary btn-sm"
                >
                  {inv.status === 'em_andamento' ? 'Continuar conferência' : 'Consultar resultado'}
                </button>
                {isAdmin && inv.status === 'em_andamento' && (
                  <button
                    type="button"
                    onClick={() => setDeletingInv(inv)}
                    className="icon-btn hover:bg-red-50 hover:text-red-600"
                    title="Cancelar e excluir inventário em andamento"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Iniciar Inventário */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Iniciar Inventário Físico"
        subtitle="Defina o escopo da conferência. Apenas bens ativos (não baixados) são incluídos."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="inv-form"
              disabled={creating || expectedForForm.length === 0}
              className="btn btn-primary"
            >
              {creating ? 'Gerando lista...' : `Iniciar (${expectedForForm.length} bens)`}
            </button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleCreate} className="space-y-4">
          <FormField label="Nome / Identificação do inventário" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Inventário Anual 2026 — Laboratórios"
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Escopo do inventário" required>
            <select
              value={form.type}
              onChange={(e) =>
                setForm({ ...form, type: e.target.value, sectorId: '', locationId: '', categoryId: '' })
              }
              className="input"
            >
              {INVENTORY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </FormField>

          {form.type === 'setor' && (
            <FormField label="Setor" required error={errors.sectorId}>
              <select
                value={form.sectorId}
                onChange={(e) => setForm({ ...form, sectorId: e.target.value })}
                className={`input ${errors.sectorId ? 'input-error' : ''}`}
              >
                <option value="">Selecione o setor...</option>
                {sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {form.type === 'sala' && (
            <FormField label="Sala" required error={errors.locationId}>
              <select
                value={form.locationId}
                onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                className={`input ${errors.locationId ? 'input-error' : ''}`}
              >
                <option value="">Selecione a sala...</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {form.type === 'categoria' && (
            <FormField label="Categoria" required error={errors.categoryId}>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className={`input ${errors.categoryId ? 'input-error' : ''}`}
              >
                <option value="">Selecione a categoria...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <div className="rounded-xl bg-primary-50 p-3 text-xs font-medium text-primary-700">
            Total de patrimônios ativos encontrados neste escopo:{' '}
            <strong>{expectedForForm.length}</strong>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingInv)}
        onClose={() => setDeletingInv(null)}
        onConfirm={handleDeleteInv}
        loading={deleting}
        title="Excluir inventário em andamento"
        message={`Deseja excluir o inventário "${deletingInv?.name}" e todas as marcações já feitas nele?`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
