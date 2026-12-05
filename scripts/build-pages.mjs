import { cp, mkdir, rm } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
for (const file of ["index.html", "redirect.js"])
  await cp(`scripts/pages/${file}`, `dist/${file}`);
for (const file of ["service-worker.js", "coi-serviceworker.js"])
  await cp("scripts/pages/retire-worker.js", `dist/${file}`);
