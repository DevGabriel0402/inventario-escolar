/** Input monetário em Real (R$) com máscara automática. Armazena número ou null. */
export default function CurrencyInput({ value, onChange, className = '', ...props }) {
  const display =
    value === null || value === undefined || value === ''
      ? ''
      : Number(value).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (!digits) {
      onChange?.(null);
      return;
    }
    const cents = Number(digits) / 100;
    onChange?.(cents);
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-slate-400">
        R$
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={display}
        onChange={handleChange}
        placeholder="0,00"
        className={`input pl-10 ${className}`}
        {...props}
      />
    </div>
  );
}
