import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PublicGamesPage from "./page";
import PublicGamePage from "./[game]/page";
import GreekOdysseyPage from "./greek-odyssey/page";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/auth", () => ({ auth: vi.fn().mockResolvedValue(null) }));

describe("public games", () => {
  it("lists all games without a session and links to public game pages", () => {
    render(<PublicGamesPage />);
    expect(screen.getByRole("heading", { name: "Games" })).toBeInTheDocument();
    expect(screen.getByText(/no sign-in required/)).toBeInTheDocument();
    for (const name of ["Math Army", "Math Kart", "Code Commander", "Spelling Snake", "Ecosystem Island", "Time Traveler", "Map Quest", "Fraction Factory", "Typing Ninja", "Planet Hopper", "Bridge Builder", "Circuit City"]) {
      expect(screen.getByRole("heading", { name }).closest("a")).toHaveAttribute("href", `/games/${name.toLowerCase().replaceAll(" ", "-")}`);
    }
  });
  it.each(["math-army", "code-commander", "map-quest", "planet-hopper", "bridge-builder", "circuit-city"])("serves public %s game entry without requesting authentication", async slug => {
    const page = await PublicGamePage({ params: Promise.resolve({ game: slug }) });
    render(page);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByTitle(/interactive learning game/)).toHaveAttribute("src", `/learn/${["map-quest", "planet-hopper", "bridge-builder", "circuit-city"].includes(slug) ? "science" : "math"}/${slug}/play`);
    if (slug === "planet-hopper") expect(screen.getByText(/Planet Hopper is unsaved exploration/)).toBeInTheDocument();
    else expect(screen.getByText(/Sign in to save game progress/)).toBeInTheDocument();
  });
  it("lists and serves Greek Odyssey publicly from its bundled adventure", () => {
    render(<PublicGamesPage />);
    expect(screen.getByRole("heading", { name: "Greek Odyssey" }).closest("a")).toHaveAttribute("href", "/games/greek-odyssey");
    render(<GreekOdysseyPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Greek Odyssey" })).toBeInTheDocument();
    expect(screen.getByTitle("Greek Odyssey: interactive learning game")).toHaveAttribute("src", "/adventures/greek-odyssey/index.html");
    expect(screen.getByText(/saved only in this browser, not to your account/)).toBeInTheDocument();
  });
  it("rejects unknown game slugs", async () => {
    await expect(PublicGamePage({ params: Promise.resolve({ game: "not-a-game" }) })).rejects.toThrow("NOT_FOUND");
  });
});
