import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Edit2, Plus, Search, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { listAssets } from '../../services/assetService.js';
import {
  createMaintenance,
  deleteMaintenance,
  listMaintenances,
  updateMaintenance,
} from '../../services/maintenanceService.js';
import {
  ACTIVE_MAINTENANCE,
  MAINTENANCE_STATUS,
  MAINTENANCE_TYPES,
  labelOf,
} from '../../utils/constants.js';
import {
  firebaseErrorMessage,
  formatCurrency,
  formatDate,
  normalize,
  todayISO,
} from '../../utils/formatters.js';
import {
  maxLength,
  nonNegative,
  required,
  runValidators,
  validDate,
} from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Badge from '../../components/common/Badge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import FormField from '../../components/forms/FormField.jsx';
import CurrencyInput from '../../components/forms/CurrencyInput.jsx';
import DateInput from '../../components/forms/DateInput.jsx';

const EMPTY = {
  assetId: '',
  problem: '',
  type: 'corretiva',
  status: 'aberta',
  openingDate: todayISO(),
  completionDate: '',
  cost: null,
  responsible: '',
  serviceDescription: '',
  restoreAssetStatus: 'em_uso',
};

export default function MaintenancePage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [maintenances, setMaintenances] = useState([]);
  const [assets, setAssets] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    try {
      const [maints, asts] = await Promise.all([listMaintenances(), listAssets()]);
      setMaintenances(maints);
      setAssets(asts);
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

  const filtered = useMemo(() => {
    const q = normalize(search);
    return maintenances.filter((m) => {
      if (statusFilter && m.status !== statusFilter) return false;
      if (!q) return true;
      const ast = assetMap[m.assetId];
      return (
        normalize(ast?.name).includes(q) ||
        normalize(ast?.code).includes(q) ||
        normalize(m.problem).includes(q) ||
        normalize(m.responsible).includes(q)
      );
    });
  }, [maintenances, search, statusFilter, assetMap]);

  const totals = useMemo(() => {
    let abertas = 0;
    let concluidas = 0;
    let custoTotal = 0;
    maintenances.forEach((m) => {
      if (ACTIVE_MAINTENANCE.includes(m.status)) abertas += 1;
      if (m.status === 'concluida') concluidas += 1;
      custoTotal += Number(m.cost) || 0;
    });
    return { abertas, concluidas, custoTotal };
  }, [maintenances]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, openingDate: todayISO() });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({
      assetId: m.assetId || '',
      problem: m.problem || '',
      type: m.type || 'corretiva',
      status: m.status || 'aberta',
      openingDate: m.openingDate || '',
      completionDate: m.completionDate || '',
      cost: m.cost ?? null,
      responsible: m.responsible || '',
      serviceDescription: m.serviceDescription || '',
      restoreAssetStatus: 'em_uso',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = runValidators(form, {
      assetId: [(v) => required(v, 'Selecione o patrimônio.')],
      problem: [(v) => required(v, 'Descreva o problema.'), (v) => maxLength(v, 2000)],
      openingDate: [(v) => required(v, 'Informe a data de abertura.'), validDate],
      completionDate: [validDate],
      cost: [nonNegative],
      serviceDescription: [(v) => maxLength(v, 2000)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const asset = assetMap[form.assetId];
      if (editing) {
        const restore = !ACTIVE_MAINTENANCE.includes(form.status)
          ? form.restoreAssetStatus
          : null;
        await updateMaintenance(editing.id, form, asset, restore);
        toast.success('Manutenção atualizada!');
      } else {
        await createMaintenance(form, asset);
        toast.success('Solicitação de manutenção registrada!');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await deleteMaintenance(deleting.id);
      toast.success('Registro de manutenção excluído.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando manutenções..." />;

  const isClosing = editing && !ACTIVE_MAINTENANCE.includes(form.status);

  return (
    <div>
      <PageHeader
        title="Manutenções"
        subtitle="Gerencie solicitações de reparo, manutenções preventivas e custos por patrimônio."
        actions={
          isAdmin && (
            <button type="button" onClick={openCreate} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Nova Manutenção
            </button>
          )
        }
      />

      {/* Resumo rápido */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Em aberto / andamento</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{totals.abertas}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Concluídas</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{totals.concluidas}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Custo total acumulado</p>
          <p className="mt-1 text-2xl font-bold text-navy-800">
            {formatCurrency(totals.custoTotal)}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por patrimônio, problema ou responsável..."
            className="input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input sm:w-56"
        >
          <option value="">Todas as situações</option>
          {MAINTENANCE_STATUS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="Nenhuma manutenção encontrada"
          description="Abra uma solicitação de manutenção para acompanhar reparos e manter o histórico técnico de cada equipamento."
          action={
            isAdmin && (
              <button type="button" onClick={openCreate} className="btn btn-primary">
                <Plus className="h-4 w-4" />
                Abrir manutenção
              </button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th className="table-th">Patrimônio</th>
                  <th className="table-th">Tipo / Problema</th>
                  <th className="table-th">Abertura</th>
                  <th className="table-th">Responsável</th>
                  <th className="table-th">Situação</th>
                  <th className="table-th text-right">Custo</th>
                  {isAdmin && <th className="table-th text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => {
                  const ast = assetMap[m.assetId];
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="table-td">
                        <p className="font-semibold text-slate-900">
                          {ast?.name || 'Patrimônio removido'}
                        </p>
                        {ast?.code && (
                          <p className="font-mono text-xs text-slate-400">{ast.code}</p>
                        )}
                      </td>
                      <td className="table-td max-w-xs">
                        <p className="text-xs font-semibold text-slate-700">
                          {labelOf(MAINTENANCE_TYPES, m.type)}
                        </p>
                        <p className="line-clamp-2 text-xs text-slate-500">{m.problem}</p>
                      </td>
                      <td className="table-td whitespace-nowrap text-xs">
                        <p>{formatDate(m.openingDate)}</p>
                        {m.completionDate && (
                          <p className="text-[11px] text-emerald-600">
                            Fim: {formatDate(m.completionDate)}
                          </p>
                        )}
                      </td>
                      <td className="table-td text-xs">{m.responsible || '—'}</td>
                      <td className="table-td">
                        <Badge list={MAINTENANCE_STATUS} value={m.status} />
                      </td>
                      <td className="table-td whitespace-nowrap text-right font-medium">
                        {formatCurrency(m.cost)}
                      </td>
                      {isAdmin && (
                        <td className="table-td text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              className="icon-btn"
                              title="Editar"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(m)}
                              className="icon-btn hover:bg-red-50 hover:text-red-600"
                              title="Excluir"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 md:hidden">
            {filtered.map((m) => {
              const ast = assetMap[m.assetId];
              return (
                <div key={m.id} className="space-y-2 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {ast?.name || 'Patrimônio removido'}
                      </p>
                      <p className="text-slate-500">
                        {labelOf(MAINTENANCE_TYPES, m.type)} • {formatDate(m.openingDate)}
                      </p>
                    </div>
                    <Badge list={MAINTENANCE_STATUS} value={m.status} />
                  </div>
                  <p className="text-slate-600">{m.problem}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-semibold text-slate-800">{formatCurrency(m.cost)}</span>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="btn btn-secondary btn-sm"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(m)}
                          className="icon-btn hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Cadastro / Edição */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Manutenção' : 'Nova Solicitação de Manutenção'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="maint-form"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="maint-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Patrimônio" required error={errors.assetId}>
              <select
                value={form.assetId}
                disabled={Boolean(editing)}
                onChange={(e) => setForm({ ...form, assetId: e.target.value })}
                className={`input ${errors.assetId ? 'input-error' : ''}`}
              >
                <option value="">Selecione o patrimônio...</option>
                {assets
                  .filter((a) => a.status !== 'baixado' || a.id === form.assetId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.code}] {a.name}
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label="Tipo de manutenção" required>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="input"
              >
                {MAINTENANCE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Descrição do problema" required error={errors.problem}>
            <textarea
              rows={3}
              value={form.problem}
              onChange={(e) => setForm({ ...form, problem: e.target.value })}
              placeholder="Descreva o defeito apresentado ou o serviço necessário..."
              className={`input ${errors.problem ? 'input-error' : ''}`}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Situação" required>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input"
              >
                {MAINTENANCE_STATUS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Data de abertura" required error={errors.openingDate}>
              <DateInput
                value={form.openingDate}
                onChange={(v) => setForm({ ...form, openingDate: v })}
                className={errors.openingDate ? 'input-error' : ''}
              />
            </FormField>

            <FormField label="Data de conclusão" error={errors.completionDate}>
              <DateInput
                value={form.completionDate}
                onChange={(v) => setForm({ ...form, completionDate: v })}
                className={errors.completionDate ? 'input-error' : ''}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Responsável / Técnico">
              <input
                type="text"
                value={form.responsible}
                onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                placeholder="Nome do técnico ou empresa"
                className="input"
              />
            </FormField>

            <FormField label="Custo da manutenção" error={errors.cost}>
              <CurrencyInput
                value={form.cost}
                onChange={(v) => setForm({ ...form, cost: v })}
                className={errors.cost ? 'input-error' : ''}
              />
            </FormField>
          </div>

          <FormField label="Descrição do serviço realizado" error={errors.serviceDescription}>
            <textarea
              rows={3}
              value={form.serviceDescription}
              onChange={(e) => setForm({ ...form, serviceDescription: e.target.value })}
              placeholder="Peças trocadas, reparos executados, recomendações..."
              className="input"
            />
          </FormField>

          {isClosing && (
            <FormField
              label="Situação do patrimônio após encerrar a manutenção"
              hint="Se o patrimônio estava 'Em manutenção', ele será atualizado automaticamente."
            >
              <select
                value={form.restoreAssetStatus}
                onChange={(e) => setForm({ ...form, restoreAssetStatus: e.target.value })}
                className="input"
              >
                <option value="em_uso">Retornar para "Em uso"</option>
                <option value="disponivel">Retornar para "Disponível"</option>
                <option value="">Manter situação atual</option>
              </select>
            </FormField>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Excluir manutenção"
        message="Deseja excluir este registro de manutenção?"
        confirmLabel="Excluir"
      />
    </div>
  );
}
