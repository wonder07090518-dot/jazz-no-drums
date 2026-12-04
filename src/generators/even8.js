import { bassPattern } from "./patterns.js";
export function even8(bars, style = "even8", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "even8", seed);
}
export default even8;
