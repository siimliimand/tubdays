"use server";

import { headers } from "next/headers";
import { submitInquiry } from "./submit";
import type { InquiryState } from "./types";

/** Public: anyone can POST to it, so every check is in `submitInquiry`. */
export async function sendInquiry(_state: InquiryState, form: FormData): Promise<InquiryState> {
  return submitInquiry(form, (await headers()).get("cf-connecting-ip"));
}
