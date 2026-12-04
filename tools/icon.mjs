import { PNG } from "pngjs";
import { writeFileSync, mkdirSync } from "node:fs";
const size = 512,
  png = new PNG({ width: size, height: size });
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const inside = x > 34 && x < 478 && y > 34 && y < 478;
    let c = inside ? [30, 32, 37] : [0, 0, 0];
    if (inside && y > 160 && y < 350 && x > 85 && x < 427) {
      c = [235, 229, 214];
      if ((x - 85) % 49 < 3) c = [40, 40, 42];
      if (
        y < 275 &&
        [1, 2, 4, 5, 6].includes(Math.floor((x - 85) / 49)) &&
        (x - 85) % 49 < 25
      )
        c = [35, 35, 37];
    }
    if (inside && y > 390 && y < 405) c = [211, 169, 99];
    png.data[i] = c[0];
    png.data[i + 1] = c[1];
    png.data[i + 2] = c[2];
    png.data[i + 3] = inside ? 255 : 0;
  }
mkdirSync("assets", { recursive: true });
writeFileSync("assets/icon.png", PNG.sync.write(png));
