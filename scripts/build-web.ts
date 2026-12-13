// Bundles the browser UI and copies its static files into dist/web.
// Uses esbuild directly: `deno bundle` fails on Linux CI with an empty cache (denoland/deno#31406).
import * as esbuild from "esbuild";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const source = new URL("src/presentation/web/", root);
const output = new URL("dist/web/", root);

await Deno.mkdir(output, { recursive: true });

try {
  await esbuild.build({
    entryPoints: [fileURLToPath(new URL("app.ts", source))],
    outfile: fileURLToPath(new URL("app.js", output)),
    bundle: true,
    format: "esm",
    platform: "browser",
  });
} finally {
  esbuild.stop();
}

for (const file of ["index.html", "styles.css"]) {
  await Deno.copyFile(new URL(file, source), new URL(file, output));
}
console.log("Built web UI into dist/web");
