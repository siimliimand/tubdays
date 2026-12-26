/* eslint-disable @next/next/no-img-element -- resized on upload */
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { photoUrl } from "@/lib/photos/files";

/** The first photo large and the rest as thumbnails, each opening the full one. Nothing without photos. */
export function PhotoGrid({ name, ids }: { name: string; ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <section aria-labelledby="photos" className="flex flex-col gap-2">
      <h2 id="photos" className="sr-only">
        {message("photo.gallery.heading")}
      </h2>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {ids.map((id, index) => (
          <li key={id} className={index === 0 ? "col-span-full" : undefined}>
            <a href={photoUrl(id, "page")}>
              <img
                src={photoUrl(id, index === 0 ? "page" : "card")}
                alt={message("photo.alt", { name, number: index + 1 })}
                loading={index === 0 ? undefined : "lazy"}
                className="aspect-[4/3] w-full rounded object-cover"
              />
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500">
        {message("photo.gallery.report")}{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
          {CONTACT_EMAIL}
        </a>
      </p>
    </section>
  );
}
