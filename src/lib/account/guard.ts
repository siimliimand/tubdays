/** The checks of the public claim and login forms. */
import { headers } from "next/headers";
import { getBinding } from "@/lib/env";
import { verifyTurnstile } from "@/lib/turnstile";

/** `null` when the submission may go on. */
export async function refuseRobots(form: FormData, action: "login" | "claim"): Promise<"rate" | "robot" | null> {
  const ip = (await headers()).get("cf-connecting-ip");
  const { success } = await getBinding("AUTH_RATE_LIMIT").limit({ key: `${action}:${ip ?? "unknown"}` });
  if (!success) return "rate";
  const token = form.get("cf-turnstile-response");
  return (await verifyTurnstile(typeof token === "string" ? token : null, ip)) ? null : "robot";
}
