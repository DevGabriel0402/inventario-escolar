/** Validações simples de formulários. Cada função retorna a mensagem de erro ou ''. */

export const required = (v, msg = 'Campo obrigatório.') =>
  v === null || v === undefined || String(v).trim() === '' ? msg : '';

export const maxLength = (v, max) =>
  v && String(v).length > max ? `Máximo de ${max} caracteres.` : '';

export const email = (v) =>
  v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim()) ? 'E-mail inválido.' : '';

export const validDate = (v) => (v === 'invalid' ? 'Data inválida (use DD/MM/AAAA).' : '');

export const notFuture = (v) => {
  if (!v || v === 'invalid') return '';
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return v > iso ? 'A data não pode estar no futuro.' : '';
};

export const nonNegative = (v) =>
  v !== null && v !== undefined && v !== '' && Number(v) < 0 ? 'O valor não pode ser negativo.' : '';

/** Executa um mapa { campo: [validadores] } e retorna { campo: erro }. */
export function runValidators(values, schema) {
  const errors = {};
  Object.entries(schema).forEach(([field, validators]) => {
    for (const fn of validators) {
      const msg = fn(values[field], values);
      if (msg) {
        errors[field] = msg;
        break;
      }
    }
  });
  return errors;
}
