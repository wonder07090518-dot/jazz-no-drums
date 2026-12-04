import { bassPattern } from "./patterns.js";
export function latin(bars, style = "latin", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "latin", seed);
}
export default latin;
