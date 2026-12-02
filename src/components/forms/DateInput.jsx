import { useEffect, useState } from 'react';

/**
 * Input de data no padrão brasileiro (DD/MM/AAAA) com máscara automática.
 * Recebe e emite string ISO "AAAA-MM-DD", "" (vazio) ou "invalid".
 */
function isoToBr(iso) {
  if (!iso || iso === 'invalid') return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function brToIso(br) {
  const digits = br.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length < 8) return 'invalid';
  const d = Number(digits.slice(0, 2));
  const m = Number(digits.slice(2, 4));
  const y = Number(digits.slice(4, 8));
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d || y < 1900 || y > 2100) {
    return 'invalid';
  }
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function DateInput({ value, onChange, className = '', ...props }) {
  const [text, setText] = useState(() => isoToBr(value));

  useEffect(() => {
    if (value !== 'invalid') {
      const formatted = isoToBr(value);
      setText((prev) => (brToIso(prev) === (value || '') ? prev : formatted));
    }
  }, [value]);

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    let masked = digits;
    if (digits.length > 4) masked = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) masked = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    setText(masked);
    onChange?.(brToIso(masked));
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={10}
      placeholder="DD/MM/AAAA"
      value={text}
      onChange={handleChange}
      className={`input ${className}`}
      {...props}
    />
  );
}
