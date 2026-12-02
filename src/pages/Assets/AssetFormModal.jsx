import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { createAsset, updateAsset } from '../../services/assetService.js';
import { ASSET_STATUS, CONSERVATION } from '../../utils/constants.js';
import { firebaseErrorMessage } from '../../utils/formatters.js';
import { maxLength, required, runValidators } from '../../utils/validators.js';
import Modal from '../../components/common/Modal.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY = {
  code: '',
  name: '',
  description: '',
  categoryId: '',
  conservationStatus: 'bom',
  status: 'em_uso',
  sectorFilter: '',
  locationId: '',
  responsible: '',
};

export default function AssetFormModal({
  open,
  onClose,
  asset,
  categories,
  sectors,
  locations,
  onSaved,
}) {
  const isEdit = Boolean(asset);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const locMap = useMemo(
    () => Object.fromEntries(locations.map((l) => [l.id, l])),
    [locations]
  );

  useEffect(() => {
    if (!open) return;
    if (asset) {
      const loc = locMap[asset.locationId];
      setForm({
        code: asset.code || '',
        name: asset.name || '',
        description: asset.description || '',
        categoryId: asset.categoryId || '',
        conservationStatus: asset.conservationStatus || 'bom',
        status: asset.status || 'em_uso',
        sectorFilter: loc?.sectorId || '',
        locationId: asset.locationId || '',
        responsible: asset.responsible || '',
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [open, asset, locMap]);

  const filteredLocations = useMemo(() => {
    const activeLocs = locations.filter((l) => l.active !== false || l.id === form.locationId);
    if (!form.sectorFilter) return activeLocs;
    return activeLocs.filter((l) => l.sectorId === form.sectorFilter);
  }, [locations, form.sectorFilter, form.locationId]);

  const set = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = runValidators(form, {
      code: [(v) => required(v, 'Informe o código patrimonial.'), (v) => maxLength(v, 60)],
      name: [(v) => required(v, 'Informe o nome do patrimônio.'), (v) => maxLength(v, 150)],
      categoryId: [(v) => required(v, 'Selecione uma categoria.')],
      conservationStatus: [(v) => required(v, 'Selecione o estado de conservação.')],
      description: [(v) => maxLength(v, 2000)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateAsset(asset.id, form, asset);
        toast.success('Patrimônio atualizado com sucesso!');
      } else {
        await createAsset(form);
        toast.success('Patrimônio cadastrado com sucesso!');
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Editar Patrimônio — ${asset.code}` : 'Cadastrar Patrimônio'}
      subtitle="Preencha os dados do bem patrimonial. Campos marcados com * são obrigatórios."
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancelar
          </button>
          <button type="submit" form="asset-form" disabled={saving} className="btn btn-primary">
            {saving ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Cadastrar patrimônio'}
          </button>
        </>
      }
    >
      <form id="asset-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Código Patrimonial" required error={errors.code}>
            <input
              type="text"
              value={form.code}
              onChange={(e) => set('code', e.target.value)}
              placeholder="Ex.: PAT-0001"
              className={`input font-mono ${errors.code ? 'input-error' : ''}`}
            />
          </FormField>
          <FormField
            label="Nome do Patrimônio"
            required
            error={errors.name}
            className="sm:col-span-2"
          >
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Ex.: Notebook Dell Inspiron 15"
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>
        </div>

        <FormField label="Descrição" error={errors.description}>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Especificações ou características do bem..."
            className="input"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Categoria" required error={errors.categoryId}>
            <select
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className={`input ${errors.categoryId ? 'input-error' : ''}`}
            >
              <option value="">Selecione...</option>
              {categories
                .filter((c) => c.active !== false || c.id === form.categoryId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </FormField>

          <FormField label="Estado de Conservação" required error={errors.conservationStatus}>
            <select
              value={form.conservationStatus}
              onChange={(e) => set('conservationStatus', e.target.value)}
              className={`input ${errors.conservationStatus ? 'input-error' : ''}`}
            >
              {CONSERVATION.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Situação">
            <select
              value={form.status}
              onChange={(e) => set('status', e.target.value)}
              className="input"
            >
              {ASSET_STATUS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
            Localização e Responsabilidade
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Setor">
              <select
                value={form.sectorFilter}
                disabled={isEdit}
                onChange={(e) => {
                  set('sectorFilter', e.target.value);
                  set('locationId', '');
                }}
                className="input"
              >
                <option value="">Todos os setores</option>
                {sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Localização atual"
              hint={isEdit ? 'Para mudar de sala, use o módulo Movimentações.' : ''}
            >
              <select
                value={form.locationId}
                disabled={isEdit}
                onChange={(e) => set('locationId', e.target.value)}
                className="input"
              >
                <option value="">Sem localização definida</option>
                {filteredLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                    {l.code ? ` (${l.code})` : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Responsável">
              <input
                type="text"
                value={form.responsible}
                onChange={(e) => set('responsible', e.target.value)}
                placeholder="Nome do responsável"
                className="input"
              />
            </FormField>
          </div>
        </div>
      </form>
    </Modal>
  );
}
