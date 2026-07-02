export function maskPhone(phone: string | null): string {
  if (!phone) return "-";
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 4) return "*".repeat(digits.length);
  const lastFour = digits.slice(-4);
  return `${"*".repeat(digits.length - 4)}${lastFour}`;
}

export function maskEmail(email: string | null): string {
  if (!email) return "-";
  const [local, domain] = email.split("@");
  if (!domain) return "*".repeat(email.length);
  const visible = local.slice(-2);
  const maskedLocal = `${"*".repeat(Math.max(local.length - 2, 1))}${visible}`;
  return `${maskedLocal}@${domain}`;
}

export function formatDate(value: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
