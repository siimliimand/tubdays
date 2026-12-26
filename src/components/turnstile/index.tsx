/**
 * The robot check of a public form. Put it inside the `<form>`: it submits the token as
 * `cf-turnstile-response`, which the action checks with `verifyTurnstile`.
 *
 * A server component, so a client form receives it as a child or prop. A token works only once:
 * give the wrapping element a new `key` after each submission to get a fresh one.
 */
import { getEnv } from "@/lib/env";
import { TurnstileWidget } from "./TurnstileWidget";

export function Turnstile() {
  return <TurnstileWidget siteKey={getEnv().TURNSTILE_SITE_KEY} />;
}
