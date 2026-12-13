import assert from "node:assert/strict";
import { join } from "node:path";
import { createStaticHandler } from "../../src/presentation/static.ts";

Deno.test("static handler serves files from the web root and refuses paths outside it", async () => {
  const root = await Deno.makeTempDir();
  try {
    await Deno.writeTextFile(join(root, "index.html"), "<h1>FLOWlog</h1>");
    await Deno.writeTextFile(
      join(root, "..", "flowlog-outside-root.txt"),
      "secret",
    );
    const serve = createStaticHandler(
      new URL(`file:///${root.replaceAll("\\", "/")}/`),
    );

    const index = await serve("/");
    assert.equal(index.status, 200);
    assert.equal(index.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(await index.text(), "<h1>FLOWlog</h1>");

    assert.equal((await serve("/..%2Fflowlog-outside-root.txt")).status, 404);
    assert.equal((await serve("/missing.css")).status, 404);
    await Deno.remove(join(root, "..", "flowlog-outside-root.txt"));
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});
