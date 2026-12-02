import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Edit2, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../../services/categoryService.js';
import { listAssets } from '../../services/assetService.js';
import { firebaseErrorMessage, normalize } from '../../utils/formatters.js';
import { maxLength, required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY = { name: '', description: '', active: true };

export default function CategoriesPage() {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    try {
      const [cats, asts] = await Promise.all([listCategories(), listAssets()]);
      setCategories(cats);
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

  const countsByCategory = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      if (a.categoryId) map[a.categoryId] = (map[a.categoryId] || 0) + 1;
    });
    return map;
  }, [assets]);

  const filtered = useMemo(() => {
    const q = normalize(search);
    if (!q) return categories;
    return categories.filter(
      (c) => normalize(c.name).includes(q) || normalize(c.description).includes(q)
    );
  }, [categories, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || '',
      description: cat.description || '',
      active: cat.active !== false,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = runValidators(form, {
      name: [(v) => required(v, 'Informe o nome da categoria.'), (v) => maxLength(v, 100)],
      description: [(v) => maxLength(v, 500)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, form);
        toast.success('Categoria atualizada com sucesso!');
      } else {
        await createCategory(form);
        toast.success('Categoria cadastrada com sucesso!');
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
      await deleteCategory(deleting.id, deleting.name);
      toast.success('Categoria excluída.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando categorias..." />;

  return (
    <div>
      <PageHeader
        title="Categorias"
        subtitle="Classifique os bens patrimoniais da escola por tipo de equipamento ou material."
        actions={
          isAdmin && (
            <button type="button" onClick={openCreate} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Nova Categoria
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
            placeholder="Pesquisar categoria..."
            className="input pl-10"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Nenhuma categoria encontrada"
          description={
            categories.length === 0
              ? 'Cadastre categorias como Mobiliário, Informática, Eletrônicos, Laboratório, Cozinha, etc.'
              : 'Nenhuma categoria corresponde à sua pesquisa.'
          }
          action={
            isAdmin && categories.length === 0 && (
              <button type="button" onClick={openCreate} className="btn btn-primary">
                <Plus className="h-4 w-4" />
                Cadastrar primeira categoria
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cat) => {
            const count = countsByCategory[cat.id] || 0;
            return (
              <div key={cat.id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                        <Tags className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{cat.name}</h3>
                        <span
                          className={`badge mt-0.5 ${
                            cat.active !== false
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {cat.active !== false ? 'Ativa' : 'Inativa'}
                        </span>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="icon-btn"
                          title="Editar"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(cat)}
                          className="icon-btn hover:bg-red-50 hover:text-red-600"
                          title={
                            count > 0
                              ? 'Possui patrimônios vinculados'
                              : 'Excluir categoria'
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {cat.description && (
                    <p className="mt-3 text-sm text-slate-500">{cat.description}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500">Patrimônios vinculados</span>
                  <span className="rounded-full bg-navy-50 px-2.5 py-0.5 font-bold text-navy-800">
                    {count}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Cadastro / Edição */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Categoria' : 'Nova Categoria'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="category-form"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-4">
          <FormField label="Nome da categoria" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Informática, Mobiliário, Laboratório"
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Descrição" error={errors.description}>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Descreva os tipos de itens pertencentes a esta categoria..."
              className="input"
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm font-medium text-slate-700">Categoria ativa</span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Excluir categoria"
        message={`Deseja realmente excluir a categoria "${deleting?.name}"? Categorias com patrimônios vinculados não podem ser excluídas.`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
