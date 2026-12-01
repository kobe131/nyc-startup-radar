import { cpSync, mkdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const p of ["index.html", "vcs.html", "src", "data"]) cpSync(p, `dist/${p}`, { recursive: true });
console.log("✓ built dist/");
