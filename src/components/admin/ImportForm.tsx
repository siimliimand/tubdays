"use client";

import { startTransition, useActionState, useState } from "react";
import type { ImportState } from "@/lib/admin/forms";
import { MAX_CSV_BYTES } from "@/lib/admin/upload";
import type { ImportReport } from "@/lib/db/import/run";
import { t } from "@/lib/i18n";
import { BUTTON, ROW, SUBHEADING, TABLE } from "./styles";

export function ImportForm({ action }: { action: (state: ImportState, form: FormData) => Promise<ImportState> }) {
  // The file stays here, so the import sends exactly what was previewed.
  const [file, setFile] = useState<File | null>(null);
  const [sent, setSent] = useState<File | null>(null);
  const [state, dispatch, pending] = useActionState(action, {});

  // Too big a request never reaches the server's own check, so say so here.
  const tooLarge = Boolean(file && file.size > MAX_CSV_BYTES);
  // A report belongs to the file it was made from.
  const { report, applied, error }: ImportState = !pending && sent === file ? state : {};

  function send(intent: "preview" | "apply") {
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    data.set("intent", intent);
    setSent(file);
    startTransition(() => dispatch(data));
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        <span>{t("admin.import.file")}</span>
        <input type="file" accept=".csv,text/csv" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </label>
      {(tooLarge || error) && (
        <p role="alert" className="text-sm text-red-600">
          {tooLarge ? t("admin.import.tooLarge") : error}
        </p>
      )}
      <button type="button" className={BUTTON} disabled={!file || tooLarge || pending} onClick={() => send("preview")}>
        {pending ? t("admin.import.working") : t("admin.import.preview")}
      </button>

      {report && (
        <>
          <Report report={report} applied={Boolean(applied)} />
          {!applied &&
            (report.statementCount ? (
              <button type="button" className={BUTTON} onClick={() => send("apply")}>
                {t("admin.import.apply")}
              </button>
            ) : (
              <p className="text-sm font-medium">{t("admin.import.noChanges")}</p>
            ))}
        </>
      )}
    </div>
  );
}

function Report({ report, applied }: { report: ImportReport; applied: boolean }) {
  const counts: [string, number][] = [
    [t("admin.import.rowsRead"), report.rowsRead],
    [t("admin.import.valid"), report.valid],
    [t("admin.import.invalid"), report.invalid],
    [t("admin.import.examples"), report.exampleRows],
    [t(applied ? "admin.import.created" : "admin.import.toCreate"), report.created.length],
    [t(applied ? "admin.import.updated" : "admin.import.toUpdate"), report.updated.length],
    [t("admin.import.unchanged"), report.unchanged.length],
  ];
  const row = t("admin.import.row");
  const name = t("admin.companies.name");

  return (
    <section className="flex flex-col gap-4" aria-live="polite">
      <h2 className={SUBHEADING}>{t(applied ? "admin.import.doneHeading" : "admin.import.previewHeading")}</h2>
      <dl className="grid max-w-xs grid-cols-[1fr_auto] gap-x-4 text-sm">
        {counts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Section
        title={t("admin.import.errors")}
        columns={[row, t("admin.import.column"), t("admin.import.message")]}
        rows={report.errors.map((e) => [e.row, e.column, e.message])}
      />
      <Section
        title={t(applied ? "admin.import.created" : "admin.import.toCreate")}
        columns={[row, "slug", name]}
        rows={report.created.map((c) => [c.row, c.slug, c.name])}
      />
      <Section
        title={t(applied ? "admin.import.updated" : "admin.import.toUpdate")}
        columns={[row, "slug", t("admin.import.column")]}
        rows={report.updated.map((u) => [u.row, u.slug, u.changes.join(", ")])}
      />
      <Section
        title={t("admin.import.skippedFields")}
        columns={[row, "slug", t("admin.import.column")]}
        rows={report.skippedFields.map((s) => [s.row, s.slug, s.field])}
      />
      <Section
        title={t("admin.import.removed")}
        columns={[row, "slug"]}
        rows={report.removed.map((r) => [r.row, r.slug])}
      />
    </section>
  );
}

function Section({ title, columns, rows }: { title: string; columns: string[]; rows: (string | number)[][] }) {
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <table className={TABLE}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className={ROW}>
              {cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
