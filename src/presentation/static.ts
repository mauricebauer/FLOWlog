import { extname } from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

export function createStaticHandler(
  root: URL,
): (pathname: string) => Promise<Response> {
  return async (pathname) => {
    let relative: string;
    try {
      relative = pathname === "/"
        ? "index.html"
        : decodeURIComponent(pathname.slice(1));
    } catch {
      return notFound();
    }
    if (
      relative.includes("..") || relative.includes("\\") ||
      relative.startsWith("/")
    ) {
      return notFound();
    }
    try {
      const bytes = await Deno.readFile(new URL(relative, root));
      return new Response(bytes, {
        headers: {
          "content-type": CONTENT_TYPES[extname(relative)] ??
            "application/octet-stream",
        },
      });
    } catch {
      return notFound();
    }
  };
}

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}
