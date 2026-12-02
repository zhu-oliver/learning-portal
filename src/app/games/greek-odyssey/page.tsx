import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { ScienceExperimentPlayer } from "@/components/science-experiment-player";
import { greekOdyssey } from "@/lib/adventure-games";

export const metadata = { title: greekOdyssey.name };

export default function GreekOdysseyPage() {
  return <div className="learning-shell">
    <header className="site-header container"><Brand href="/games" /><Link className="text-link" href="/">Sign in</Link></header>
    <main id="main" className="container learning-main subject-page theme-science">
      <Link className="back-link" href="/games"><ArrowLeft size={17} /> All games</Link>
      <header className="subject-heading"><div>
        <span className="eyebrow">HISTORY ADVENTURE</span>
        <h1>{greekOdyssey.name}</h1>
        <p>{greekOdyssey.description}</p>
      </div></header>
      <p className="small-note">Walk with WASD or the arrow keys, click to move, and press E to talk. Touch controls work on tablets.</p>
      <ScienceExperimentPlayer name={greekOdyssey.name} src={greekOdyssey.src} kind="game" readyFlag="gameReady"
        note="WebGL is required. Your journey is saved only in this browser, not to your account. Restart reloads the game; choose Continue journey to pick up where you left off." />
    </main>
    <footer className="site-footer container"><span>Little Oak learning club</span><Link href="/privacy">Privacy &amp; parent notes</Link><Link href="/">Sign in</Link></footer>
  </div>;
}
