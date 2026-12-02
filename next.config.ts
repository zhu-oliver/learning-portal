import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/learn/math/math-army/play": ["./src/games/math-army/index.html"],
    "/learn/math/math-kart/play": ["./src/games/math-kart/index.html"],
    "/learn/math/code-commander/play": ["./src/games/code-commander/index.html"],
    "/learn/reading/spelling-snake/play": ["./src/games/spelling-snake/index.html"],
    "/learn/science/ecosystem-island/play": ["./src/games/ecosystem-island/index.html"],
    "/learn/science/time-traveler/play": ["./src/games/time-traveler/index.html"],
    "/learn/science/map-quest/play": ["./src/games/map-quest/index.html"],
    "/learn/science/planet-hopper/play": ["./src/games/planet-hopper/index.html"],
    "/learn/science/bridge-builder/play": ["./src/games/bridge-builder/index.html"],
    "/learn/science/circuit-city/play": ["./src/games/circuit-city/index.html"],
    "/learn/math/fraction-factory/play": ["./src/games/fraction-factory/index.html"],
    "/learn/reading/typing-ninja/play": ["./src/games/typing-ninja/index.html"],
  },
  serverExternalPackages: ["mssql"],
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, {
      source: "/science-experiments/:experiment(fizeau|wave-pool|magnet-generator|gravity-playground)/index.html",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Cache-Control", value: "no-store" },
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" },
      ],
    }, {
      source: "/adventures/greek-odyssey/index.html",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Cache-Control", value: "no-store" },
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" },
      ],
    }, {
      source: "/learn/math/:game(math-army|math-kart|code-commander)/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/reading/spelling-snake/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/ecosystem-island/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/time-traveler/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/map-quest/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/planet-hopper/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/bridge-builder/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/science/circuit-city/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/math/fraction-factory/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }, {
      source: "/learn/reading/typing-ninja/play",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }];
  },
};

export default nextConfig;
