type PhoneInputWithPrefixProps = {
  value: string;
  onChange: (value: string) => void;
  defaultCountryCode?: string;
  placeholder?: string;
  selectClassName?: string;
  inputClassName?: string;
  disabled?: boolean;
};

const PHONE_PREFIX_OPTIONS = [
  { code: '+60', label: '🇲🇾 +60' },
  { code: '+65', label: '🇸🇬 +65' },
];

const DEFAULT_PREFIX = '+60';

function resolveDefaultPrefix(defaultCountryCode?: string): string {
  const cc = (defaultCountryCode ?? '').trim().toUpperCase();
  if (cc === 'SG') return '+65';
  return DEFAULT_PREFIX;
}

function splitPhone(rawValue: string, fallbackPrefix: string): { prefix: string; number: string } {
  const value = rawValue.trim();
  if (!value) return { prefix: fallbackPrefix, number: '' };

  if (value.startsWith('+')) {
    const matched = PHONE_PREFIX_OPTIONS.find((opt) => value.startsWith(opt.code));
    if (matched) {
      let number = value.slice(matched.code.length).replace(/[^\d]/g, '');
      number = number.replace(/^0+/, '');
      return { prefix: matched.code, number };
    }
  }

  let number = value.replace(/[^\d]/g, '');
  number = number.replace(/^0+/, '');
  return {
    prefix: fallbackPrefix,
    number,
  };
}

function combinePhone(prefix: string, number: string): string {
  let local = number.replace(/[^\d]/g, '');
  // Auto massage: remove leading zero(s) for +60 and +65
  local = local.replace(/^0+/, '');
  return local ? `${prefix}${local}` : '';
}

export default function PhoneInputWithPrefix({
  value,
  onChange,
  defaultCountryCode,
  placeholder = '171234567',
  selectClassName = 'px-3 py-2 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] focus:outline-none font-semibold shrink-0 cursor-pointer',
  inputClassName = 'flex-1 px-3.5 py-2 text-sm border border-[var(--border-default)] rounded-xl bg-[var(--bg-surface)] text-[var(--text-1)] font-mono outline-none focus:border-[var(--brand-hex)] focus:ring-1 focus:ring-[var(--brand-hex)]',
  disabled = false,
}: PhoneInputWithPrefixProps) {
  const defaultPrefix = resolveDefaultPrefix(defaultCountryCode);
  const { prefix, number } = splitPhone(value, defaultPrefix);

  const handlePrefixChange = (newPrefix: string) => {
    onChange(combinePhone(newPrefix, number));
  };

  const handleNumberChange = (rawNumber: string) => {
    onChange(combinePhone(prefix, rawNumber));
  };

  return (
    <div className="flex items-center gap-2 w-full">
      <select
        value={prefix}
        onChange={(e) => handlePrefixChange(e.target.value)}
        disabled={disabled}
        className={selectClassName}
      >
        {PHONE_PREFIX_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>{opt.label}</option>
        ))}
      </select>
      <input
        type="tel"
        value={number}
        onChange={(e) => handleNumberChange(e.target.value)}
        disabled={disabled}
        inputMode="numeric"
        placeholder={placeholder}
        className={inputClassName}
      />
    </div>
  );
}