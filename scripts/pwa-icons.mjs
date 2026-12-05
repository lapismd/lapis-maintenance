import { Resvg } from "@resvg/resvg-js";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const logo = (await readFile("src/assets/maintenance-logo.png")).toString(
  "base64",
);
await mkdir("public/icons", { recursive: true });
const icons = [
  [32, "favicon-32", false],
  [48, "favicon-48", false],
  [180, "apple-touch-icon", true],
  [192, "icon-192", false],
  [512, "icon-512", false],
  [512, "maskable-512", true],
];
for (const [size, name, padded] of icons) {
  const inset = padded ? 15 : 0;
  const extent = 100 - 2 * inset;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${padded ? '<rect width="100" height="100" fill="#fafafa"/>' : ""}<image x="${inset}" y="${inset}" width="${extent}" height="${extent}" href="data:image/png;base64,${logo}"/></svg>`;
  await writeFile(`public/icons/${name}.png`, new Resvg(svg).render().asPng());
}
