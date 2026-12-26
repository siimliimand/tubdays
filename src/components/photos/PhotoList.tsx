/* eslint-disable @next/next/no-img-element -- resized on upload */
import { AdminForm } from "@/components/admin/form";
import { BUTTON, HINT } from "@/components/admin/styles";
import type { FormState } from "@/lib/admin/forms";
import { message } from "@/lib/directory/format";
import { photoUrl } from "@/lib/photos/files";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** A company's photos with their controls. Without `move` (admin), they can only be deleted. */
export function PhotoList({
  ids,
  hidden,
  move,
  remove,
}: {
  ids: string[];
  /** Fields that say whose photos these are. */
  hidden: React.ReactNode;
  move?: Action;
  remove: Action;
}) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {ids.map((id, index) => (
        <li key={id} className="flex flex-col gap-2">
          <img
            src={photoUrl(id, "card")}
            alt={message("photo.number", { number: index + 1 })}
            className="aspect-[4/3] w-full rounded object-cover"
          />
          {move && index === 0 && <p className={HINT}>{message("photo.first")}</p>}
          {move && ids.length > 1 && (
            <AdminForm
              action={move}
              buttons={
                <div className="flex flex-wrap gap-2">
                  {index > 0 && (
                    <button type="submit" name="step" value="-1" className={BUTTON}>
                      {message("photo.earlier")}
                    </button>
                  )}
                  {index < ids.length - 1 && (
                    <button type="submit" name="step" value="1" className={BUTTON}>
                      {message("photo.later")}
                    </button>
                  )}
                </div>
              }
            >
              {hidden}
              <input type="hidden" name="photo" value={id} />
            </AdminForm>
          )}
          <details>
            <summary className="cursor-pointer py-1 text-sm underline">{message("photo.delete")}</summary>
            <AdminForm
              action={remove}
              buttons={
                <button type="submit" className={BUTTON}>
                  {message("photo.delete.confirm")}
                </button>
              }
            >
              {hidden}
              <input type="hidden" name="photo" value={id} />
            </AdminForm>
          </details>
        </li>
      ))}
    </ul>
  );
}
