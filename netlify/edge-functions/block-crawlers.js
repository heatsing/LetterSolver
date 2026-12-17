// Prefilter at the edge so ordinary browser requests skip this function.
export const config = {
  path: "/*",
  excludedPath: "/robots.txt",
  onError: "bypass",
  header: {
    "user-agent": "[Bb][Oo][Tt]|[Ss][Pp][Ii][Dd][Ee][Rr]|[Rr][Oo][Ww][Ll]|-[Ee][Xx][Tt]|-[Aa][Ii]",
  },
};

// Keep these names in sync with public/robots.txt. Google-Extended and
// Applebot-Extended are usage controls only, not separate HTTP crawlers.
const blocked = /\b(GPTBot|ClaudeBot|CCBot|Bytespider|Amazonbot|meta-externalagent|Diffbot|ImagesiftBot|cohere-ai|anthropic-ai|AhrefsBot|SemrushBot|MJ12bot|DotBot|BLEXBot|DataForSeoBot|Barkrowler)\b/i;

export default function blockCrawlers(request) {
  if (!blocked.test(request.headers.get("user-agent") ?? "")) return;

  return new Response("Forbidden", {
    status: 403,
    headers: {
      "Cache-Control": "private, no-store",
      "Vary": "User-Agent",
    },
  });
}
