import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { ArcadeGamePlayer } from "@/components/arcade-game-player";

export const metadata = { title: "Circuit City" };

export default async function CircuitCityPage() {
  await requireUser();
  return <div className="subject-page theme-science">
    <Link className="back-link" href="/learn/science"><ArrowLeft size={17} /> Back to Science</Link>
    <header className="subject-heading"><div>
      <span className="eyebrow">SCIENCE GAMES</span>
      <h1>Circuit City</h1>
      <p>Connect components in 3D, explore transistors, complete 15 missions, or invent in the playground.</p>
    </div></header>
    <p className="small-note">Select two terminals to connect them, then test your circuit. Open Missions for tutorials and challenges, or choose the playground and add parts. Use the in-game sound control to mute audio.</p>
    <p className="small-note">Completed missions save privately to your account; current circuits and playground builds last only until the game is restarted or closed. Sound settings stay on this device. WebGL is required. The simulation is simplified: never connect wires to wall outlets or mains electricity, and use real components only with adult supervision.</p>
    <ArcadeGamePlayer name="Circuit City" src="/learn/science/circuit-city/play" readySelector="#labels .terminal"
      restartNote="Restart discards current circuits and the playground build but keeps saved account missions." />
  </div>;
}
