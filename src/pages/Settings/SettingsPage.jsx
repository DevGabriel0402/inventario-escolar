import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building, Info, Save } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { getSchoolSettings, saveSchoolSettings } from '../../services/schoolService.js';
import { firebaseErrorMessage } from '../../utils/formatters.js';
import { email as emailVal, maxLength, required, runValidators } from '../../utils/validators.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import FormField from '../../components/forms/FormField.jsx';

const EMPTY = {
  name: '',
  responsible: '',
  address: '',
  phone: '',
  email: '',
};

export default function SettingsPage() {
  const { isAdmin } = useAuth();
  const outlet = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSchoolSettings()
      .then((s) => {
        if (s) {
          setForm({
            name: s.name || '',
            responsible: s.responsible || '',
            address: s.address || '',
            phone: s.phone || '',
            email: s.email || '',
          });
        }
      })
      .catch((err) => toast.error(firebaseErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    const errs = runValidators(form, {
      name: [(v) => required(v, 'Informe o nome da instituição.'), (v) => maxLength(v, 200)],
      responsible: [(v) => maxLength(v, 150)],
      address: [(v) => maxLength(v, 300)],
      phone: [(v) => maxLength(v, 40)],
      email: [emailVal, (v) => maxLength(v, 200)],
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await saveSchoolSettings(form);
      outlet?.refreshSchoolName?.(form.name);
      toast.success('Configurações salvas com sucesso!');
    } catch (err) {
      toast.error(firebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Carregando configurações..." />;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Configurações"
        subtitle="Informações institucionais da escola utilizadas no cabeçalho e nos relatórios exportados."
      />

      <div className="card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Building className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Dados da Instituição</h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Mantenha os dados atualizados para emissão correta dos relatórios.'
                : 'Visualização somente leitura (perfil Consulta).'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Nome da instituição" required error={errors.name}>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Escola Estadual Professor João Silva"
              className={`input ${errors.name ? 'input-error' : ''}`}
            />
          </FormField>

          <FormField label="Nome do responsável pelo patrimônio" error={errors.responsible}>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.responsible}
              onChange={(e) => setForm({ ...form, responsible: e.target.value })}
              placeholder="Nome completo do responsável"
              className="input"
            />
          </FormField>

          <FormField label="Endereço" error={errors.address}>
            <input
              type="text"
              disabled={!isAdmin}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Rua, número, bairro, cidade - UF"
              className="input"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Telefone" error={errors.phone}>
              <input
                type="text"
                disabled={!isAdmin}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(00) 0000-0000"
                className="input"
              />
            </FormField>

            <FormField label="E-mail institucional" error={errors.email}>
              <input
                type="email"
                disabled={!isAdmin}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contato@escola.edu.br"
                className={`input ${errors.email ? 'input-error' : ''}`}
              />
            </FormField>
          </div>

          {isAdmin && (
            <div className="pt-2">
              <button type="submit" disabled={saving} className="btn btn-primary">
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar configurações'}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Transparência sobre plano gratuito */}
      <div className="card border-blue-100 bg-blue-50/50 p-5">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
          <div className="space-y-1.5 text-xs leading-relaxed text-slate-600">
            <p className="font-bold text-slate-800">
              Plano Gratuito (Firebase Spark) — Cotas e Boas Práticas
            </p>
            <p>
              Este sistema utiliza exclusivamente recursos gratuitos do Firebase (Authentication,
              Cloud Firestore e Hosting), sem Firebase Storage, sem APIs pagas e sem faturamento
              habilitado.
            </p>
            <p>
              O plano Spark possui limites diários e mensais gratuitos (por exemplo, até 50 mil
              leituras/dia, 20 mil escritas/dia e 1 GiB de armazenamento no Firestore, além de 10 GB
              de armazenamento e 360 MB/dia de transferência no Hosting). A gratuidade não é
              ilimitada: caso a escola ultrapasse essas cotas no futuro, será necessário reduzir o
              volume de consultas ou migrar para outra infraestrutura gratuita.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
