import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Building2,
  DoorOpen,
  Edit2,
  Eye,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  createLocation,
  createSector,
  deleteLocation,
  deleteSector,
  listLocations,
  listSectors,
  updateLocation,
  updateSector,
} from '../../services/locationService.js';
import { listAssets } from '../../services/assetService.js';
import { ASSET_STATUS, CONSERVATION } from '../../utils/constants.js';
import { firebaseErrorMessage, normalize } from '../../utils/formatters.js';
import { maxLength, required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Badge from '../../components/common/Badge.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY_SECTOR = { name: '', responsible: '', description: '' };
const EMPTY_LOC = {
  name: '',
  code: '',
  sectorId: '',
  responsible: '',
  observations: '',
  active: true,
};

export default function LocationsPage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sectors, setSectors] = useState([]);
  const [locations, setLocations] = useState([]);
  const [assets, setAssets] = useState([]);

  const [selectedSectorId, setSelectedSectorId] = useState('all');
  const [search, setSearch] = useState('');

  // Modal Setor
  const [sectorModal, setSectorModal] = useState(false);
  const [editingSector, setEditingSector] = useState(null);
  const [sectorForm, setSectorForm] = useState(EMPTY_SECTOR);
  const [sectorErrors, setSectorErrors] = useState({});
  const [savingSector, setSavingSector] = useState(false);

  // Modal Sala
  const [locModal, setLocModal] = useState(false);
  const [editingLoc, setEditingLoc] = useState(null);
  const [locForm, setLocForm] = useState(EMPTY_LOC);
  const [locErrors, setLocErrors] = useState({});
  const [savingLoc, setSavingLoc] = useState(false);

  // Visualizar patrimônios da sala
  const [viewingRoom, setViewingRoom] = useState(null);

  // Confirmação de exclusão
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const [secs, locs, asts] = await Promise.all([
        listSectors(),
        listLocations(),
        listAssets(),
      ]);
      setSectors(secs);
      setLocations(locs);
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

  const sectorMap = useMemo(
    () => Object.fromEntries(sectors.map((s) => [s.id, s])),
    [sectors]
  );

  const assetsByLocation = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      if (!a.locationId) return;
      if (!map[a.locationId]) map[a.locationId] = [];
      map[a.locationId].push(a);
    });
    return map;
  }, [assets]);

  const roomsCountBySector = useMemo(() => {
    const map = {};
    locations.forEach((l) => {
      map[l.sectorId] = (map[l.sectorId] || 0) + 1;
    });
    return map;
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = normalize(search);
    return locations.filter((l) => {
      if (selectedSectorId !== 'all' && l.sectorId !== selectedSectorId) return false;
      if (!q) return true;
      const secName = sectorMap[l.sectorId]?.name || l.sector || '';
      return (
        normalize(l.name).includes(q) ||
        normalize(l.code).includes(q) ||
        normalize(l.responsible).includes(q) ||
        normalize(secName).includes(q)
      );
    });
  }, [locations, selectedSectorId, search, sectorMap]);

  // ---------- Handlers Setor ----------
  const openCreateSector = () => {
    setEditingSector(null);
    setSectorForm(EMPTY_SECTOR);
    setSectorErrors({});
    setSectorModal(true);
  };

  const openEditSector = (sec) => {
    setEditingSector(sec);
    setSectorForm({
      name: sec.name || '',
      responsible: sec.responsible || '',
      description: sec.description || '',
    });
    setSectorErrors({});
    setSectorModal(true);
  };

  const handleSaveSector = async (e) => {
    e.preventDefault();
    const errs = runValidators(sectorForm, {
      name: [(v) => required(v, 'Informe o nome do setor.'), (v) => maxLength(v, 100)],
      responsible: [(v) => maxLength(v, 150)],
      description: [(v) => maxLength(v, 500)],
    });
    setSectorErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingSector(true);
    try {
      if (editingSector) {
        await updateSector(editingSector.id, sectorForm);
        toast.success('Setor atualizado!');
      } else {
        await createSector(sectorForm);
        toast.success('Setor cadastrado!');
      }
      setSectorModal(false);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSavingSector(false);
    }
  };

  // ---------- Handlers Sala ----------
  const openCreateLoc = () => {
    if (sectors.length === 0) {
      toast.error('Cadastre pelo menos um setor antes de criar uma sala.');
      return;
    }
    setEditingLoc(null);
    setLocForm({
      ...EMPTY_LOC,
      sectorId: selectedSectorId !== 'all' ? selectedSectorId : sectors[0]?.id || '',
    });
    setLocErrors({});
    setLocModal(true);
  };

  const openEditLoc = (loc) => {
    setEditingLoc(loc);
    setLocForm({
      name: loc.name || '',
      code: loc.code || '',
      sectorId: loc.sectorId || '',
      responsible: loc.responsible || '',
      observations: loc.observations || '',
      active: loc.active !== false,
    });
    setLocErrors({});
    setLocModal(true);
  };

  const handleSaveLoc = async (e) => {
    e.preventDefault();
    const errs = runValidators(locForm, {
      name: [(v) => required(v, 'Informe o nome da sala.'), (v) => maxLength(v, 100)],
      sectorId: [(v) => required(v, 'Selecione o setor.')],
      code: [(v) => maxLength(v, 40)],
      responsible: [(v) => maxLength(v, 150)],
      observations: [(v) => maxLength(v, 1000)],
    });
    setLocErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingLoc(true);
    try {
      const sectorName = sectorMap[locForm.sectorId]?.name || '';
      const payload = { ...locForm, sector: sectorName };
      if (editingLoc) {
        await updateLocation(editingLoc.id, payload);
        toast.success('Sala atualizada!');
      } else {
        await createLocation(payload);
        toast.success('Sala cadastrada!');
      }
      setLocModal(false);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSavingLoc(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'sector') {
        await deleteSector(deleteTarget.item.id, deleteTarget.item.name);
        toast.success('Setor excluído.');
        if (selectedSectorId === deleteTarget.item.id) setSelectedSectorId('all');
      } else {
        await deleteLocation(deleteTarget.item.id, deleteTarget.item.name);
        toast.success('Sala excluída.');
      }
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando setores e salas..." />;

  const roomAssets = viewingRoom ? assetsByLocation[viewingRoom.id] || [] : [];

  return (
    <div>
      <PageHeader
        title="Setores e Salas"
        subtitle="Organize a estrutura física da escola e consulte os bens alocados em cada ambiente."
        actions={
          isAdmin && (
            <>
              <button type="button" onClick={openCreateSector} className="btn btn-secondary">
                <Building2 className="h-4 w-4" />
                Novo Setor
              </button>
              <button type="button" onClick={openCreateLoc} className="btn btn-primary">
                <Plus className="h-4 w-4" />
                Nova Sala
              </button>
            </>
          )
        }
      />

      {/* Lista de setores (filtro rápido) */}
      <div className="mb-6">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Setores ({sectors.length})
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedSectorId('all')}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              selectedSectorId === 'all'
                ? 'border-primary-600 bg-primary-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Todos os setores ({locations.length} salas)
          </button>

          {sectors.map((sec) => {
            const active = selectedSectorId === sec.id;
            return (
              <div
                key={sec.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-primary-600 bg-primary-50 text-primary-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedSectorId(sec.id)}
                  className="flex items-center gap-1.5 pr-1"
                >
                  <span>{sec.name}</span>
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                    {roomsCountBySector[sec.id] || 0}
                  </span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditSector(sec)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                      title="Editar setor"
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'sector', item: sec })}
                      className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-600"
                      title="Excluir setor"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Busca de salas */}
      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar sala, código ou responsável..."
            className="input pl-10"
          />
        </div>
      </div>

      {/* Grid de salas */}
      {filteredLocations.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="Nenhuma sala encontrada"
          description={
            sectors.length === 0
              ? 'Comece criando um setor (ex.: Administrativo, Ensino Médio, Laboratórios) e depois cadastre as salas.'
              : 'Cadastre salas para alocar os patrimônios da escola.'
          }
          action={
            isAdmin && (
              <button
                type="button"
                onClick={sectors.length === 0 ? openCreateSector : openCreateLoc}
                className="btn btn-primary"
              >
                <Plus className="h-4 w-4" />
                {sectors.length === 0 ? 'Criar primeiro setor' : 'Criar primeira sala'}
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLocations.map((loc) => {
            const count = (assetsByLocation[loc.id] || []).length;
            const secName = sectorMap[loc.sectorId]?.name || loc.sector || '—';
            return (
              <div
                key={loc.id}
                className="card flex flex-col justify-between p-5 transition hover:border-primary-200"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                        <DoorOpen className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-slate-900">{loc.name}</h3>
                        <p className="text-xs text-slate-500">
                          {secName}
                          {loc.code ? ` • Cód. ${loc.code}` : ''}
                        </p>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditLoc(loc)}
                          className="icon-btn"
                          title="Editar sala"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'location', item: loc })}
                          className="icon-btn hover:bg-red-50 hover:text-red-600"
                          title="Excluir sala"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-slate-500">
                    <p>
                      Responsável:{' '}
                      <strong className="text-slate-700">{loc.responsible || 'Não definido'}</strong>
                    </p>
                    {loc.observations && (
                      <p className="line-clamp-2 text-slate-400">{loc.observations}</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Package className="h-4 w-4 text-primary-600" />
                    {count} {count === 1 ? 'patrimônio' : 'patrimônios'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewingRoom(loc)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver bens
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Setor */}
      <Modal
        open={sectorModal}
        onClose={() => setSectorModal(false)}
        title={editingSector ? 'Editar Setor' : 'Novo Setor'}
        footer={
          <>
            <button type="button" onClick={() => setSectorModal(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="sector-form"
              disabled={savingSector}
              className="btn btn-primary"
            >
              {savingSector ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="sector-form" onSubmit={handleSaveSector} className="space-y-4">
          <FormField label="Nome do setor" required error={sectorErrors.name}>
            <input
              type="text"
              value={sectorForm.name}
              onChange={(e) => setSectorForm({ ...sectorForm, name: e.target.value })}
              placeholder="Ex.: Administrativo, Laboratórios, Biblioteca"
              className={`input ${sectorErrors.name ? 'input-error' : ''}`}
            />
          </FormField>
          <FormField label="Responsável pelo setor" error={sectorErrors.responsible}>
            <input
              type="text"
              value={sectorForm.responsible}
              onChange={(e) => setSectorForm({ ...sectorForm, responsible: e.target.value })}
              placeholder="Nome do responsável"
              className="input"
            />
          </FormField>
          <FormField label="Descrição" error={sectorErrors.description}>
            <textarea
              rows={3}
              value={sectorForm.description}
              onChange={(e) => setSectorForm({ ...sectorForm, description: e.target.value })}
              className="input"
            />
          </FormField>
        </form>
      </Modal>

      {/* Modal Sala */}
      <Modal
        open={locModal}
        onClose={() => setLocModal(false)}
        title={editingLoc ? 'Editar Sala' : 'Nova Sala'}
        footer={
          <>
            <button type="button" onClick={() => setLocModal(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="loc-form"
              disabled={savingLoc}
              className="btn btn-primary"
            >
              {savingLoc ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="loc-form" onSubmit={handleSaveLoc} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Nome da sala" required error={locErrors.name}>
              <input
                type="text"
                value={locForm.name}
                onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
                placeholder="Ex.: Sala 101, Lab. Informática"
                className={`input ${locErrors.name ? 'input-error' : ''}`}
              />
            </FormField>
            <FormField label="Código / Identificação" error={locErrors.code}>
              <input
                type="text"
                value={locForm.code}
                onChange={(e) => setLocForm({ ...locForm, code: e.target.value })}
                placeholder="Ex.: SL-101"
                className="input"
              />
            </FormField>
          </div>

          <FormField label="Setor" required error={locErrors.sectorId}>
            <select
              value={locForm.sectorId}
              onChange={(e) => setLocForm({ ...locForm, sectorId: e.target.value })}
              className={`input ${locErrors.sectorId ? 'input-error' : ''}`}
            >
              <option value="">Selecione um setor</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Responsável pela sala" error={locErrors.responsible}>
            <input
              type="text"
              value={locForm.responsible}
              onChange={(e) => setLocForm({ ...locForm, responsible: e.target.value })}
              placeholder="Nome do responsável"
              className="input"
            />
          </FormField>

          <FormField label="Observações" error={locErrors.observations}>
            <textarea
              rows={3}
              value={locForm.observations}
              onChange={(e) => setLocForm({ ...locForm, observations: e.target.value })}
              className="input"
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={locForm.active}
              onChange={(e) => setLocForm({ ...locForm, active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm font-medium text-slate-700">Sala ativa</span>
          </label>
        </form>
      </Modal>

      {/* Modal Patrimônios da Sala */}
      <Modal
        open={Boolean(viewingRoom)}
        onClose={() => setViewingRoom(null)}
        title={viewingRoom ? `Patrimônios — ${viewingRoom.name}` : ''}
        subtitle={
          viewingRoom
            ? `Setor: ${sectorMap[viewingRoom.sectorId]?.name || viewingRoom.sector || '—'} • ${roomAssets.length} item(ns)`
            : ''
        }
        size="lg"
      >
        {roomAssets.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Nenhum patrimônio alocado nesta sala.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="table-th">Código</th>
                  <th className="table-th">Nome</th>
                  <th className="table-th">Conservação</th>
                  <th className="table-th">Situação</th>
                  <th className="table-th">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roomAssets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="table-td font-mono text-xs font-semibold">{a.code}</td>
                    <td className="table-td font-medium text-slate-900">{a.name}</td>
                    <td className="table-td">
                      <Badge list={CONSERVATION} value={a.conservationStatus} />
                    </td>
                    <td className="table-td">
                      <Badge list={ASSET_STATUS} value={a.status} />
                    </td>
                    <td className="table-td text-xs text-slate-600">{a.responsible || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={deleteTarget?.kind === 'sector' ? 'Excluir setor' : 'Excluir sala'}
        message={
          deleteTarget?.kind === 'sector'
            ? `Deseja excluir o setor "${deleteTarget?.item?.name}"? Setores com salas vinculadas não podem ser excluídos.`
            : `Deseja excluir a sala "${deleteTarget?.item?.name}"? Salas com patrimônios vinculados não podem ser excluídas.`
        }
        confirmLabel="Excluir"
      />
    </div>
  );
}
