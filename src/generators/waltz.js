import { bassPattern } from "./patterns.js";
export function waltz(bars, style = "waltz", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "waltz", seed);
}
export default waltz;
