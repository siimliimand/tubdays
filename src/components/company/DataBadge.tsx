import { formatDate, message } from "@/lib/directory/format";

export function DataBadge({ verified, lastCheckedAt }: { verified: boolean; lastCheckedAt?: string }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
      <span className="rounded-full border border-current px-2 py-0.5 font-medium">
        {message(verified ? "directory.badge.verified" : "directory.badge.public")}
      </span>
      {lastCheckedAt && <span>{message("directory.checked", { date: formatDate(lastCheckedAt) })}</span>}
    </p>
  );
}
