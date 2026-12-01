import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
let failed = false;
for (const script of ["validate.mjs", "validate-vcs.mjs"]) {
  const res = spawnSync(process.execPath, [`scripts/${script}`, ...args], { stdio: "inherit" });
  if (res.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
