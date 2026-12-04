import { bassPattern } from "./patterns.js";
export function ballad(bars, style = "ballad", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "ballad", seed);
}
export default ballad;
