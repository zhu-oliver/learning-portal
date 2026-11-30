import Link from "next/link";
import { ArrowLeft, FlaskConical } from "lucide-react";
import { Brand } from "@/components/brand";
import { ScienceExperimentCards } from "@/components/science-experiment-cards";

export const metadata = { title: "Science Experiments" };

export default function ScienceExperimentsPage() {
  return <div className="learning-shell">
    <header className="site-header container"><Brand href="/science/experiments" /><Link className="text-link" href="/">Sign in</Link></header>
    <main id="main" className="container learning-main subject-page theme-science">
      <Link className="back-link" href="/"><ArrowLeft size={17} /> Home</Link>
      <header className="subject-heading"><span className="subject-icon"><FlaskConical size={38} /></span><div>
        <span className="eyebrow">SCIENCE / HANDS-ON DISCOVERY</span>
        <h1>Science Experiments</h1>
        <p>Explore light, waves, electricity and gravity in four interactive 3D labs. No sign-in required.</p>
      </div></header>
      <h2 className="lessons-title">Choose an experiment</h2>
      <ScienceExperimentCards />
      <p className="small-note">These are simplified physics simulations, not instructions for real-world experiments. All labs are free to explore without an account and do not save results.</p>
    </main>
    <footer className="site-footer container"><span>Little Oak learning club</span><Link href="/games">Games</Link><Link href="/privacy">Privacy &amp; parent notes</Link></footer>
  </div>;
}
