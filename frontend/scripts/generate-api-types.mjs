// Regenerates src/lib/api/schema.d.ts from the backend. Run it after every API change.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = mkdtempSync(join(tmpdir(), "codonpath-"));
const description = join(folder, "openapi.json");
const output = "src/lib/api/schema.d.ts";
const run = (command, args) => execFileSync(command, args, { stdio: "inherit" });

try {
  run("uv", [
    "run",
    "--directory",
    "../backend",
    "python",
    "-m",
    "scripts.export_openapi",
    description,
  ]);
  run(process.execPath, ["node_modules/openapi-typescript/bin/cli.js", description, "-o", output]);
  run(process.execPath, ["node_modules/prettier/bin/prettier.cjs", "--write", output]);
} finally {
  rmSync(folder, { recursive: true });
}
