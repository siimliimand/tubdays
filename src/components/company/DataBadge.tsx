import { formatDate, message } from "@/lib/directory/format";

export function DataBadge({ verified, lastCheckedAt }: { verified: boolean; lastCheckedAt?: string }) {
  return (
    <p className="text-sm text-muted">
      <span className={verified ? "font-semibold text-free-ink" : undefined}>
        {message(verified ? "directory.badge.verified" : "directory.badge.public")}
      </span>
      {lastCheckedAt && ` · ${message("directory.checked", { date: formatDate(lastCheckedAt) })}`}
    </p>
  );
}
