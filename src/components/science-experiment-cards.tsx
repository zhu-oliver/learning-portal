import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { scienceExperiments } from "@/modules/science-experiments";

export function ScienceExperimentCards() {
  return <div className="subject-cards dashboard-cards">{scienceExperiments.map(experiment =>
    <Link href={`/science/experiments/${experiment.slug}`} className="subject-card theme-science" key={experiment.slug}>
      <span className="module-count">{experiment.category}</span>
      <h3>{experiment.name}</h3><p>{experiment.description}</p>
      <span className="card-action">Open experiment <ArrowRight size={19} /></span>
    </Link>,
  )}</div>;
}
