/** The order of the list on /juhend. */
import type { Guide } from "@/lib/content/guides";
import { jaanipaev } from "./tynn-jaanipaevaks";
import { summerCottage } from "./tynni-rent-suvilasse";
import { heating } from "./kuidas-tynni-kytta";
import { capacity } from "./mitu-inimest-mahub-tynni";

export const GUIDES: readonly Guide[] = [jaanipaev, summerCottage, heating, capacity];
