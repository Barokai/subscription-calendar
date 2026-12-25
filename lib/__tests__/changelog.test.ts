import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import pkg from "../../package.json";
import { parseChangelog, splitTopic } from "../changelog";

describe("parseChangelog", () => {
  it("reads versions, dates and changes, ignoring comments", () => {
    const md = "# Changelog\r\n\r\n<!-- ## 9.9.9 – 2020-01-01 -->\r\n\r\n## 1.1.0 – 2026-12-10\r\n\r\n- **Import:** new\r\n- second\r\n\r\n## 2026-10-16\r\n\r\n- old\r\n";
    expect(parseChangelog(md)).toEqual([
      { version: "1.1.0", date: "2026-12-10", changes: ["**Import:** new", "second"] },
      { date: "2026-10-16", changes: ["old"] },
    ]);
  });

  it.each(["## 1.0.0\n\n- x", "## 2026-10-16\n\nloose text", "- change before any heading"])("rejects %j", (md) => {
    expect(() => parseChangelog(md)).toThrow("unexpected line");
  });
});

describe("splitTopic", () => {
  it("separates a bold topic from the text", () => {
    expect(splitTopic("**Import:** new")).toEqual({ topic: "Import:", rest: "new" });
    expect(splitTopic("no topic")).toEqual({ rest: "no topic" });
  });
});

describe("CHANGELOG.md", () => {
  const en = parseChangelog(readFileSync("CHANGELOG.md", "utf8"));
  const de = parseChangelog(readFileSync("CHANGELOG.de.md", "utf8"));

  it("starts with the version in package.json", () => {
    expect(en[0].version).toBe(pkg.version);
  });

  it("is sorted newest first and has no empty release", () => {
    const dates = en.map((release) => release.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(en.filter((release) => release.changes.length === 0)).toEqual([]);
  });

  it("has the same releases and number of changes in German", () => {
    const outline = (releases: typeof en) => releases.map((r) => [r.version, r.date, r.changes.length]);
    expect(outline(de)).toEqual(outline(en));
  });
});
