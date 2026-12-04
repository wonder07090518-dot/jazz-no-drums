import { bassPattern } from "./patterns.js";
export function samba(bars, style = "samba", swing = 0.67, seed = 1) {
  return bassPattern(bars, "samba", seed);
}
export default samba;
