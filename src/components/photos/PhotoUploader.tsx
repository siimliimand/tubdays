"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BUTTON, HINT } from "@/components/admin/styles";
import { message } from "@/lib/directory/format";
import { MAX_BYTES, MAX_PHOTOS, ACCEPTED_TYPES } from "@/lib/photos/files";
import type { UploadError } from "@/lib/photos/upload";

type Failure = UploadError | "choose" | "failed";

const explain = (failure: Failure) => message(`photo.error.${failure}`, { max: MAX_PHOTOS });

/** One file per request, with its progress: `fetch` can't report how much has been sent. */
function send(url: string, file: File, onProgress: (percent: number) => void): Promise<Failure | null> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status === 201) return resolve(null);
      try {
        resolve((JSON.parse(request.responseText) as { error: UploadError }).error);
      } catch {
        resolve("failed");
      }
    };
    request.onerror = () => resolve("failed");
    const data = new FormData();
    data.set("rights", "on");
    data.set("file", file);
    request.send(data);
  });
}

export function PhotoUploader({ url, free }: { url: string; free: number }) {
  const router = useRouter();
  const [progress, setProgress] = useState<{ current: number; total: number; percent: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const files = [...(form.elements.namedItem("file") as HTMLInputElement).files!];
    const rights = (form.elements.namedItem("rights") as HTMLInputElement).checked;
    setDone(false);
    // The server checks all of this again; here it saves a slow upload on a phone.
    const refused: Failure | null = !files.length
      ? "choose"
      : !rights
        ? "rights"
        : files.length > free
          ? "count"
          : null;
    if (refused) return setError(explain(refused));
    setError(null);

    let sent = 0;
    for (const file of files) {
      const current = sent + 1;
      setProgress({ current, total: files.length, percent: 0 });
      const failure =
        file.size > MAX_BYTES
          ? "size"
          : await send(url, file, (percent) => setProgress({ current, total: files.length, percent }));
      if (failure) {
        setError(`${file.name}: ${explain(failure)}`);
        break;
      }
      sent++;
    }
    setProgress(null);
    if (sent === files.length) {
      setDone(true);
      form.reset();
    }
    if (sent) router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {free > 0 ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            {message("photo.upload.files")}
            <input type="file" name="file" multiple accept={ACCEPTED_TYPES.join()} className="py-2" />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="rights" className="mt-1" />
            {message("photo.upload.rights")}
          </label>
          <button type="submit" disabled={progress !== null} className={BUTTON}>
            {message("photo.upload.send")}
          </button>
        </>
      ) : (
        <p className={HINT}>{message("photo.upload.full", { max: MAX_PHOTOS })}</p>
      )}
      {progress && (
        <div role="status" className="flex flex-col gap-1 text-sm">
          {message("photo.upload.progress", progress)}
          <progress max={100} value={progress.percent} className="w-full" />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm text-green-600">
          {message("photo.upload.done")}
        </p>
      )}
    </form>
  );
}
