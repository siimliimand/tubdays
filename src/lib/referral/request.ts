/** `from` in the JSON body the portal's own components send. A body, so that it isn't part of any URL. */
export async function readFrom(request: Request): Promise<unknown> {
  const body = (await request.json().catch(() => null)) as { from?: unknown } | null;
  return body?.from;
}
