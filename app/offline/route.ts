import { de } from "@/locales/de";
import { en } from "@/locales/en";

export const dynamic = "force-static";

const TEXTS = JSON.stringify({ en: en.offline, de: de.offline }).replace(/</g, "\\u003c");

// One self-contained file, because public/sw.js stores only this page. The language is chosen like in lib/i18n.tsx.
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Subscription Calendar</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #030712; color: #fff; font-family: system-ui, sans-serif; }
  main { max-width: 20rem; padding: 2rem; text-align: center; }
  h1 { font-size: 1.5rem; }
  p { color: #9ca3af; line-height: 1.5; }
  button { margin-top: 1rem; padding: .75rem 1.5rem; border: 0; border-radius: .5rem; background: #2563eb; color: #fff; font: inherit; cursor: pointer; }
</style>
</head>
<body>
<main><h1></h1><p></p><button type="button"></button></main>
<script>
  const texts = ${TEXTS};
  let lang = null;
  try { lang = localStorage.getItem("app_language"); } catch {}
  if (lang !== "en" && lang !== "de") { lang = navigator.language.toLowerCase().startsWith("de") ? "de" : "en"; }
  document.documentElement.lang = lang;
  document.querySelector("h1").textContent = texts[lang].title;
  document.querySelector("p").textContent = texts[lang].message;
  const button = document.querySelector("button");
  button.textContent = texts[lang].retryButton;
  // The page is shown at the address that failed, so loading it again opens the app.
  button.addEventListener("click", () => location.reload());
  addEventListener("online", () => location.reload());
</script>
</body>
</html>
`;

export function GET() {
  return new Response(PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
