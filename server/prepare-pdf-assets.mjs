import { cp, mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const source = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const { version } = JSON.parse(
  await readFile(new URL("package.json", source), "utf8"),
);
const destination = new URL(`../public/pdfjs/${version}/`, import.meta.url);
await mkdir(destination, { recursive: true });
await cp(
  new URL("build/pdf.worker.min.mjs", source),
  new URL("pdf.worker.min.mjs", destination),
);
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"])
  await cp(new URL(folder, source), new URL(folder, destination), {
    recursive: true,
  });
await cp(new URL("LICENSE", source), new URL("LICENSE", destination));
process.stdout.write(
  `PDF viewer assets prepared: ${fileURLToPath(destination)}\n`,
);
