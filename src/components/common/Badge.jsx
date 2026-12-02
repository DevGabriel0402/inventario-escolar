import { optionOf } from '../../utils/constants.js';

export default function Badge({ list, value, className = '', children }) {
  if (list) {
    const opt = optionOf(list, value);
    return (
      <span className={`badge ${opt?.badge || 'bg-slate-100 text-slate-600'} ${className}`}>
        {opt?.label || value || '—'}
      </span>
    );
  }
  return <span className={`badge ${className}`}>{children}</span>;
}
