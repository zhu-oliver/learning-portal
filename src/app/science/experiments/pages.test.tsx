import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ScienceExperimentsPage from "./page";
import ScienceExperimentPage from "./[experiment]/page";
import LoginPage from "@/app/page";
import SubjectPage from "@/app/learn/[subject]/page";
import LearningLayout from "@/app/learn/layout";
import { scienceExperiments } from "@/modules/science-experiments";

const mocks = vi.hoisted(() => ({ user: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireUser: mocks.user }));
vi.mock("@/auth", () => ({ auth: mocks.auth, googleConfigured: true }));
vi.mock("@/app/actions", () => ({ login: vi.fn(), logout: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: () => { throw new Error("AUTH_REDIRECT"); },
}));
beforeEach(() => {
  mocks.user.mockRejectedValue(new Error("AUTH_REDIRECT"));
  mocks.auth.mockResolvedValue(null);
});

describe("public Science Experiments", () => {
  it("lists all four labs without requesting a session", () => {
    render(<ScienceExperimentsPage />);
    expect(screen.getByRole("heading", { name: "Science Experiments" })).toBeInTheDocument();
    expect(screen.getByText(/No sign-in required/)).toBeInTheDocument();
    for (const experiment of scienceExperiments) {
      expect(screen.getByRole("heading", { name: experiment.name }).closest("a"))
        .toHaveAttribute("href", `/science/experiments/${experiment.slug}`);
    }
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it.each(scienceExperiments)("opens $slug with public assets and no account dependency", async experiment => {
    render(await ScienceExperimentPage({ params: Promise.resolve({ experiment: experiment.slug }) }));
    expect(screen.getByRole("heading", { level: 1, name: experiment.name })).toBeInTheDocument();
    expect(screen.getByTitle(`${experiment.name}: interactive science experiment`))
      .toHaveAttribute("src", `/science-experiments/${experiment.slug}/index.html`);
    expect(screen.getByRole("link", { name: "All science experiments" })).toHaveAttribute("href", "/science/experiments");
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it.each(["missing-lab", "constructor"])("rejects unknown slug %s", async experiment => {
    await expect(ScienceExperimentPage({ params: Promise.resolve({ experiment }) })).rejects.toThrow("NOT_FOUND");
  });

  it("makes the labs discoverable on the signed-out homepage, including under Science", async () => {
    render(await LoginPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: /Explore science experiments without signing in/ }))
      .toHaveAttribute("href", "/science/experiments");
    const science = screen.getByRole("heading", { name: "Science" }).parentElement!;
    expect(within(science).getByRole("link", { name: "Science Experiments" }))
      .toHaveAttribute("href", "/science/experiments");
  });

  it("adds a separate section under Science without replacing games or grade lessons", async () => {
    mocks.user.mockResolvedValue({ id: "google:owner" });
    render(await SubjectPage({ params: Promise.resolve({ subject: "science" }) }));
    const section = screen.getByRole("region", { name: "Science Experiments" });
    for (const experiment of scienceExperiments) {
      expect(within(section).getByRole("heading", { name: experiment.name }).closest("a"))
        .toHaveAttribute("href", `/science/experiments/${experiment.slug}`);
    }
    expect(screen.getByRole("heading", { name: "Science games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play Circuit City" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /^Grade [1-8] / })).toHaveLength(8);
  });

  it("does not add the science section to other subjects or weaken the protected learning layout", async () => {
    await expect(LearningLayout({ children: null })).rejects.toThrow("AUTH_REDIRECT");
    await expect(SubjectPage({ params: Promise.resolve({ subject: "science" }) })).rejects.toThrow("AUTH_REDIRECT");
    mocks.user.mockResolvedValue({ id: "google:owner" });
    render(await SubjectPage({ params: Promise.resolve({ subject: "math" }) }));
    expect(screen.queryByRole("region", { name: "Science Experiments" })).not.toBeInTheDocument();
  });
});
