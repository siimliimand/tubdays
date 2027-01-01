/** A page of running text: the ranking explanation, terms and privacy. */
import { t } from "@/lib/i18n";

interface Props {
  title: string;
  draft?: boolean;
  /** Above the heading, e.g. breadcrumbs. */
  above?: React.ReactNode;
  children: React.ReactNode;
}

export function TextPage({ title, draft, above, children }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-8 leading-7 [&_a]:underline [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc">
      {above}
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {draft && (
        <p role="note" className="rounded-lg border border-warn bg-warn-tint p-3 text-sm">
          {t("directory.draft")}
        </p>
      )}
      {children}
    </main>
  );
}
