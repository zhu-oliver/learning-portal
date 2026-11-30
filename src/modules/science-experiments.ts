export const scienceExperiments = [
  {
    slug: "fizeau",
    name: "Fizeau's Speed of Light",
    category: "Optics",
    description: "Adjust a toothed wheel, mirror distance and RPM to measure the speed of light. Replay a light packet or watch a continuous beam.",
  },
  {
    slug: "wave-pool",
    name: "Wave Pool",
    category: "Waves",
    description: "Make ripples, combine sources, explore reflection and double slits, and find a quiet spot in an interactive ripple tank.",
  },
  {
    slug: "magnet-generator",
    name: "Magnet & Generator",
    category: "Electricity & energy",
    description: "Move magnets to generate electricity, power a town, or open a hydro dam's gates to drive a turbine and generator.",
  },
  {
    slug: "gravity-playground",
    name: "Gravity Playground",
    category: "Gravity & space",
    description: "Launch planets, build orbits, explore binary stars and gravity assists, and create your own three-dimensional solar system.",
  },
] as const;

export function getScienceExperiment(slug: string) {
  return scienceExperiments.find(experiment => experiment.slug === slug);
}
