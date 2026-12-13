// Bundles the browser UI and copies its static files into dist/web.
const root = new URL("../", import.meta.url);
const source = new URL("src/presentation/web/", root);
const output = new URL("dist/web/", root);

await Deno.mkdir(output, { recursive: true });

const bundle = await new Deno.Command(Deno.execPath(), {
  args: [
    "bundle",
    "--platform",
    "browser",
    "--output",
    new URL("app.js", output).pathname.replace(/^\//, ""),
    new URL("app.ts", source).pathname.replace(/^\//, ""),
  ],
  cwd: new URL("./", root),
  stdout: "inherit",
  stderr: "inherit",
}).output();
if (!bundle.success) {
  Deno.exit(bundle.code);
}

for (const file of ["index.html", "styles.css"]) {
  await Deno.copyFile(new URL(file, source), new URL(file, output));
}
console.log("Built web UI into dist/web");
