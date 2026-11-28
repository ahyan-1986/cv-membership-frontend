import { Check, X } from 'lucide-react';

interface Rule {
  label: string;
  ok: boolean;
}

interface Props {
  password: string;
}

export function PasswordStrengthHint({ password }: Props) {
  if (!password) return null;

  const rules: Rule[] = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(password) },
    { label: 'One number', ok: /[0-9]/.test(password) },
    { label: 'One letter', ok: /[a-zA-Z]/.test(password) },
  ];

  const allOk = rules.every((r) => r.ok);
  if (allOk) return null;

  return (
    <ul className="mt-1.5 space-y-1">
      {rules.map((r) => (
        <li key={r.label} className={`flex items-center gap-1.5 text-xs ${r.ok ? 'text-green-600' : 'text-gray-400'}`}>
          {r.ok ? <Check size={11} className="shrink-0" /> : <X size={11} className="shrink-0" />}
          {r.label}
        </li>
      ))}
    </ul>
  );
}
