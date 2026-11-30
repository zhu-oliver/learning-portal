import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/session";
import { ArcadeGamePlayer } from "@/components/arcade-game-player";

export const metadata = { title: "Bridge Builder" };

export default async function BridgeBuilderPage() {
  await requireUser();
  return <div className="subject-page theme-science">
    <Link className="back-link" href="/learn/science"><ArrowLeft size={17} /> Back to Science</Link>
    <header className="subject-heading"><div>
      <span className="eyebrow">SCIENCE GAMES</span>
      <h1>Bridge Builder</h1>
      <p>Design bridges, test them with vehicles, and explore structures across 25 engineering challenges.</p>
    </div></header>
    <p className="small-note">Drag from an anchor or joint to build, or tap points to connect them. Choose materials, stay within budget, and test your bridge. Use the sound button to mute effects and engine noise.</p>
    <p className="small-note">Level stars save privately to your account; bridge designs last only until the game is restarted or closed. Graphics and sound settings stay on this device. WebGL is required. This is a simplified simulation, not real-world construction advice.</p>
    <ArcadeGamePlayer name="Bridge Builder" src="/learn/science/bridge-builder/play" readySelector="#play"
      restartNote="Restart discards bridge designs but keeps saved account stars." />
  </div>;
}
