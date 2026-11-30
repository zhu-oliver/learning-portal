import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ScienceExperimentPlayer } from "./science-experiment-player";

function renderLab(ready: boolean) {
  render(<ScienceExperimentPlayer name="Wave Pool" src="/science-experiments/wave-pool/index.html" />);
  const frame = screen.getByTitle<HTMLIFrameElement>("Wave Pool: interactive science experiment");
  const lab = document.implementation.createHTMLDocument();
  lab.body.innerHTML = "<canvas></canvas>";
  if (ready) lab.documentElement.dataset.experimentReady = "true";
  Object.defineProperty(frame, "contentDocument", { value: lab });
  fireEvent.load(frame);
  return frame;
}

describe("science experiment player", () => {
  it("accepts a started lab and restarts it without an account-progress dependency", async () => {
    const frame = renderLab(true);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open lab in a new tab" }))
      .toHaveAttribute("href", "/science-experiments/wave-pool/index.html");
    await userEvent.setup().click(screen.getByRole("button", { name: "Restart experiment" }));
    expect(screen.getByTitle("Wave Pool: interactive science experiment")).not.toBe(frame);
    expect(screen.getByRole("status")).toHaveTextContent("Loading Wave Pool");
  });

  it("reports failed module/WebGL startup even if the HTML canvas exists", async () => {
    renderLab(false);
    expect(screen.getByRole("alert")).toHaveTextContent(/could not start.*WebGL/);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Restart experiment" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("requests fullscreen for the entire stage and focuses the experiment", async () => {
    const frame = renderLab(true);
    const request = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(frame.parentElement, "requestFullscreen", { value: request });
    const focus = vi.spyOn(frame, "focus");
    await userEvent.setup().click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(request).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
  });

  it("reports unsupported fullscreen without concealing an existing startup error", async () => {
    renderLab(false);
    await userEvent.setup().click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getByText(/could not start/)).toBeInTheDocument();
    expect(screen.getByText(/Fullscreen is not supported/)).toBeInTheDocument();
  });
});
