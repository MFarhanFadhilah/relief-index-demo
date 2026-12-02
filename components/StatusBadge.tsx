import { STATUS_LABELS, type ActiveStatus } from "@/lib/types";

const STYLES: Record<ActiveStatus, string> = {
  not_confirmed: "border-amber-line bg-amber-panel text-amber-ink",
  confirmed_active: "border-teal/30 bg-teal-soft text-teal-dark",
  closed: "border-line bg-page text-muted",
};

export default function StatusBadge({ status }: { status: ActiveStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {STATUS_LABELS[status]}
    </span>
  );
}
