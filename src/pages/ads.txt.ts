export const prerender = false;

export async function GET({ request }: { request: Request }) {
  const endpoint = new URL("/_emdash/api/plugins/mrkrn-studio/adsTxtPublic", request.url);

  try {
    const upstream = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      redirect: "error",
    });

    if (!upstream.ok) {
      return new Response("ads.txt is temporarily unavailable\n", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const payload: unknown = await upstream.json();
    const lines = payload && typeof payload === "object" && "lines" in payload && typeof payload.lines === "string"
      ? payload.lines
      : "";

    return new Response(lines ? lines.replace(/\r?\n/g, "\r\n") + "\r\n" : "", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("ads.txt is temporarily unavailable\n", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
}
