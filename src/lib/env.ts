import { env } from "cloudflare:workers";

/** Names of all bindings and vars declared in `wrangler.jsonc` (types come from `worker-configuration.d.ts`). */
export type BindingName = keyof Cloudflare.Env;

/** Thrown when a binding is requested but is not configured in the current environment. */
export class MissingBindingError extends Error {
  readonly binding: string;

  constructor(binding: string) {
    super(`Missing Cloudflare binding "${binding}". Check wrangler.jsonc for the current environment.`);
    this.name = "MissingBindingError";
    this.binding = binding;
  }
}

/**
 * Typed Cloudflare bindings (`DB`, `FILES`, `CACHE`, `EMAIL`, `ENVIRONMENT`, `EMAIL_FROM`, ...)
 * for the current request. Server code only: it reads `env` from `cloudflare:workers`,
 * which vinext supports in server components, route handlers and server actions.
 *
 * Properties are typed as present but can be `undefined` at runtime if the environment does
 * not configure them. Prefer {@link getBinding} when a binding is required.
 */
export function getEnv(): Cloudflare.Env {
  return env;
}

/**
 * Returns one binding, or throws {@link MissingBindingError} naming it when absent.
 *
 * @example
 * const db = getBinding("DB"); // D1Database
 */
export function getBinding<K extends BindingName>(name: K): NonNullable<Cloudflare.Env[K]> {
  const value = (getEnv() as Partial<Cloudflare.Env>)[name];
  if (value === undefined || value === null) throw new MissingBindingError(name);
  return value as NonNullable<Cloudflare.Env[K]>;
}
