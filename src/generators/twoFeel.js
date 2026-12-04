import { bassPattern } from "./patterns.js";
export function twoFeel(bars, style = "twoFeel", swing = 0.67, seed = 1) {
  return bassPattern(bars, style === "samba" ? "samba" : "twoFeel", seed);
}
export default twoFeel;
