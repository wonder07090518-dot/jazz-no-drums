import { bassPattern } from "./patterns.js";
export function bossa(bars, style = "bossa", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "bossa", seed);
}
export default bossa;
