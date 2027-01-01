import { Illustration } from "@/components/illustration/Illustration";
import { message } from "@/lib/directory/format";
import { drawingFor } from "@/lib/directory/illustration";
import type { DirectoryCompany } from "@/lib/directory/types";

/** The company's first photo, or the drawing of what it rents. Every company without a photo is treated alike. */
export function CompanyPicture({ company, className }: { company: DirectoryCompany; className: string }) {
  if (!company.photo) {
    return (
      <span className={`flex items-center justify-center rounded-lg bg-tint p-1.5 ${className}`}>
        <Illustration drawing={drawingFor(company.products)} className="max-h-full w-full" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- resized on upload
    <img
      src={company.photo}
      alt={message("photo.alt.card", { name: company.name })}
      loading="lazy"
      className={`rounded-lg object-cover ${className}`}
    />
  );
}
