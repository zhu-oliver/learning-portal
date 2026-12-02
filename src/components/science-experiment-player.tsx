"use client";

import { useRef, useState } from "react";
import { Maximize, RotateCcw } from "lucide-react";

const labels = {
  experiment: { noun: "experiment", place: "lab", title: "interactive science experiment", action: "explore", note: "WebGL is required. Changes and observations are temporary, even when signed in. Restarting or closing the lab clears this experiment." },
  game: { noun: "game", place: "game", title: "interactive learning game", action: "play", note: "WebGL is required." },
} as const;

type Props = { name: string; src: string; kind?: keyof typeof labels; readyFlag?: string; note?: string };

export function ScienceExperimentPlayer({ name, src, kind = "experiment", readyFlag = "experimentReady", note }: Props) {
  const label = labels[kind];
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fullscreenError, setFullscreenError] = useState("");

  function loaded() {
    setLoading(false);
    const lab = frame.current?.contentDocument;
    if (lab?.documentElement.dataset[readyFlag] !== "true" || !lab.querySelector("canvas")) {
      setError(`${name} could not start. Check your connection and that your browser supports WebGL, then try Restart ${label.noun}.`);
    }
  }

  async function fullscreen() {
    setFullscreenError("");
    if (!stage.current?.requestFullscreen) {
      setFullscreenError(`Fullscreen is not supported in this browser. You can still ${label.action} below.`);
      return;
    }
    try { await stage.current.requestFullscreen(); frame.current?.focus(); }
    catch (cause) {
      console.error(`${name} fullscreen failed:`, cause instanceof Error ? cause.name : "Unknown error");
      setFullscreenError(`Fullscreen could not open. You can still ${label.action} below.`);
    }
  }

  return <section aria-label={`${name} ${label.noun}`}>
    <div className="arcade-game-controls">
      <button className="button secondary" onClick={() => { setLoading(true); setError(""); setFullscreenError(""); setVersion(value => value + 1); }}>
        <RotateCcw size={17} /> Restart {label.noun}
      </button>
      <button className="button secondary" onClick={fullscreen}><Maximize size={17} /> Fullscreen</button>
      <a className="text-link" href={src} target="_blank" rel="noopener noreferrer">Open {label.place} in a new tab</a>
    </div>
    {loading && <p role="status">Loading {name}...</p>}
    {error && <p role="alert" className="error-notice">{error}</p>}
    {fullscreenError && <p role="alert" className="error-notice">{fullscreenError}</p>}
    <div ref={stage} className="arcade-game-stage">
      <iframe key={version} ref={frame} src={src} title={`${name}: ${label.title}`}
        allow="fullscreen" allowFullScreen onLoad={loaded}
        onError={() => { setLoading(false); setError(`${name} could not be loaded. Check your connection and try Restart ${label.noun}.`); }} />
    </div>
    <p className="small-note">{note ?? label.note}</p>
  </section>;
}
