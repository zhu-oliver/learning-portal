import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { scienceExperiments } from "@/modules/science-experiments";
import nextConfig from "../../next.config";

const bundles = [
  ...scienceExperiments.map(({ slug }) => ({ slug, entry: `/science-experiments/${slug}/index.html`, home: ".brand", homeHref: "/science/experiments" })),
  { slug: "greek-odyssey", entry: "/adventures/greek-odyssey/index.html", home: ".portal-link", homeHref: "/games" },
];

describe("bundled science experiment assets", () => {
  it.each(bundles)("resolves $slug HTML, styles and module imports entirely inside the portal", async ({ entry: entryPath, home, homeHref }) => {
    const origin = "https://portal.example";
    const entry = new URL(entryPath, origin);
    const html = await readFile(path.join(process.cwd(), "public", entry.pathname), "utf8");
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector(home)?.getAttribute("href")).toBe(homeHref);
    expect(doc.querySelector(home)?.getAttribute("target")).toBe("_top");
    expect(doc.querySelector("script:not([src])")).toBeNull();
    const references = [
      ...Array.from(doc.querySelectorAll("script[src]"), node => node.getAttribute("src")!),
      ...Array.from(doc.querySelectorAll('link[rel="stylesheet"]'), node => node.getAttribute("href")!),
    ];
    expect(references).toHaveLength(2);
    const visited = new Set<string>();
    async function checkAsset(reference: string, parent: URL) {
      const url = new URL(reference, parent);
      expect(url.origin).toBe(origin);
      if (visited.has(url.pathname)) return;
      visited.add(url.pathname);
      const file = path.join(process.cwd(), "public", url.pathname);
      await access(file);
      if (!/\.(?:mjs|js)$/.test(url.pathname)) return;
      const source = await readFile(file, "utf8");
      for (const match of source.matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
        await checkAsset(match[1], url);
      }
    }
    await Promise.all(references.map(reference => checkAsset(reference, entry)));
    expect(visited.has("/games/math-army/vendor/build/three.module.js")).toBe(true);
  });

  it("allows same-origin framing only for the four lab documents and Greek Odyssey and retains the global denial", async () => {
    const rules = await nextConfig.headers!();
    const labs = rules.find(rule => rule.source.startsWith("/science-experiments/"));
    expect(labs?.source).toBe("/science-experiments/:experiment(fizeau|wave-pool|magnet-generator|gravity-playground)/index.html");
    expect(labs?.headers).toContainEqual({ key: "X-Frame-Options", value: "SAMEORIGIN" });
    expect(labs?.headers).toContainEqual({ key: "Cache-Control", value: "no-store" });
    const csp = labs?.headers.find(header => header.key === "Content-Security-Policy")?.value;
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain("connect-src 'none'");
    const adventure = rules.find(rule => rule.source.startsWith("/adventures/"));
    expect(adventure?.source).toBe("/adventures/greek-odyssey/index.html");
    expect(adventure?.headers).toEqual(labs?.headers);
    expect(rules.find(rule => rule.source === "/(.*)")?.headers)
      .toContainEqual({ key: "X-Frame-Options", value: "DENY" });
    expect(await readFile(path.join(process.cwd(), "public", "games", "math-army", "vendor", "LICENSE"), "utf8"))
      .toContain("MIT License");
  });
});
