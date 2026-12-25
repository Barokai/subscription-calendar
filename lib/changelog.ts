export interface Release {
  /** undefined for entries from before versions were introduced */
  version?: string;
  /** YYYY-MM-DD */
  date: string;
  changes: string[];
}

const HEADING = /^## (?:(\d+\.\d+\.\d+) – )?(\d{4}-\d{2}-\d{2})$/;

/** Parses the small Markdown subset CHANGELOG.md uses (described at its top). */
export function parseChangelog(md: string): Release[] {
  const releases: Release[] = [];
  for (const raw of md.replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("# ")) {
      continue;
    }
    const release = releases.at(-1);
    const heading = HEADING.exec(line);
    if (heading) {
      const [, version, date] = heading;
      releases.push({ ...(version ? { version } : {}), date, changes: [] });
    } else if (release && line.startsWith("- ")) {
      release.changes.push(line.slice(2));
    } else {
      throw new Error(`Changelog: unexpected line "${line}"`);
    }
  }
  return releases;
}

/** Splits off a leading "**Topic:**" so it can be shown in bold. */
export function splitTopic(text: string): { topic?: string; rest: string } {
  const [, topic, rest = ""] = /^\*\*(.+?)\*\* ?(.*)$/.exec(text) ?? [];
  return topic ? { topic, rest } : { rest: text };
}
