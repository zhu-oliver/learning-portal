import * as THREE from "/games/math-army/vendor/build/three.module.js";

(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const engine = window.CircuitEngine;
  if (!engine) {
    $("graphicsError").hidden = false;
    $("graphicsError").textContent = "The circuit engine could not load. Keep the game files together and reload.";
    throw new Error("Circuit City engine is missing");
  }
  const catalog = {
    battery: { name: "6 V battery", icon: "🔋", description: "Provides the voltage." },
    lamp: { name: "Lamp", icon: "💡", description: "A 12 Ω lamp. More voltage means a brighter glow." },
    switch: { name: "Switch", icon: "⏻", description: "Opens or closes a path." },
    resistor: { name: "Resistor", icon: "▰", description: "A 24 Ω resistance limits current." },
    led: { name: "LED", icon: "🔴", description: "Lights only from anode (A) to cathode (K)." },
    diode: { name: "Diode", icon: "▶", description: "Allows current from anode (A) to cathode (K)." },
    motor: { name: "Motor", icon: "⚙", description: "Spins when current flows." },
    buzzer: { name: "Buzzer", icon: "♫", description: "Signals when powered." },
    voltmeter: { name: "Voltmeter", icon: "V", description: "Measures voltage across its two terminals." },
    ammeter: { name: "Ammeter", icon: "A", description: "Measures current through its terminals." },
    variable_resistor: { name: "Variable resistor", icon: "◉", description: "Adjust its resistance to change the current (12–96 Ω)." },
    photoresistor: { name: "Light sensor", icon: "☀", description: "A simplified photoresistor: 24 Ω in light, 96 Ω in darkness." },
    thermistor: { name: "Temperature sensor", icon: "♨", description: "A simplified thermistor: 24 Ω when hot, 96 Ω when cold." },
    pushbutton: { name: "Pushbutton", icon: "●", description: "Completes the circuit only while held." },
    fuse: { name: "Fuse", icon: "▣", description: "Opens if its current exceeds 1 A in this simplified model. Select it to replace it." },
    transistor: { name: "NPN transistor", icon: "⏣", description: "B = base, C = collector, E = emitter. With B about 0.7 V above E, base current controls current from C to E. This simplified model has a maximum current gain of 5." },
  };
  const piece = (id, type, label) => ({ id, type, label: label || catalog[type].name, closed: false });
  const projects = [
    { id: "first-light", group: "tutorial", title: "First light", goal: "Complete a loop to light the library lamp.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp A")],
      hint: "Battery + → Lamp A left. Lamp A right → Battery −.",
      lesson: "A complete loop gives current a path from one battery terminal, through the lamp, and back.",
      check: sim => Math.abs(sim.volts.lampA) > 5.7 },
    { id: "switch", group: "tutorial", title: "Switch it on", goal: "Use the switch to control the lamp, then close it.",
      parts: [piece("battery", "battery"), piece("switchA", "switch", "Switch A"), piece("lampA", "lamp", "Lamp A")],
      hint: "Battery + → Switch A left → Switch A right → Lamp A left → Lamp A right → Battery −. Close the switch.",
      lesson: "Closing a switch completes a path; opening it breaks the circuit.",
      check: (sim, parts, wires) => parts.find(p => p.id === "switchA").closed && Math.abs(sim.volts.lampA) > 5.7 &&
        Math.abs(engine.calculate(parts.map(p => p.id === "switchA" ? { ...p, closed: false } : p), wires).volts.lampA) < .2 },
    { id: "series", group: "tutorial", title: "Lamps in series", goal: "Connect two lamps in a single loop so they share the voltage.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp A"), piece("lampB", "lamp", "Lamp B")],
      hint: "Battery + → Lamp A → Lamp B → Battery −. Each lamp has two terminals.",
      lesson: "In series, the same current flows through both lamps. Identical lamps share the voltage.",
      check: sim => Math.abs(Math.abs(sim.volts.lampA) - 3) < .2 && Math.abs(Math.abs(sim.volts.lampB) - 3) < .2 },
    { id: "transistor-intro", group: "tutorial", title: "Meet the transistor", goal: "Use a switch and resistor to control a lamp through the NPN transistor. Close the switch before testing.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp"), piece("transistorA", "transistor", "Transistor"), piece("switchA", "switch", "Control switch"), piece("resistorA", "resistor", "Base resistor")],
      hint: "Lamp path: Battery + → Lamp → transistor C, then transistor E → Battery −. Control path: Battery + → Control switch → Base resistor → transistor B. Close the switch.",
      lesson: "Base current flows when B is about 0.7 V above E and controls current from C to E. Open the switch to see the lamp go out. This is a simplified NPN model.",
      check: (sim, parts, wires) => {
        const open = engine.calculate(parts.map(p => p.id === "switchA" ? { ...p, closed: false } : p), wires);
        return parts.find(p => p.id === "switchA").closed && sim.powered.transistorA && sim.powered.lampA &&
          Math.abs(sim.currents.resistorA) > .001 &&
          Math.abs(Math.abs(sim.currents.resistorA)-Math.abs(sim.terminalCurrents.transistorA[0]))<.001 &&
          Math.abs(open.currents.lampA) < .001;
      } },
    { id: "parallel", group: "challenge", title: "Parallel streets", goal: "Give both lamps their own path so each shines brightly.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp A"), piece("lampB", "lamp", "Lamp B")],
      hint: "Connect Battery + to one terminal of each lamp, and the other terminal of each lamp to Battery −.",
      lesson: "Parallel branches share the same battery voltage, while the current divides between paths.",
      check: sim => Math.abs(sim.volts.lampA) > 5.7 && Math.abs(sim.volts.lampB) > 5.7 },
    { id: "led", group: "challenge", title: "LED avenue", goal: "Light the LED through the resistor in one series loop.",
      parts: [piece("battery", "battery"), piece("resistorA", "resistor", "Resistor"), piece("ledA", "led", "LED")],
      hint: "Battery + → Resistor left → Resistor right → LED A → LED K → Battery −. The LED has a direction.",
      lesson: "A resistor limits current. An LED only conducts in its forward direction in this model.",
      check: sim => sim.powered.ledA && Math.abs(sim.currents.resistorA) > .01 &&
        Math.abs(Math.abs(sim.currents.resistorA) - Math.abs(sim.currents.ledA)) < .005 },
    { id: "motor", group: "challenge", title: "Move the mill", goal: "Use a switch to start and stop the motor.",
      parts: [piece("battery", "battery"), piece("switchA", "switch", "Switch A"), piece("motorA", "motor", "Motor")],
      hint: "Connect Battery + → Switch A → Motor → Battery −, then close the switch.",
      lesson: "The switch controls the complete loop that supplies the motor.",
      check: (sim, parts, wires) => parts.find(p => p.id === "switchA").closed && sim.powered.motorA &&
        !engine.calculate(parts.map(p => p.id === "switchA" ? { ...p, closed: false } : p), wires).powered.motorA },
    { id: "branches", group: "challenge", title: "Independent alarm", goal: "Keep the lamp on while the switch controls the buzzer on a separate branch. Close the switch before testing.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp A"), piece("switchA", "switch", "Switch A"), piece("buzzerA", "buzzer", "Buzzer")],
      hint: "Wire the lamp across the battery. On a second branch, connect Battery + → Switch A → Buzzer → Battery −.",
      lesson: "A switch in one parallel branch can control that branch without interrupting another.",
      check: (sim, parts, wires) => {
        const open = engine.calculate(parts.map(p => p.id === "switchA" ? { ...p, closed: false } : p), wires);
        return parts.find(p => p.id === "switchA").closed && sim.powered.lampA && sim.powered.buzzerA && open.powered.lampA && !open.powered.buzzerA;
      } },
    { id: "measure", group: "challenge", title: "Measure the light", goal: "Light the lamp and connect the voltmeter across it.",
      parts: [piece("battery", "battery"), piece("lampA", "lamp", "Lamp A"), piece("meterA", "voltmeter", "Voltmeter")],
      hint: "Wire the lamp across the battery. Connect the voltmeter's two terminals to the lamp's two terminals.",
      lesson: "A voltmeter compares the electric potential at two points and is connected across a component.",
      check: sim => Math.abs(sim.volts.lampA) > 5.7 && Math.abs(sim.volts.meterA) > 5.7 },
    { id: "diode", group: "challenge", title: "One-way street", goal: "Light the lamp through the diode in its forward direction.",
      parts: [piece("battery", "battery"), piece("diodeA", "diode", "Diode"), piece("lampA", "lamp", "Lamp A")],
      hint: "Battery + → Diode A → Diode K → Lamp A → Battery −. Reversing the diode blocks the loop.",
      lesson: "A diode conducts in one direction. Turning it around blocks this simple circuit.",
      check: (sim, parts, wires) => {
        const reversed = wires.map(wire => wire.map(id => id === "diodeA:0" ? "diodeA:1" : id === "diodeA:1" ? "diodeA:0" : id));
        return sim.powered.lampA && Math.abs(sim.currents.diodeA) > .01 && !engine.calculate(parts, reversed).powered.lampA;
      } },
    { id: "daylight", group: "challenge", title: "Daylight district", goal: "Connect a light sensor and lamp in series, then set the sensor to light.",
      parts: [piece("battery", "battery"), piece("sensorA", "photoresistor", "Light sensor"), piece("lampA", "lamp", "Lamp A")],
      hint: "Battery + → Light sensor → Lamp A → Battery −. Select the sensor and turn its light on.",
      lesson: "In this simplified model, light lowers the sensor's resistance and increases current.",
      check: (sim, parts, wires) => {
        const sensor=parts.find(p => p.id==="sensorA");
        const dark=engine.calculate(parts.map(p => p.id==="sensorA" ? { ...p, lit:false } : p),wires);
        return sensor.lit === true && Math.abs(sim.currents.lampA) > Math.abs(dark.currents.lampA) + .05 &&
          Math.abs(Math.abs(sim.currents.sensorA) - Math.abs(sim.currents.lampA)) < .005;
      } },
    { id: "fuse", group: "challenge", title: "Safe circuit", goal: "Light the lamp with an intact fuse in the same series loop.",
      parts: [piece("battery", "battery"), piece("fuseA", "fuse", "Fuse"), piece("lampA", "lamp", "Lamp A")],
      hint: "Battery + → Fuse → Lamp A → Battery −. If the fuse blows, fix the wiring and select it to replace it.",
      lesson: "The virtual fuse opens above 1 A. Real fuses and circuits require correctly rated parts and adult supervision.",
      check: (sim, parts) => !parts.find(p => p.id==="fuseA").blown && sim.powered.lampA &&
        Math.abs(sim.currents.fuseA) > .01 && Math.abs(Math.abs(sim.currents.fuseA) - Math.abs(sim.currents.lampA)) < .005 },
    { id: "transistor-city-lights", group: "challenge", title: "City lights and siren", goal: "Use one transistor and one control switch to turn on both the lamp and the buzzer. Close the switch before testing.",
      parts: [piece("battery","battery"),piece("lampA","lamp","Street lamp"),piece("buzzerA","buzzer","Siren"),piece("transistorA","transistor","Transistor"),piece("switchA","switch","Control switch"),piece("resistorA","resistor","Base resistor")],
      hint: "Connect Battery + to one side of the lamp and buzzer. Connect their other sides to transistor C. Connect E to Battery −. Connect Battery + → Control switch → Base resistor → B. Close the switch.",
      lesson: "One small control current can switch two parallel loads together. Both loads need their own complete path.",
      check: (sim, parts, wires) => {
        const open=engine.calculate(parts.map(p=>p.id==="switchA"?{...p,closed:false}:p),wires);
        return parts.find(p=>p.id==="switchA").closed && sim.powered.transistorA && sim.powered.lampA && sim.powered.buzzerA &&
          Math.abs(sim.currents.resistorA)>.001 &&
          Math.abs(Math.abs(sim.currents.resistorA)-Math.abs(sim.terminalCurrents.transistorA[0]))<.001 &&
          Math.abs(open.currents.lampA)<.001 && Math.abs(open.currents.buzzerA)<.001;
      } },
    { id: "transistor-sun-beacon", group: "challenge", title: "Sunlight beacon", goal: "Build a fused beacon whose transistor makes the lamp brighter when the light sensor is lit. Set the sensor to light before testing.",
      parts: [piece("battery","battery"),piece("fuseA","fuse","Fuse"),piece("lampA","lamp","Beacon"),piece("transistorA","transistor","Transistor"),piece("resistorA","resistor","Base resistor"),piece("sensorA","photoresistor","Light sensor")],
      hint: "Lamp path: Battery + → Fuse → Beacon → transistor C; E → Battery −. Control path: Battery + → Base resistor → Light sensor → transistor B. Select the sensor and turn its light on.",
      lesson: "In this simplified model, light lowers the sensor's resistance. More base current allows more collector current, brightening the beacon.",
      check: (sim, parts, wires) => {
        const dark=engine.calculate(parts.map(p=>p.id==="sensorA"?{...p,lit:false}:p),wires);
        const lamp=Math.abs(sim.currents.lampA), dim=Math.abs(dark.currents.lampA);
        return parts.find(p=>p.id==="sensorA").lit === true && !parts.find(p=>p.id==="fuseA").blown &&
          sim.powered.transistorA && lamp>.05 && dim>.001 && lamp>dim*1.5 &&
          Math.abs(Math.abs(sim.currents.fuseA)-lamp)<.005 && Math.abs(sim.currents.resistorA)>.001 &&
          Math.abs(Math.abs(sim.currents.resistorA)-Math.abs(sim.terminalCurrents.transistorA[0]))<.001;
      } },
    { id: "transistor-security", group: "challenge", title: "Two-key security alarm", goal: "Build an alarm that sounds only when BOTH the guard switch and door switch are closed. Close both before testing.",
      parts: [piece("battery","battery"),piece("buzzerA","buzzer","Alarm"),piece("top","transistor","Upper transistor"),piece("bottom","transistor","Lower transistor"),piece("guard","switch","Guard switch"),piece("door","switch","Door switch"),piece("rGuard","resistor","Guard resistor"),piece("rDoor","resistor","Door resistor")],
      hint: "Alarm path: Battery + → Alarm → Upper transistor C; Upper E → Lower C; Lower E → Battery −. Guard path: Battery + → Guard switch → Guard resistor → Upper B. Door path: Battery + → Door switch → Door resistor → Lower B. Close both switches.",
      lesson: "Two transistor switches in series form an AND gate: both control signals are needed for the alarm current to flow.",
      check: (sim, parts, wires) => {
        const withOpen=id=>engine.calculate(parts.map(p=>p.id===id?{...p,closed:false}:p),wires);
        return parts.find(p=>p.id==="guard").closed && parts.find(p=>p.id==="door").closed &&
          sim.powered.top && sim.powered.bottom && sim.powered.buzzerA && Math.abs(sim.currents.rGuard)>.001 &&
          Math.abs(sim.currents.rDoor)>.001 &&
          Math.abs(Math.abs(sim.currents.rGuard)-Math.abs(sim.terminalCurrents.top[0]))<.001 &&
          Math.abs(Math.abs(sim.currents.rDoor)-Math.abs(sim.terminalCurrents.bottom[0]))<.001 &&
          Math.abs(withOpen("guard").currents.buzzerA)<.001 &&
          Math.abs(withOpen("door").currents.buzzerA)<.001;
      } },
  ];
  const positions = [[-4,-3.3],[0,-3.3],[4,-3.3],[-4,-1.1],[0,-1.1],[4,-1.1],[-4,1.1],[0,1.1],[4,1.1],[-4,3.3],[0,3.3],[4,3.3]];
  function projectPosition(index, count) {
    if (count === 2) return [[-2.7,0],[2.7,0]][index];
    if (count === 3) return [[-4,0],[0,0],[4,0]][index];
    if (count === 4) return [[-3,-1.5],[3,-1.5],[-3,1.5],[3,1.5]][index];
    return positions[index];
  }
  let state = { project: "first-light", parts: [], wires: [], selected: null, inspected: null, erase: false, sim: null, simError: "" };
  const stars = JSON.parse(window.portalGameProgress.getItem("circuitCityStars"));
  let saved = { completed: projects.filter((project, index) => stars[index] > 0).map(project => project.id), sound: false, playground: null }, storageWarning = "";
  try {
    saved.sound = localStorage.getItem("circuitCitySound") === "on";
  } catch (error) {
    console.warn("Could not read sound preference:", error);
    storageWarning = "The sound preference could not be read on this browser.";
  }
  function persist() {
    try {
      window.portalGameProgress.setItem("circuitCityStars", JSON.stringify(projects.map(project => saved.completed.includes(project.id) ? 1 : 0)));
      localStorage.setItem("circuitCitySound", saved.sound ? "on" : "off");
    }
    catch (error) {
      console.warn("Could not save Circuit City:", error);
      setFeedback("This browser could not save progress. Your current build still works until you close the page.", "bad");
    }
  }
  function savePlayground() {
    if (state.project === "playground") {
      saved.playground = { parts: state.parts.map(p => ({ ...p, closed: p.type === "pushbutton" ? false : p.closed })), wires: state.wires.map(w => [...w]) };
      persist();
    }
  }
  function validPlayground(value) {
    if (!value || !Array.isArray(value.parts) || !Array.isArray(value.wires) || value.parts.length > 12) return false;
    const ids = new Map();
    for (const p of value.parts) {
      if (!p || typeof p.id !== "string" || !/^[a-zA-Z0-9_]+$/.test(p.id) || ids.has(p.id) || !catalog[p.type] ||
        typeof p.label !== "string" || p.label.length > 40 || !Number.isFinite(p.x) || !Number.isFinite(p.z) ||
        Math.abs(p.x) > 6 || Math.abs(p.z) > 4 || typeof p.closed !== "boolean" ||
        (p.resistance !== undefined && ![12, 24, 48, 96].includes(p.resistance)) ||
        (p.lit !== undefined && typeof p.lit !== "boolean") ||
        (p.hot !== undefined && typeof p.hot !== "boolean") ||
        (p.blown !== undefined && typeof p.blown !== "boolean")) return false;
      ids.set(p.id, p);
    }
    if (value.parts.filter(p => p.type === "battery").length > 1 || value.wires.length > 100) return false;
    return value.wires.every(w => Array.isArray(w) && w.length === 2 && w.every(t => {
      if (typeof t !== "string" || !/^[a-zA-Z0-9_]+:[012]$/.test(t)) return false;
      const [id, side] = t.split(":"), part = ids.get(id);
      return !!part && (side !== "2" || part.type === "transistor");
    }) && w[0] !== w[1]);
  }
  let audio, buzzerVoice;
  function beep(frequency = 530) {
    if (!saved.sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error("Web Audio is not supported");
      audio ||= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(soundError);
      const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
      oscillator.type = "triangle";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.035, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .16);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + .17);
    } catch (error) { soundError(error); }
  }
  function soundError(error) {
    console.error("Circuit City audio unavailable:", error);
    setFeedback("Sound is unavailable. Check your browser and device settings.", "bad");
  }
  function syncBuzzer() {
    const active = saved.sound && !document.hidden && !state.sim?.short &&
      state.parts.some(p => p.type === "buzzer" && state.sim?.powered[p.id]);
    if (!active && buzzerVoice) {
      buzzerVoice.oscillator.stop();
      buzzerVoice.oscillator.disconnect();
      buzzerVoice.gain.disconnect();
      buzzerVoice = null;
    } else if (active && audio && !buzzerVoice) {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = "square";
      oscillator.frequency.value = 380;
      gain.gain.value = .012;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      buzzerVoice = { oscillator, gain };
    }
  }
  function soundButton() {
    $("sound").textContent = saved.sound ? "Sound on" : "Sound off";
    $("sound").setAttribute("aria-pressed", String(saved.sound));
  }
  $("sound").addEventListener("click", () => { saved.sound = !saved.sound; soundButton(); persist(); beep(); syncBuzzer(); });
  document.addEventListener("visibilitychange", syncBuzzer);
  window.addEventListener("pagehide", () => {
    if (buzzerVoice) { buzzerVoice.oscillator.stop(); buzzerVoice = null; }
  });
  soundButton();
  function setFeedback(text, kind = "") {
    $("feedback").textContent = state.simError || text;
    $("feedback").className = `hud glass feedback ${state.simError ? "bad" : kind}`;
  }
  function terminalName(id) {
    const [partId, side] = id.split(":"), p = state.parts.find(part => part.id === partId);
    if (!p) return id;
    const terminal = p.type === "transistor" ? ["base B", "collector C", "emitter E"][Number(side)] :
      p.type === "battery" ? (side === "0" ? "−" : "+") :
      ["led", "diode"].includes(p.type) ? (side === "0" ? "anode A" : "cathode K") : (side === "0" ? "left" : "right");
    return `${p.label} ${terminal}`;
  }
  function refreshNavigation() {
    for (const group of ["tutorial", "challenge"]) {
      const container = $(group === "tutorial" ? "tutorials" : "levels");
      container.replaceChildren();
      projects.filter(p => p.group === group).forEach(project => {
        const button = document.createElement("button");
        button.className = "btn small";
        button.textContent = project.title;
        if (saved.completed.includes(project.id)) {
          const star = document.createElement("span"); star.textContent = "★"; button.append(star);
        }
        button.classList.toggle("selected", state.project === project.id);
        button.addEventListener("click", () => { load(project.id); toggleProjects(false); });
        container.append(button);
      });
    }
    const button = document.createElement("button");
    button.className = "btn small";
    button.textContent = "🛠 Open playground";
    button.classList.toggle("selected", state.project === "playground");
    button.addEventListener("click", () => { load("playground"); toggleProjects(false); });
    $("sandbox").replaceChildren(button);
  }
  function load(id) {
    releaseButton();
    savePlayground();
    const project = projects.find(p => p.id === id);
    let invalidPlayground = false;
    state.project = id;
    state.selected = null;
    state.inspected = null;
    setErase(false);
    if (project) {
      state.parts = project.parts.map((p, index) => {
        const [x,z] = projectPosition(index, project.parts.length);
        return { ...p, x, z };
      });
      state.wires = [];
    } else if (validPlayground(saved.playground)) {
      state.parts = saved.playground.parts.map(p => ({ ...p, closed: p.type === "pushbutton" ? false : p.closed }));
      state.wires = saved.playground.wires.map(w => [...w]);
    } else {
      state.parts = [{ ...piece("battery", "battery"), x: positions[0][0], z: positions[0][1] }];
      state.wires = [];
      if (saved.playground) {
        console.warn("Saved playground is invalid; starting a new playground.");
        saved.playground = null;
        invalidPlayground = true;
      }
    }
    $("mode").textContent = project ? (project.group === "tutorial" ? "Tutorial" : "Challenge") : "Playground";
    $("title").textContent = project?.title || "Your circuit playground";
    $("goal").textContent = project?.goal || "Invent a circuit! Add components and connect terminals to explore.";
    $("progress").textContent = project ? `${saved.completed.length} / ${projects.length} complete` : "Free build";
    $("paletteWrap").hidden = true;
    $("paletteButton").hidden = !!project;
    $("hint").hidden = !project;
    $("hintText").hidden = true;
    $("hint").setAttribute("aria-expanded", "false");
    $("hint").textContent = "💡 Hint";
    $("next").hidden = true;
    setFeedback(storageWarning || (invalidPlayground ? "Saved playground could not be loaded. A new board is ready." :
      project ? "Select two blue terminals to connect them. Select a component for its controls." : "Add parts, then select two blue terminals to connect them."),
      storageWarning || invalidPlayground ? "bad" : "");
    refreshNavigation();
    update();
  }
  function chooseTerminal(id) {
    beep(520);
    if (!state.selected) {
      state.selected = id;
      setFeedback(`Selected ${terminalName(id)}. Choose another terminal.`);
    } else if (state.selected === id) {
      state.selected = null;
      setFeedback("Terminal selection cancelled.");
    } else if (state.wires.some(([a,b]) => a === state.selected && b === id || b === state.selected && a === id)) {
      state.selected = null;
      setFeedback("Those terminals are already connected.");
    } else {
      state.wires.push([state.selected, id]);
      state.selected = null;
      update();
      const warning = state.justBlown ? "The fuse blew above 1 A. Fix the circuit, then select the fuse to replace it." :
        state.sim?.short ? "Short circuit! Remove the direct path between the battery terminals." :
        state.sim?.batteryCurrent > 2 ? "High current in this model! Check for a low-resistance path across the battery." : "";
      setFeedback(warning || "Wire connected. Watch the circuit or test your build.", warning ? "bad" : "");
      savePlayground();
      return;
    }
    update();
  }
  function toggleSwitch(id) {
    const part = state.parts.find(p => p.id === id);
    part.closed = !part.closed;
    beep(380);
    update();
    const warning = state.justBlown ? "The fuse blew above 1 A. Fix the circuit, then select the fuse to replace it." :
      state.sim?.short ? "Short circuit! Open the switch or remove the direct path." :
      state.sim?.batteryCurrent > 2 ? "High current in this model! Check for a low-resistance path across the battery." : "";
    setFeedback(warning || `${part.label} ${part.closed ? "closed" : "opened"}.`, warning ? "bad" : "");
    savePlayground();
  }
  function removeWire(index) {
    state.wires.splice(index, 1);
    state.selected = null;
    update();
    setFeedback("Wire removed.");
    savePlayground();
  }
  function addPart(type) {
    if (state.parts.length >= 12) { setFeedback("The board can hold up to 12 components. Remove one to make room."); return; }
    if (type === "battery" && state.parts.some(p => p.type === "battery")) { setFeedback("This model supports one battery at a time."); return; }
    let number = 1;
    while (state.parts.some(p => p.id === `${type}_${number}`)) number++;
    const position = positions.find(([x,z]) => state.parts.every(p => Math.abs(p.x-x) > 2.6 || Math.abs(p.z-z) > 1.3));
    if (!position) { setFeedback("Move some components apart to make room for a new one."); return; }
    const [x,z] = position;
    const part = { ...piece(`${type}_${number}`, type, `${catalog[type].name} ${number}`), x, z };
    state.parts.push(part);
    state.inspected = part.id;
    $("paletteWrap").hidden = true;
    beep(650);
    update();
    setFeedback(`${catalog[type].name} added. Connect its terminals, or drag its label to move it.`);
    savePlayground();
  }
  function removePart(id) {
    const part = state.parts.find(p => p.id === id);
    if (!part || state.project !== "playground") return;
    state.parts = state.parts.filter(p => p.id !== id);
    state.wires = state.wires.filter(w => w.every(t => !t.startsWith(`${id}:`)));
    state.selected = null;
    state.inspected = null;
    update();
    setFeedback(`${part.label} and its connected wires were removed.`);
    savePlayground();
  }
  for (const [type, info] of Object.entries(catalog)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn small";
    button.textContent = `${info.icon} ${info.name}`;
    button.title = info.description;
    button.addEventListener("click", () => addPart(type));
    $("palette").append(button);
  }
  function toggleProjects(open) {
    $("projectMenu").hidden = !open;
    $("projectsButton").setAttribute("aria-expanded", String(open));
    if (open) {
      $("paletteWrap").hidden = true; $("hintText").hidden = true;
      $("hint").setAttribute("aria-expanded", "false"); $("hint").textContent = "💡 Hint";
    }
  }
  $("projectsButton").addEventListener("click", () => toggleProjects($("projectMenu").hidden));
  $("closeProjects").addEventListener("click", () => toggleProjects(false));
  $("paletteButton").addEventListener("click", () => {
    $("paletteWrap").hidden = !$("paletteWrap").hidden;
    toggleProjects(false);
    if (!$("paletteWrap").hidden) { state.inspected = null; $("inspect").hidden = true; $("hintText").hidden = true; }
  });
  $("closePalette").addEventListener("click", () => { $("paletteWrap").hidden = true; });
  function setErase(on) {
    state.erase = on;
    $("erase").classList.toggle("active", on);
    $("erase").setAttribute("aria-pressed", String(on));
  }
  $("erase").addEventListener("click", () => {
    setErase(!state.erase);
    state.selected = null;
    update();
    setFeedback(state.erase ? "Remove mode: select a red wire marker to remove that wire. In playground, select a component to remove it." : "Remove mode off.");
  });
  $("hint").addEventListener("click", () => {
    const project = projects.find(p => p.id === state.project);
    $("hintText").hidden = !$("hintText").hidden;
    if (!$("hintText").hidden) { toggleProjects(false); $("paletteWrap").hidden = true; }
    $("hintText").textContent = project.hint;
    $("hint").setAttribute("aria-expanded", String(!$("hintText").hidden));
    $("hint").textContent = $("hintText").hidden ? "💡 Hint" : "Hide hint";
  });
  $("undo").addEventListener("click", () => {
    if (state.wires.length) removeWire(state.wires.length - 1);
    else setFeedback("There are no wires to undo.");
  });
  $("clear").addEventListener("click", () => {
    state.wires = [];
    state.selected = null;
    update();
    setFeedback("Wires cleared.");
    savePlayground();
  });
  $("test").addEventListener("click", () => {
    if (!state.sim) { setFeedback(state.simError, "bad"); return; }
    if (!state.sim.hasBattery) { setFeedback("Add a battery to power the circuit.", "bad"); return; }
    if (state.sim.short) { setFeedback("Short circuit! Remove the direct path between the battery terminals.", "bad"); beep(180); return; }
    if (state.sim.batteryCurrent > 2) { setFeedback("High current in this model! Check for a low-resistance path across the battery.", "bad"); beep(180); return; }
    const project = projects.find(p => p.id === state.project);
    if (!project) {
      setFeedback(`Battery current: about ${state.sim.batteryCurrent.toFixed(2)} A. Select a component to see its reading.`);
      return;
    }
    let passed;
    try { passed=project.check(state.sim, state.parts, state.wires); }
    catch (error) {
      console.error("Mission check could not calculate an alternative state:", error);
      setFeedback(`Could not check the circuit: ${error.message}. Adjust the wiring and try again.`, "bad");
      return;
    }
    if (passed) {
      if (!saved.completed.includes(project.id)) saved.completed.push(project.id);
      persist();
      refreshNavigation();
      $("progress").textContent = `${saved.completed.length} / ${projects.length} complete`;
      $("next").hidden = projects.indexOf(project) === projects.length - 1;
      setFeedback(`★ Complete! ${project.lesson}`, "good");
      beep(760);
    } else {
      setFeedback("Not quite yet. Check the goal and your connections, or show the hint.", "bad");
      beep(220);
    }
  });
  $("next").addEventListener("click", () => {
    const index = projects.findIndex(p => p.id === state.project);
    if (index >= 0 && index < projects.length - 1) load(projects[index + 1].id);
  });

  const canvas = $("scene"), scene = new THREE.Scene();
  scene.background = new THREE.Color("#9ed6e7");
  scene.fog = new THREE.Fog("#9ed6e7", 35, 75);
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
  camera.position.set(0, 15, 17);
  camera.lookAt(0, 0, 0);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch (error) {
    console.error("3D graphics unavailable:", error);
    $("graphicsError").hidden = false;
    $("graphicsError").textContent = "3D graphics could not start. Use a browser with WebGL enabled.";
  }
  scene.add(new THREE.HemisphereLight(0xe4f8ff, 0x779171, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-5, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: .5, far: 40 });
  sun.shadow.bias = -.0005;
  scene.add(sun);
  const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...options });
  const mats = { board: mat("#347d75"), edge: mat("#193f50", { metalness: .25 }), pad: mat("#e8d2a3"), metal: mat("#c6d6d4", { metalness: .55 }),
    dark: mat("#214c5a"), blue: mat("#3b82a5"), gold: mat("#ffbd4f"), black: mat("#293c42"), red: mat("#d75748"),
    white: mat("#f7f6df"), orange: mat("#e98c33"),
    grass: mat("#71a977"), road: mat("#667b78"), copper: mat("#d9ac68", { metalness: .45 }), leaf: mat("#429d76"),
    windowOff: mat("#61858a"), windowOn: mat("#ffe582", { emissive: "#c5861b", emissiveIntensity: .8 }),
    lampOff: mat("#c8e6e1", { roughness: .25 }), lampOn: mat("#ffe486", { emissive: "#d28d15", emissiveIntensity: .9, roughness: .25 }),
    ledOff: mat("#bb4336"), ledOn: mat("#ff8e72", { emissive: "#f34725", emissiveIntensity: 1 }) };
  const lampLevels=Array.from({length:11},(_,i)=>mat(
    new THREE.Color("#c8e6e1").lerp(new THREE.Color("#ffe486"),i/10),
    { emissive:"#d28d15", emissiveIntensity:i*.09, roughness:.25 }));
  function lampBrightness(p) {
    return state.sim && !state.sim.short ? Math.min(1, Math.abs(state.sim.currents[p.id] || 0)/.5) : 0;
  }
  function box(group, w, h, d, material, x=0, y=0, z=0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
    mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
  }
  function cylinder(group, radius, height, material, x=0, y=0, z=0, rotation=0) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,16),material);
    mesh.position.set(x,y,z); mesh.rotation.z = rotation; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
  }
  box(scene, 80, .2, 80, mats.grass, 0,-1.25,0);
  box(scene, 42, .04, 2.4, mats.road, 0,-1.12,-9.6);
  for (let x=-19;x<=19;x+=3) box(scene,1,.02,.08,mats.pad,x,-1.08,-9.6);
  box(scene, 15, .55, 10.6, mats.dark, 0,-.8,0);
  box(scene, 14.5, .5, 10.1, mats.edge, 0,-.45,0);
  box(scene, 14.15, .16, 9.75, mats.board, 0,-.13,0);
  for (const x of [-6.9,6.9]) for (const z of [-4.7,4.7]) {
    cylinder(scene,.13,.05,mats.metal,x,-.01,z);
    box(scene,.15,.025,.025,mats.dark,x,.02,z);
  }
  for (let z=-4;z<=4;z+=2) {
    box(scene,13,.012,.025,mats.copper,0,-.035,z);
  }
  for (let x=-6;x<=6;x+=1) for (let z=-4;z<=4;z+=1) {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.025, 8), mats.pad);
    dot.rotation.x = -Math.PI/2; dot.position.set(x,-.035,z); scene.add(dot);
  }
  const city = new THREE.Group();
  const cityWindows = [];
  scene.add(city);
  for (let i=0;i<15;i++) {
    const x=-18+i*2.55, height=1.6+(i%4)*.8, z=-12.3-(i%3)*.65;
    box(city,1.9,height,1.7,[mats.blue,mats.dark,mats.pad,mats.red][i%4],x,height/2-1.1,z);
    box(city,2,.14,1.8,mats.edge,x,height-1.02,z);
    for(let row=0;row<Math.floor(height/ .75);row++) for(let col=0;col<3;col++)
      cityWindows.push(box(city,.25,.3,.04,mats.windowOff,x-.52+col*.52,-.65+row*.65,z+.87));
  }
  for (const x of [-16,-11,11,16]) {
    cylinder(city,.12,1.3,mats.copper,x,-.45,-7.3);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(.8,1),mats.leaf);
    crown.position.set(x,.5,-7.3); crown.castShadow=true; city.add(crown);
  }
  const partLayer = new THREE.Group(), wireLayer = new THREE.Group();
  scene.add(partLayer, wireLayer);
  const groups = new Map(), labelNodes = [], wireNodes = [];
  function terminalOffset(part, side) {
    if (part.type === "transistor") return [[-1,.42,0],[0,.42,-.65],[1,.42,0]][Number(side)];
    return [side === "0" || side === 0 ? -1 : 1,.42,0];
  }
  function disposeGroup(group) {
    group.traverse(object => { if (object.isMesh) object.geometry.dispose(); });
    group.clear();
  }
  function model(p) {
    const group = new THREE.Group();
    group.userData.partId = p.id;
    group.position.set(p.x,0,p.z);
    box(group,2.5,.2,p.type === "transistor" ? 1.9 : 1.15,mats.pad,0,.1,0);
    const terminalCount=p.type === "transistor" ? 3 : 2;
    for (let side=0;side<terminalCount;side++) {
      const [x,,z]=terminalOffset(p,side); cylinder(group,.15,.22,mats.metal,x,.27,z);
    }
    const active = !!state.sim?.powered[p.id] && !state.sim?.short;
    if (p.type === "battery") {
      box(group,1.3,.65,.76,mats.dark,0,.53,0); box(group,.15,.65,.76,mats.red,.58,.53,0);
      cylinder(group,.13,.09,mats.gold,-.28,.9,0); cylinder(group,.13,.09,mats.gold,.28,.9,0);
    } else if (p.type === "lamp") {
      cylinder(group,.35,.28,mats.metal,0,.38,0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.48,20,16),lampLevels[Math.round(lampBrightness(p)*10)]);
      bulb.position.y=.92; bulb.castShadow=true; group.add(bulb);
    } else if (p.type === "switch") {
      box(group,1.35,.2,.48,mats.dark,0,.37,0);
      const lever = box(group,1,.12,.16,mats.gold,0,.55,0);
      lever.rotation.z = p.closed ? 0 : .45;
    } else if (p.type === "transistor") {
      box(group,.9,.72,.55,mats.black,0,.62,.1);
      box(group,.68,.035,.25,active ? mats.gold : mats.blue,0,1,.1);
      for (const [x,,z] of [terminalOffset(p,0),terminalOffset(p,1),terminalOffset(p,2)]) {
        box(group,.07,.07,Math.abs(z)+.25,mats.metal,x,.32,z/2);
        if (x !== 0) box(group,.52,.07,.07,mats.metal,x/2,.32,0);
      }
    } else if (p.type === "pushbutton") {
      box(group,1.05,.3,.7,mats.dark,0,.4,0);
      cylinder(group,.28,p.closed ? .12 : .24,mats.red,0,p.closed ? .61 : .67,0);
    } else if (p.type === "variable_resistor") {
      box(group,1.05,.4,.7,mats.blue,0,.48,0);
      cylinder(group,.3,.2,mats.gold,0,.77,0);
      box(group,.04,.03,.35,mats.dark,0,.89,0);
    } else if (p.type === "photoresistor" || p.type === "thermistor") {
      cylinder(group,.38,.28,p.type === "photoresistor" ? mats.gold : mats.red,0,.47,0);
      cylinder(group,.28,.05,p.type === "photoresistor" && p.lit ? mats.lampOn : mats.dark,0,.64,0);
      box(group,.5,.035,.035,mats.white,0,.68,0);
    } else if (p.type === "fuse") {
      cylinder(group,.2,1.15,p.blown ? mats.black : mats.lampOff,0,.53,0,Math.PI/2);
      cylinder(group,.22,.16,mats.metal,-.48,.53,0,Math.PI/2);
      cylinder(group,.22,.16,mats.metal,.48,.53,0,Math.PI/2);
      box(group,p.blown ? .2 : .8,.04,.04,p.blown ? mats.red : mats.gold,0,.53,.2);
    } else if (p.type === "resistor" || p.type === "diode") {
      cylinder(group,.28,1.15,p.type === "resistor" ? mats.orange : mats.black,0,.55,0,Math.PI/2);
      cylinder(group,.29,.12,p.type === "resistor" ? mats.red : mats.white,.32,.55,0,Math.PI/2);
    } else if (p.type === "led") {
      cylinder(group,.27,.25,mats.metal,0,.4,0);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(.36,16,12),active ? mats.ledOn : mats.ledOff);
      lens.position.y=.75; lens.castShadow=true; group.add(lens);
    } else if (p.type === "motor") {
      cylinder(group,.42,.8,mats.blue,0,.66,0,Math.PI/2);
      const rotor = new THREE.Group(); rotor.position.set(.56,.66,0);
      box(rotor,.09,.75,.16,mats.gold); box(rotor,.09,.16,.75,mats.gold); group.add(rotor);
      group.userData.rotor = rotor;
    } else if (p.type === "buzzer") {
      cylinder(group,.42,.5,mats.dark,0,.55,0); cylinder(group,.31,.05,active ? mats.gold : mats.black,0,.83,0);
    } else {
      box(group,1.15,.62,.75,mats.blue,0,.53,0);
      box(group,.77,.30,.03,mats.white,0,.62,.39);
      cylinder(group,.1,.08,mats.gold,.36,.91,.2);
    }
    return group;
  }
  function drawWires() {
    disposeGroup(wireLayer);
    wireNodes.forEach(item => item.element.remove());
    wireNodes.length = 0;
    state.wires.forEach(([a,b],index) => {
      const [idA,sideA]=a.split(":"), [idB,sideB]=b.split(":");
      const pa=state.parts.find(p=>p.id===idA), pb=state.parts.find(p=>p.id===idB);
      const [ax,ay,az]=terminalOffset(pa,sideA), [bx,by,bz]=terminalOffset(pb,sideB);
      const start=new THREE.Vector3(pa.x+ax,ay,pa.z+az);
      const end=new THREE.Vector3(pb.x+bx,by,pb.z+bz);
      const curve=new THREE.CatmullRomCurve3([start,start.clone().lerp(end,.33).add(new THREE.Vector3(0,.35,0)),start.clone().lerp(end,.67).add(new THREE.Vector3(0,.35,0)),end]);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve,24,.065,8,false),mats.orange);
      wire.userData.wireIndex = index; wireLayer.add(wire);
      if (state.erase) {
        const button=document.createElement("button");
        button.type="button"; button.className="wire-target"; button.textContent="×";
        button.setAttribute("aria-label",`Remove wire ${terminalName(a)} to ${terminalName(b)}`);
        button.addEventListener("click",()=>removeWire(index));
        $("labels").append(button);
        wireNodes.push({element:button,position:curve.getPoint(.5)});
      }
    });
  }
  function createLabels(p) {
    const label = document.createElement("button");
    label.type = "button";
    label.className = `part-label${state.project === "playground" ? " movable" : ""}`;
    label.classList.toggle("selected",state.inspected === p.id);
    label.textContent = p.type === "switch" ? `${p.label} · ${p.closed ? "closed" : "open"}` : p.label;
    label.setAttribute("aria-label", `${p.label}; select for controls${state.project === "playground" ? ", or drag to move" : ""}`);
    label.title = state.project === "playground" ? "Select for controls or drag to move" : catalog[p.type].description;
    label.dataset.focus=`part-${p.id}`;
    labelNodes.push({ element: label, part: p, offset: [0,.65,p.type === "transistor" ? 1.25 : .95] });
    label.addEventListener("pointerdown", event => startDrag(event,p,label));
    label.addEventListener("click", event => {
      if (event.detail === 0) selectPart(p.id);
    });
    $("labels").append(label);
    for (let side=0;side<(p.type === "transistor" ? 3 : 2);side++) {
      const button = document.createElement("button"), id = `${p.id}:${side}`;
      button.type="button"; button.className="terminal"; button.classList.toggle("chosen",state.selected===id);
      button.dataset.focus=`terminal-${id}`;
      button.textContent=p.type==="transistor"?["B","C","E"][side]:p.type==="battery"?(side===0?"−":"+"):(["led","diode"].includes(p.type)?(side===0?"A":"K"):"");
      button.setAttribute("aria-label",`Connect ${terminalName(id)}`);
      button.addEventListener("click",()=>{ if (!state.erase) chooseTerminal(id); else setFeedback("Choose a red wire marker, or a component in the playground."); });
      labelNodes.push({element:button,part:p,offset:terminalOffset(p,side)});
      $("labels").append(button);
    }
  }
  const dragRay = new THREE.Raycaster(), dragPoint = new THREE.Vector2(), dragPlane = new THREE.Plane(new THREE.Vector3(0,1,0),0), intersection = new THREE.Vector3();
  function startDrag(event,p,label) {
    if (event.button !== 0) return;
    const startX=event.clientX, startY=event.clientY;
    const rect=canvas.getBoundingClientRect();
    dragPoint.set((startX-rect.left)/rect.width*2-1,-(startY-rect.top)/rect.height*2+1);
    dragRay.setFromCamera(dragPoint,camera);
    const start = dragRay.ray.intersectPlane(dragPlane,intersection) ? intersection.clone() : null;
    const originalX=p.x, originalZ=p.z;
    let moved=false;
    label.setPointerCapture(event.pointerId);
    function move(e) {
      if (state.project !== "playground") return;
      if (Math.hypot(e.clientX-startX,e.clientY-startY)>5) moved=true;
      if (!moved) return;
      const rect=canvas.getBoundingClientRect();
      dragPoint.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
      dragRay.setFromCamera(dragPoint,camera);
      if (start && dragRay.ray.intersectPlane(dragPlane,intersection)) {
        p.x=Math.max(-5.4,Math.min(5.4,originalX+intersection.x-start.x));
        p.z=Math.max(-3.8,Math.min(3.8,originalZ+intersection.z-start.z));
        groups.get(p.id).position.set(p.x,0,p.z);
        drawWires();
      }
    }
    function finish() {
      label.removeEventListener("pointermove",move);
      label.removeEventListener("pointerup",finish);
      label.removeEventListener("pointercancel",finish);
      if (moved) { savePlayground(); setFeedback(`${p.label} moved.`); }
      else selectPart(p.id);
    }
    label.addEventListener("pointermove",move);
    label.addEventListener("pointerup",finish);
    label.addEventListener("pointercancel",finish);
  }
  function showLabels() {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    for (const item of labelNodes) {
      const vector=new THREE.Vector3(item.part.x+item.offset[0],item.offset[1],item.part.z+item.offset[2]).project(camera);
      item.element.style.left=`${(vector.x*.5+.5)*width}px`;
      item.element.style.top=`${(-vector.y*.5+.5)*height}px`;
      item.element.hidden=vector.z>1;
    }
    for (const item of wireNodes) {
      const vector=item.position.clone().project(camera);
      item.element.style.left=`${(vector.x*.5+.5)*width}px`;
      item.element.style.top=`${(-vector.y*.5+.5)*height}px`;
      item.element.hidden=vector.z>1;
    }
  }
  function drawParts() {
    disposeGroup(partLayer);
    groups.clear(); labelNodes.length=0; $("labels").replaceChildren();
    for (const p of state.parts) {
      const group=model(p); groups.set(p.id,group); partLayer.add(group); createLabels(p);
    }
    drawWires();
    showLabels();
  }
  function selectPart(id) {
    if (state.erase) {
      if (state.project === "playground") removePart(id);
      else setFeedback("Mission components cannot be removed. Select a red wire marker instead.");
      return;
    }
    state.inspected = id;
    $("paletteWrap").hidden = true;
    toggleProjects(false);
    update();
  }
  let heldButton = null;
  function releaseButton() {
    if (!heldButton) return;
    const part = state.parts.find(p => p.id === heldButton);
    heldButton = null;
    if (part && part.closed) {
      part.closed = false;
      update();
      setFeedback(`${part.label} released; the path is open.`);
      savePlayground();
    }
  }
  window.addEventListener("pointerup", releaseButton);
  window.addEventListener("pointercancel", releaseButton);
  window.addEventListener("keyup", event => { if (event.key === " " || event.key === "Enter") releaseButton(); });
  window.addEventListener("blur", releaseButton);
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseButton(); });
  function updateInspector() {
    const panel=$("inspect"), p=state.parts.find(part => part.id===state.inspected);
    panel.replaceChildren();
    panel.hidden=!p;
    if (!p) return;
    const close=document.createElement("button"); close.type="button"; close.className="btn small close";
    close.textContent="✕"; close.setAttribute("aria-label","Close component controls");
    close.addEventListener("click",()=>{ state.inspected=null; panel.hidden=true; }); panel.append(close);
    const title=document.createElement("h2"); title.textContent=`${catalog[p.type].icon} ${p.label}`; panel.append(title);
    const description=document.createElement("p"); description.textContent=catalog[p.type].description; panel.append(description);
    const reading=document.createElement("p"); reading.className="reading";
    const v=state.sim?.volts[p.id], current=state.sim?.currents[p.id];
    reading.textContent=!state.sim ? "Readings unavailable" : state.sim.short ? "Short circuit" : p.type==="battery" ? "6.0 V source" :
      `${Math.abs(v ?? 0).toFixed(2)} V · ${Math.abs(current ?? 0).toFixed(2)} A`;
    if (p.type === "transistor" && state.sim && !state.sim.short) {
      const [ib,ic]=state.sim.terminalCurrents[p.id], [vbe,vce]=state.sim.terminalVolts[p.id];
      reading.textContent=`Base: ${(ib*1000).toFixed(1)} mA · Collector: ${(ic*1000).toFixed(1)} mA · VBE: ${vbe.toFixed(2)} V · VCE: ${vce.toFixed(2)} V`;
    }
    if (p.type === "lamp" && state.sim && !state.sim.short) reading.textContent += ` · ${Math.round(lampBrightness(p)*100)}% brightness`;
    if (p.type === "fuse") reading.textContent += p.blown ? " · blown" : " · intact";
    panel.append(reading);
    const actions=document.createElement("div"); actions.className="actions"; panel.append(actions);
    function action(text, key, handler) {
      const button=document.createElement("button"); button.type="button"; button.className="btn small";
      button.textContent=text; button.dataset.focus=`control-${p.id}-${key}`;
      if (handler) button.addEventListener("click",handler);
      actions.append(button); return button;
    }
    function changed(message) {
      update();
      setFeedback(state.justBlown ? "The fuse blew above 1 A. Fix the circuit, then select the fuse to replace it." : message, state.justBlown ? "bad" : "");
      savePlayground();
    }
    if (p.type==="switch") action(p.closed?"Open switch":"Close switch","switch",()=>toggleSwitch(p.id));
    if (p.type==="variable_resistor") {
      action(`Resistance: ${p.resistance ?? 24} Ω`, "resistance", () => {
        const values=[12,24,48,96]; p.resistance=values[(values.indexOf(p.resistance ?? 24)+1)%values.length];
        changed(`${p.label}: ${p.resistance} Ω.`);
      });
    }
    if (p.type==="photoresistor" || p.type==="thermistor") {
      const prop=p.type==="photoresistor"?"lit":"hot";
      action(p[prop] ? (prop==="lit"?"Light: on":"Temperature: hot") : (prop==="lit"?"Light: off":"Temperature: cold"),"sensor",()=>{
        p[prop]=!p[prop]; changed(`${p.label} changed to ${p[prop] ? (prop==="lit"?"light":"hot") : (prop==="lit"?"dark":"cold")}.`);
      });
    }
    if (p.type==="fuse" && p.blown) action("Replace fuse","replace",()=>{ p.blown=false; changed("Fuse replaced."); });
    if (p.type==="pushbutton") {
      const button=action(p.closed?"Held closed":"Hold to close","hold");
      const press=event=>{
        event.preventDefault();
        if (heldButton || (event.type==="keydown" && event.repeat)) return;
        heldButton=p.id; p.closed=true; changed(`${p.label} held closed.`);
      };
      button.addEventListener("pointerdown",press);
      button.addEventListener("keydown",event=>{ if (event.key===" " || event.key==="Enter") press(event); });
    }
    if (state.project==="playground") {
      for (const [arrow,dx,dz,direction] of [["←",-0.5,0,"left"],["→",0.5,0,"right"],["↑",0,-0.5,"back"],["↓",0,0.5,"forward"]]) {
        const move=action(arrow,`move-${direction}`,()=>{
          p.x=Math.max(-5.4,Math.min(5.4,p.x+dx)); p.z=Math.max(-3.8,Math.min(3.8,p.z+dz));
          update(); setFeedback(`${p.label} moved ${direction}.`); savePlayground();
        });
        move.setAttribute("aria-label",`Move ${p.label} ${direction}`);
      }
      action("Remove part","remove",()=>removePart(p.id));
    }
  }
  function update() {
    const focused=document.activeElement?.dataset?.focus;
    state.simError = "";
    state.justBlown = false;
    try {
      state.sim=engine.calculate(state.parts,state.wires);
      if (!state.sim.short) {
        for (const part of state.parts) {
          if (part.type === "fuse" && !part.blown && Math.abs(state.sim.currents[part.id]) > engine.FUSE_RATING) {
            part.blown=true; state.justBlown=true;
          }
        }
        if (state.justBlown) state.sim=engine.calculate(state.parts,state.wires);
      }
    } catch (error) {
      console.error("Circuit could not be calculated:", error);
      state.sim=null;
      state.simError=`Circuit could not be calculated: ${error.message}. Remove or change a wire to try again.`;
      setFeedback(state.simError, "bad");
    }
    const cityLit=state.sim && !state.sim.short && state.parts.some(p => ["lamp","led"].includes(p.type) && state.sim.powered[p.id]);
    cityWindows.forEach(window => { window.material=cityLit ? mats.windowOn : mats.windowOff; });
    drawParts();
    updateInspector();
    syncBuzzer();
    if (focused) document.querySelector(`[data-focus="${focused}"]`)?.focus();
  }
  let cameraView=0;
  function resize() {
    if (!renderer) return;
    const rect=canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    camera.aspect=rect.width/rect.height;
    camera.fov=camera.aspect < 1.2 ?
      Math.min(70, 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) * Math.max(1, .78 / camera.aspect)) * 180 / Math.PI) : 30;
    const distance=camera.aspect < 1 ? 11 : 17;
    const angle=[0,.32,-.32][cameraView];
    camera.position.set(Math.sin(angle)*distance, camera.aspect < 1 ? 31 : 15, Math.cos(angle)*distance);
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix(); renderer.setSize(rect.width,rect.height,false); showLabels();
  }
  $("cameraButton").addEventListener("click",()=>{ cameraView=(cameraView+1)%3; resize(); });
  canvas.addEventListener("pointerup",event=>{
    if (event.button !== 0) return;
    const rect=canvas.getBoundingClientRect();
    dragPoint.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    dragRay.setFromCamera(dragPoint,camera);
    const hits=dragRay.intersectObjects(partLayer.children,true);
    if (hits.length) {
      let object=hits[0].object;
      while (object && !object.userData.partId) object=object.parent;
      if (object) selectPart(object.userData.partId);
    }
  });
  window.addEventListener("resize",resize);
  resize();
  let toolsHeight=0;
  function frame() {
    requestAnimationFrame(frame);
    const height=document.querySelector(".tools").offsetHeight;
    if (height !== toolsHeight) { toolsHeight=height; $("board").style.setProperty("--tools-height",`${height}px`); }
    for (const p of state.parts) {
      const rotor=groups.get(p.id)?.userData.rotor;
      if (rotor && state.sim?.powered[p.id]) rotor.rotation.x += .07;
    }
    if (renderer) renderer.render(scene,camera);
    showLabels();
  }
  requestAnimationFrame(frame);
  load("first-light");
})();
