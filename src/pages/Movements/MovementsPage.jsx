import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeftRight, ArrowRight, Plus, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { listAssets } from '../../services/assetService.js';
import { listLocations, listSectors } from '../../services/locationService.js';
import { listMovements, transferAsset } from '../../services/movementService.js';
import { listUsers } from '../../services/authService.js';
import { firebaseErrorMessage, formatDateTime, normalize } from '../../utils/formatters.js';
import { maxLength, required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY = {
  assetId: '',
  destinationLocationId: '',
  reason: '',
  observations: '',
};

export default function MovementsPage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [movements, setMovements] = useState([]);
  const [assets, setAssets] = useState([]);
  const [locations, setLocations] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [users, setUsers] = useState([]);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [movs, asts, locs, secs, usrs] = await Promise.all([
        listMovements(),
        listAssets(),
        listLocations(),
        listSectors(),
        listUsers().catch(() => []),
      ]);
      setMovements(movs);
      setAssets(asts);
      setLocations(locs);
      setSectors(secs);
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
  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l])), [locations]);
  const secMap = useMemo(() => Object.fromEntries(sectors.map((s) => [s.id, s])), [sectors]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const transferableAssets = useMemo(
    () => assets.filter((a) => a.status !== 'baixado'),
    [assets]
  );

  const selectedAsset = assetMap[form.assetId];

  const locationLabel = (locId) => {
    if (!locId) return 'Sem localização';
    const l = locMap[locId];
    if (!l) return 'Sala removida';
    const sec = secMap[l.sectorId]?.name || l.sector;
    return sec ? `${l.name} (${sec})` : l.name;
  };

  const filtered = useMemo(() => {
    const q = normalize(search);
    if (!q) return movements;
    return movements.filter((m) => {
      const ast = assetMap[m.assetId];
      const orig = locationLabel(m.originLocationId);
      const dest = locationLabel(m.destinationLocationId);
      const resp = userMap[m.responsibleUserId]?.name || '';
      return (
        normalize(ast?.name).includes(q) ||
        normalize(ast?.code).includes(q) ||
        normalize(orig).includes(q) ||
        normalize(dest).includes(q) ||
        normalize(m.reason).includes(q) ||
        normalize(resp).includes(q)
      );
    });
  }, [movements, search, assetMap, locMap, secMap, userMap]);

  useEffect(() => {
    setPage(1);
  }, [search, pageSize]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const openModal = () => {
    setForm(EMPTY);
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = runValidators(form, {
      assetId: [(v) => required(v, 'Selecione o patrimônio.')],
      destinationLocationId: [
        (v) => required(v, 'Selecione a localização de destino.'),
        (v) =>
          selectedAsset && (selectedAsset.locationId || null) === v
            ? 'Escolha uma sala diferente da localização atual.'
            : '',
      ],
      reason: [(v) => required(v, 'Informe o motivo da movimentação.'), (v) => maxLength(v, 500)],
      observations: [(v) => maxLength(v, 1000)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await transferAsset(form);
      toast.success('Movimentação registrada e localização atualizada!');
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando movimentações..." />;

  return (
    <div>
      <PageHeader
        title="Movimentações"
        subtitle="Histórico permanente de transferências de patrimônios entre salas e setores."
        actions={
          isAdmin && (
            <button type="button" onClick={openModal} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Nova Movimentação
            </button>
          )
        }
      />

      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por patrimônio, código, sala, motivo ou responsável..."
            className="input pl-10"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="Nenhuma movimentação registrada"
          description="Toda transferência entre salas gera um registro permanente e atualiza a localização do bem automaticamente."
          action={
            isAdmin && (
              <button type="button" onClick={openModal} className="btn btn-primary">
                <Plus className="h-4 w-4" />
                Registrar movimentação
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
                  <th className="table-th">Data</th>
                  <th className="table-th">Patrimônio</th>
                  <th className="table-th">Origem → Destino</th>
                  <th className="table-th">Motivo</th>
                  <th className="table-th">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((m) => {
                  const ast = assetMap[m.assetId];
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="table-td whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(m.date)}
                      </td>
                      <td className="table-td">
                        <p className="font-semibold text-slate-900">
                          {ast?.name || 'Patrimônio removido'}
                        </p>
                        {ast?.code && (
                          <p className="font-mono text-xs text-slate-400">{ast.code}</p>
                        )}
                      </td>
                      <td className="table-td">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-600">
                            {locationLabel(m.originLocationId)}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-primary-600" />
                          <span className="rounded-lg bg-primary-50 px-2 py-1 font-semibold text-primary-700">
                            {locationLabel(m.destinationLocationId)}
                          </span>
                        </div>
                      </td>
                      <td className="table-td max-w-xs">
                        <p className="text-xs font-medium text-slate-800">{m.reason}</p>
                        {m.observations && (
                          <p className="mt-0.5 text-[11px] text-slate-400">{m.observations}</p>
                        )}
                      </td>
                      <td className="table-td text-xs font-medium text-slate-700">
                        {userMap[m.responsibleUserId]?.name || 'Administrador'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 md:hidden">
            {paginated.map((m) => {
              const ast = assetMap[m.assetId];
              return (
                <div key={m.id} className="space-y-2 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {ast?.name || 'Patrimônio removido'}
                      </p>
                      {ast?.code && <p className="font-mono text-slate-400">{ast.code}</p>}
                    </div>
                    <span className="text-[11px] text-slate-400">{formatDateTime(m.date)}</span>
                  </div>
                  <p className="text-slate-600">
                    {locationLabel(m.originLocationId)} →{' '}
                    <strong className="text-primary-700">
                      {locationLabel(m.destinationLocationId)}
                    </strong>
                  </p>
                  <p className="text-slate-600">Motivo: {m.reason}</p>
                  <p className="text-slate-400">
                    Por: {userMap[m.responsibleUserId]?.name || 'Administrador'}
                  </p>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Movimentação"
        subtitle="Transfira um bem para outra sala. Patrimônios baixados não podem ser transferidos."
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="movement-form"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Transferindo...' : 'Confirmar transferência'}
            </button>
          </>
        }
      >
        <form id="movement-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Patrimônio" required error={errors.assetId}>
            <select
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className={`input ${errors.assetId ? 'input-error' : ''}`}
            >
              <option value="">Selecione um patrimônio ativo...</option>
              {transferableAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.code}] {a.name}
                </option>
              ))}
            </select>
          </FormField>

          {selectedAsset && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              Localização atual:{' '}
              <strong className="text-slate-900">
                {locationLabel(selectedAsset.locationId)}
              </strong>
            </div>
          )}

          <FormField label="Nova localização (destino)" required error={errors.destinationLocationId}>
            <select
              value={form.destinationLocationId}
              onChange={(e) => setForm({ ...form, destinationLocationId: e.target.value })}
              className={`input ${errors.destinationLocationId ? 'input-error' : ''}`}
            >
              <option value="">Selecione a sala de destino...</option>
              {locations
                .filter((l) => l.active !== false)
                .map((l) => (
                  <option
                    key={l.id}
                    value={l.id}
                    disabled={selectedAsset?.locationId === l.id}
                  >
                    {locationLabel(l.id)}
                  </option>
                ))}
            </select>
          </FormField>

          <FormField label="Motivo da movimentação" required error={errors.reason}>
            <input
              type="text"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Ex.: Remanejamento de sala, empréstimo para laboratório..."
              className={`input ${errors.reason ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Observações" error={errors.observations}>
            <textarea
              rows={3}
              value={form.observations}
              onChange={(e) => setForm({ ...form, observations: e.target.value })}
              placeholder="Detalhes adicionais sobre a transferência..."
              className="input"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
