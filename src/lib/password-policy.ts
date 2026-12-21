export interface PasswordRuleResult {
  id: "length" | "upper" | "lower" | "special";
  label: string;
  met: boolean;
}

export function evaluatePasswordRules(password: string): {
  rules: PasswordRuleResult[];
  allMet: boolean;
  error: string | null;
} {
  const rules: PasswordRuleResult[] = [
    { id: "length", label: "8+ characters", met: password.length >= 8 },
    { id: "upper", label: "Uppercase (A-Z)", met: /[A-Z]/.test(password) },
    { id: "lower", label: "Lowercase (a-z)", met: /[a-z]/.test(password) },
    { id: "special", label: "Special character", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const allMet = rules.every((r) => r.met);
  let error: string | null = null;
  if (!allMet) {
    if (password.length < 8) error = "Password must be at least 8 characters long.";
    else if (!/[A-Z]/.test(password)) error = "Password must include at least one uppercase letter.";
    else if (!/[a-z]/.test(password)) error = "Password must include at least one lowercase letter.";
    else if (!/[^A-Za-z0-9]/.test(password))
      error = "Password must include at least one special character.";
  }

  return { rules, allMet, error };
}

export function normalizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 80).toUpperCase();
}
