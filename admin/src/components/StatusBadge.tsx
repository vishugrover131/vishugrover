export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: "badge badge-neutral",
  success: "badge badge-success",
  warning: "badge badge-warning",
  danger: "badge badge-danger",
  info: "badge badge-info",
};

const VERIFICATION_TONE: Record<string, BadgeTone> = {
  unverified: "neutral",
  pending: "warning",
  verified: "success",
  rejected: "danger",
};

const REPORT_TONE: Record<string, BadgeTone> = {
  open: "warning",
  reviewed: "info",
  actioned: "success",
  dismissed: "neutral",
};

const REDEMPTION_TONE: Record<string, BadgeTone> = {
  locked: "neutral",
  unlocked: "info",
  used: "success",
  expired: "danger",
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function StatusBadge({ label, tone = "neutral" }: StatusBadgeProps) {
  return <span className={TONE_CLASS[tone]}>{label}</span>;
}

export function VerificationBadge({ status }: { status: string }) {
  return (
    <StatusBadge label={status} tone={VERIFICATION_TONE[status] ?? "neutral"} />
  );
}

export function ReportStatusBadge({ status }: { status: string }) {
  return <StatusBadge label={status} tone={REPORT_TONE[status] ?? "neutral"} />;
}

export function RedemptionStatusBadge({ status }: { status: string }) {
  return (
    <StatusBadge label={status} tone={REDEMPTION_TONE[status] ?? "neutral"} />
  );
}

export function SuspendedBadge({ suspended }: { suspended: boolean }) {
  return suspended ? (
    <StatusBadge label="suspended" tone="danger" />
  ) : (
    <StatusBadge label="active" tone="success" />
  );
}
