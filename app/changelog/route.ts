import { readFileSync } from "node:fs";
import path from "node:path";
import { parseChangelog } from "@/lib/changelog";

// Read once during the build
export const dynamic = "force-static";

export function GET() {
  // The full names are needed here: with a variable, the build would include the whole project in the output.
  return Response.json({
    en: parseChangelog(readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf8")),
    de: parseChangelog(readFileSync(path.join(process.cwd(), "CHANGELOG.de.md"), "utf8")),
  });
}
