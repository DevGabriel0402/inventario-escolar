import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Edit2, History, KeyRound, Plus, Shield, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  createManagedUser,
  listUsers,
  resetUserPassword,
  updateManagedUser,
} from '../../services/authService.js';
import { listAuditLogs } from '../../services/auditService.js';
import { ROLES } from '../../utils/constants.js';
import { firebaseErrorMessage, formatDateTime } from '../../utils/formatters.js';
import { email as emailVal, maxLength, required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY_CREATE = { name: '', email: '', password: '', role: 'consulta' };

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'consulta', active: true });

  const load = async () => {
    try {
      const [usrs, audit] = await Promise.all([
        listUsers(),
        listAuditLogs(60).catch(() => []),
      ]);
      setUsers(usrs);
      setLogs(audit);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const userNameMap = Object.fromEntries(users.map((u) => [u.id, u.name]));

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = runValidators(createForm, {
      name: [(v) => required(v, 'Informe o nome.'), (v) => maxLength(v, 120)],
      email: [(v) => required(v, 'Informe o e-mail.'), emailVal],
      password: [
        (v) => required(v, 'Defina uma senha inicial.'),
        (v) => (v && v.length < 6 ? 'A senha deve ter no mínimo 6 caracteres.' : ''),
      ],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await createManagedUser(createForm);
      toast.success('Usuário cadastrado com sucesso!');
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (u) => {
    setEditing(u);
    setEditForm({
      name: u.name || '',
      role: u.role || 'consulta',
      active: u.active !== false,
    });
    setErrors({});
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    const errs = runValidators(editForm, {
      name: [(v) => required(v, 'Informe o nome.'), (v) => maxLength(v, 120)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await updateManagedUser(editing.id, editForm);
      toast.success('Usuário atualizado!');
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPass = async (email) => {
    try {
      await resetUserPassword(email);
      toast.success(`Link de redefinição enviado para ${email}.`);
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Carregando usuários..." />;

  return (
    <div>
      <PageHeader
        title="Usuários e Auditoria"
        subtitle="Gerencie os acessos da escola (Administrador e Consulta) e acompanhe o registro de operações."
        actions={
          <button
            type="button"
            onClick={() => {
              setCreateForm(EMPTY_CREATE);
              setErrors({});
              setCreateOpen(true);
            }}
            className="btn btn-primary"
          >
            <Plus className="h-4 w-4" />
            Novo Usuário
          </button>
        }
      />

      {/* Abas */}
      <div className="mb-5 flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'users'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="h-4 w-4" />
          Usuários ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'audit'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <History className="h-4 w-4" />
          Auditoria ({logs.length})
        </button>
      </div>

      {tab === 'users' ? (
        users.length === 0 ? (
          <EmptyState icon={Users} title="Nenhum usuário cadastrado" />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="table-th">Nome</th>
                    <th className="table-th">E-mail</th>
                    <th className="table-th">Perfil</th>
                    <th className="table-th">Status</th>
                    <th className="table-th">Criado em</th>
                    <th className="table-th text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser?.uid;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="table-td font-semibold text-slate-900">
                          {u.name}{' '}
                          {isSelf && (
                            <span className="ml-1 rounded bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold text-primary-700">
                              Você
                            </span>
                          )}
                        </td>
                        <td className="table-td text-xs text-slate-600">{u.email}</td>
                        <td className="table-td">
                          <span
                            className={`badge ${
                              u.role === 'admin'
                                ? 'bg-navy-100 text-navy-800'
                                : 'bg-sky-100 text-sky-700'
                            }`}
                          >
                            <Shield className="h-3 w-3" />
                            {ROLES[u.role] || u.role}
                          </span>
                        </td>
                        <td className="table-td">
                          <span
                            className={`badge ${
                              u.active !== false
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {u.active !== false ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="table-td whitespace-nowrap text-xs text-slate-400">
                          {formatDateTime(u.createdAt)}
                        </td>
                        <td className="table-td text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleResetPass(u.email)}
                              className="icon-btn"
                              title="Enviar link de redefinição de senha"
                            >
                              <KeyRound className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="icon-btn"
                              title="Editar usuário"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="card overflow-hidden">
          {logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Nenhuma operação registrada ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 bg-slate-50/80">
                  <tr>
                    <th className="table-th">Data / Hora</th>
                    <th className="table-th">Usuário</th>
                    <th className="table-th">Ação</th>
                    <th className="table-th">Módulo</th>
                    <th className="table-th">Descrição</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="table-td whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(l.timestamp)}
                      </td>
                      <td className="table-td text-xs font-semibold text-slate-800">
                        {userNameMap[l.userId] || l.userId}
                      </td>
                      <td className="table-td">
                        <span className="badge bg-slate-100 text-slate-700">{l.action}</span>
                      </td>
                      <td className="table-td text-xs text-slate-500">{l.entity}</td>
                      <td className="table-td text-xs text-slate-700">{l.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Criar Usuário */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Cadastrar Novo Usuário"
        subtitle="Apenas administradores podem criar contas. O usuário poderá alterar a senha depois."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="user-create-form"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Cadastrando...' : 'Criar usuário'}
            </button>
          </>
        }
      >
        <form id="user-create-form" onSubmit={handleCreate} className="space-y-4">
          <FormField label="Nome completo" required error={errors.name}>
            <input
              type="text"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="Ex.: Maria Oliveira"
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="E-mail institucional" required error={errors.email}>
            <input
              type="email"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              placeholder="maria@escola.edu.br"
              className={`input ${errors.email ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField
            label="Senha inicial"
            required
            error={errors.password}
            hint="Mínimo de 6 caracteres. A senha é armazenada de forma segura apenas no Firebase Auth."
          >
            <input
              type="password"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="••••••••"
              className={`input ${errors.password ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Nível de acesso" required>
            <select
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
              className="input"
            >
              <option value="consulta">Consulta (somente visualização e relatórios)</option>
              <option value="admin">Administrador (acesso completo)</option>
            </select>
          </FormField>
        </form>
      </Modal>

      {/* Modal Editar Usuário */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Editar Usuário"
        subtitle={editing?.email}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className="btn btn-secondary">
              Cancelar
            </button>
            <button
              type="submit"
              form="user-edit-form"
              disabled={saving}
              className="btn btn-primary"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <form id="user-edit-form" onSubmit={handleUpdate} className="space-y-4">
          <FormField label="Nome completo" required error={errors.name}>
            <input
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField
            label="Nível de acesso"
            hint={
              editing?.id === currentUser?.uid
                ? 'Você não pode rebaixar seu próprio perfil de administrador.'
                : ''
            }
          >
            <select
              value={editForm.role}
              disabled={editing?.id === currentUser?.uid}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              className="input"
            >
              <option value="consulta">Consulta</option>
              <option value="admin">Administrador</option>
            </select>
          </FormField>

          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={editForm.active}
              disabled={editing?.id === currentUser?.uid}
              onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm font-medium text-slate-700">Usuário ativo no sistema</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
