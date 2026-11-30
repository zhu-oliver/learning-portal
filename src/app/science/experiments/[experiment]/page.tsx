import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { ScienceExperimentPlayer } from "@/components/science-experiment-player";
import { getScienceExperiment, scienceExperiments } from "@/modules/science-experiments";

type Props = { params: Promise<{ experiment: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return scienceExperiments.map(({ slug }) => ({ experiment: slug }));
}

export async function generateMetadata({ params }: Props) {
  const experiment = getScienceExperiment((await params).experiment);
  return { title: experiment?.name ?? "Science Experiments" };
}

export default async function ScienceExperimentPage({ params }: Props) {
  const experiment = getScienceExperiment((await params).experiment);
  if (!experiment) notFound();
  return <div className="learning-shell">
    <header className="site-header container"><Brand href="/science/experiments" /><Link className="text-link" href="/">Sign in</Link></header>
    <main id="main" className="container learning-main subject-page theme-science">
      <Link className="back-link" href="/science/experiments"><ArrowLeft size={17} /> All science experiments</Link>
      <header className="subject-heading"><div>
        <span className="eyebrow">SCIENCE EXPERIMENT / {experiment.category.toUpperCase()}</span>
        <h1>{experiment.name}</h1>
        <p>{experiment.description}</p>
      </div></header>
      <p className="small-note">No sign-in required. Use the lab&apos;s How it works button for instructions, or Fullscreen for an immersive view.</p>
      <ScienceExperimentPlayer name={experiment.name} src={`/science-experiments/${experiment.slug}/index.html`} />
    </main>
    <footer className="site-footer container"><span>Little Oak learning club</span><Link href="/privacy">Privacy &amp; parent notes</Link><Link href="/science/experiments">Science Experiments</Link></footer>
  </div>;
}
