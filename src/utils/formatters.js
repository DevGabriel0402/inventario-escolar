/** Formatação no padrão brasileiro (R$ e DD/MM/AAAA). */

const currencyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numberFmt = new Intl.NumberFormat('pt-BR');

export function formatCurrency(value) {
  const n = Number(value);
  return currencyFmt.format(Number.isFinite(n) ? n : 0);
}

export function formatNumber(value) {
  return numberFmt.format(Number(value) || 0);
}

/** Converte Timestamp do Firestore, Date ou string ISO em Date (ou null). */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value === 'string') {
    // "AAAA-MM-DD" é tratado como data local (evita deslocamento de fuso horário)
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
  return null;
}

const pad = (n) => String(n).padStart(2, '0');

export function formatDate(value) {
  const d = toDate(value);
  if (!d) return '—';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return '—';
  return `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Date -> "AAAA-MM-DD" (local). */
export function toISODate(d) {
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function formatLongDate(d = new Date()) {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

/** Normaliza texto para buscas (sem acentos, minúsculo). */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Chave usada para garantir unicidade do código patrimonial. */
export function codeToKey(code) {
  return normalize(code).toUpperCase().replace(/[^A-Z0-9._-]+/g, '-').replace(/^[.]+$/, '-');
}

export function monthKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(key) {
  const [y, m] = key.split('-');
  const names = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${names[Number(m) - 1]}/${y.slice(2)}`;
}

/** Lista de chaves AAAA-MM dos últimos N meses (inclui o atual). */
export function lastMonths(n) {
  const now = new Date();
  const keys = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    keys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  }
  return keys;
}

export function firebaseErrorMessage(error) {
  const code = error?.code || '';
  const map = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/user-disabled': 'Este usuário foi desativado.',
    'auth/user-not-found': 'Usuário não encontrado.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
    'auth/email-already-in-use': 'Já existe uma conta com este e-mail.',
    'auth/weak-password': 'A senha deve ter pelo menos 6 caracteres.',
    'auth/network-request-failed': 'Falha de conexão. Verifique sua internet.',
    'permission-denied': 'Você não tem permissão para realizar esta operação.',
    'unavailable': 'Serviço indisponível no momento. Verifique sua conexão.',
    'resource-exhausted': 'Limite gratuito de uso do Firebase atingido. Tente novamente mais tarde.',
    'failed-precondition': 'Operação não permitida no estado atual (pode ser necessário criar um índice no Firestore).',
  };
  return map[code] || error?.message || 'Ocorreu um erro inesperado.';
}
