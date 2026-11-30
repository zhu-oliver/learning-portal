/*
 * CircuitEngine - standalone DC solver for Circuit City (classic script).
 * Exposes window.CircuitEngine.calculate(parts, wires).
 *
 * Approximations (educational, not SPICE):
 *  - Single ideal 6 V battery, no internal resistance. Terminal :0 is negative, :1 positive.
 *  - Wires are ideal (merged into one node). If wires and/or closed switches join the battery
 *    terminals the result is flagged short and no other readings are produced (all zero),
 *    because an ideal short has no finite solution.
 *  - Closed switches are modelled as 1 milliohm so their current can be reported; open = no path.
 *  - Pushbutton: identical to a switch (closed = true only while the player holds it). A closed
 *    pushbutton is ideal for short detection, exactly like a closed switch.
 *  - Variable resistor: fixed linear resistance chosen from 12, 24, 48 or 96 ohm (default 24).
 *    No wiper/third terminal; it is simply a two-terminal resistor with a selectable value.
 *  - Photoresistor (LDR): two discrete states, 24 ohm when lit, 96 ohm when dark (default dark).
 *    Real LDRs vary continuously over orders of magnitude; this is a game-friendly two-step model.
 *  - Thermistor: two discrete states, 24 ohm when hot, 96 ohm when cold (default cold), i.e. an
 *    NTC-like behaviour with no self-heating, no temperature curve and no time dependence.
 *  - Fuse: 0.1 ohm when intact, open circuit when blown (default intact). The engine never trips
 *    the fuse itself: it only reports the fuse current. The caller decides to set blown = true
 *    (e.g. when |current| > FUSE_RATING = 1 A) and recalculates. Because an intact fuse is a
 *    real 0.1 ohm resistance it is NOT treated as an ideal short path: battery + fuse alone gives
 *    60 A through the fuse instead of short = true. A blown fuse reports the gap voltage like an
 *    open switch.
 *  - Linear parts: lamp 12, resistor 24, motor 18, buzzer 30, ammeter 1 ohm, voltmeter 10 Mohm.
 *  - Optional part properties (omitted = documented default, invalid value = thrown error):
 *      switch/pushbutton.closed: boolean (default false)
 *      variable_resistor.resistance: 12 | 24 | 48 | 96 (default 24)
 *      photoresistor.lit, thermistor.hot, fuse.blown: boolean (default false)
 *    Properties not relevant to a part's type are ignored (except "closed", which must always be
 *    boolean when present, as before).
 *  - LED / diode: piecewise-linear, anode = :0 (left), cathode = :1 (right).
 *    On: Vf threshold + series resistance (LED 2.0 V + 20 ohm, diode 0.7 V + 1 ohm);
 *    A 1 Gohm leak is always present; on/off states are searched until self-consistent (see below).
 *  - Parts not electrically connected to the battery report 0 V / 0 A (no invented readings).
 *  - NPN transistor: :0 = base B, :1 = collector C, :2 = emitter E (not interchangeable).
 *    Forward base current F = max(0, (V_BE - 0.7 V) / 1 ohm).
 *    I_B = F + V_BE / 1 Gohm; I_C = min(5*F, max(0, V_CE) / 1 ohm)
 *    + V_CE / 1 Gohm; I_E = -I_B-I_C. The tiny BE/CE leaks anchor dangling terminals,
 *    not voltage sources. Only forward base current controls the collector, and the output
 *    draws energy from C to E, never generates it. Reversed CE blocks apart from leakage.
 *    Gain 5 is deliberately low for visible sensor effects; BE series resistance and CE
 *    saturation resistance are educational approximations, not a real transistor curve.
 *    There is no BC junction, reverse amplification, breakdown, charge storage or heating.
 *    Scalar volts[id] = V_CE, currents[id] = I_C, powered[id] = forward I_C >= 1 mA.
 *    Transistor circuits additionally return terminalCurrents[id] = [I_B,I_C,I_E] signed
 *    INTO the transistor, and terminalVolts[id] = [V_BE,V_CE], for transistor ids only.
 *    Circuits without transistors retain their exact previous result shape and solver.
 *    Transistor circuits support at most 12 parts (including battery), using simultaneous
 *    piecewise-linear operating points and bounded exhaustive state search on cycles.
 *    A result is checked against the actual device laws and circuit KCL. Search exceeding
 *    65536 states throws, never returns an unverified state. Multiple DC operating points
 *    (positive feedback) are possible: one deterministic valid point is returned, not a
 *    transient/latch-history prediction. Unsupported size or failed search throws clearly.
 *  - "powered" = load carries >= 1 mA (LED/diode: forward direction only). Loads are lamp,
 *    resistor, led, diode, motor, buzzer, variable_resistor, photoresistor, thermistor and fuse
 *    (a blown fuse is never powered). Switches, pushbuttons and meters have no powered entry.
 */
(function (global) {
  'use strict';

  var BATTERY_VOLTS = 6;
  var POWER_THRESHOLD = 0.001;
  var SWITCH_RESISTANCE = 0.001;
  var DIODE_OFF_CONDUCTANCE = 1e-9;
  var DIODE_TOL = 1e-9;
  var FAST_DIODE_ITERATIONS = 25;
  var MAX_DIODE_ITERATIONS = 10000;
  var FUSE_RESISTANCE = 0.1;
  var FUSE_RATING = 1;
  var VARIABLE_RESISTOR_VALUES = [12, 24, 48, 96];
  var VARIABLE_RESISTOR_DEFAULT = 24;
  var SENSOR_LOW = 24, SENSOR_HIGH = 96;
  var TRANSISTOR = { vf: 0.7, rb: 1, beta: 5, rce: 1 };
  var MAX_TRANSISTOR_PARTS = 12, MAX_TRANSISTOR_STATES = 65536;
  var RESISTANCE = { lamp: 12, resistor: 24, motor: 18, buzzer: 30, ammeter: 1, voltmeter: 1e7 };
  var DIODE = { led: { vf: 2.0, r: 20 }, diode: { vf: 0.7, r: 1 } };
  var TYPES = ['battery', 'switch', 'lamp', 'resistor', 'led', 'diode', 'motor', 'buzzer', 'voltmeter', 'ammeter',
    'variable_resistor', 'photoresistor', 'thermistor', 'pushbutton', 'fuse', 'transistor'];
  var LOADS = { lamp: 1, resistor: 1, led: 1, diode: 1, motor: 1, buzzer: 1,
    variable_resistor: 1, photoresistor: 1, thermistor: 1, fuse: 1, transistor: 1 };
  var BOOL_PROP = { photoresistor: 'lit', thermistor: 'hot', fuse: 'blown' };

  function isSwitch(p) { return p.type === 'switch' || p.type === 'pushbutton'; }
  // Parts that currently provide no conduction path at all.
  function isOpen(p) { return (isSwitch(p) && !p.closed) || (p.type === 'fuse' && p.blown); }

  // Resistance (ohm) of a linear, non-switch part, after validation.
  function resistanceOf(p) {
    if (p.type === 'variable_resistor') return p.resistance === undefined ? VARIABLE_RESISTOR_DEFAULT : p.resistance;
    if (p.type === 'photoresistor') return p.lit ? SENSOR_LOW : SENSOR_HIGH;
    if (p.type === 'thermistor') return p.hot ? SENSOR_LOW : SENSOR_HIGH;
    if (p.type === 'fuse') return FUSE_RESISTANCE;
    return RESISTANCE[p.type];
  }

  function fail(msg) { throw new Error('CircuitEngine: ' + msg); }

  function validate(parts, wires) {
    if (!Array.isArray(parts)) fail('parts must be an array');
    if (!Array.isArray(wires)) fail('wires must be an array');
    var byId = Object.create(null);
    var batteries = 0;
    parts.forEach(function (p, i) {
      if (!p || typeof p !== 'object') fail('part #' + i + ' is not an object');
      if (typeof p.id !== 'string' || p.id === '' || p.id.indexOf(':') !== -1) fail('part #' + i + ' needs a non-empty string id without ":"');
      if (byId[p.id]) fail('duplicate part id "' + p.id + '"');
      if (TYPES.indexOf(p.type) === -1) fail('part "' + p.id + '" has unknown type "' + p.type + '"');
      if (p.closed !== undefined && typeof p.closed !== 'boolean') fail('part "' + p.id + '" closed must be boolean');
      var bp = BOOL_PROP[p.type];
      if (bp && p[bp] !== undefined && typeof p[bp] !== 'boolean') fail('part "' + p.id + '" ' + bp + ' must be boolean');
      if (p.type === 'variable_resistor' && p.resistance !== undefined && VARIABLE_RESISTOR_VALUES.indexOf(p.resistance) === -1) {
        fail('part "' + p.id + '" resistance must be one of ' + VARIABLE_RESISTOR_VALUES.join(', ') + ' ohm');
      }
      if (p.type === 'battery') batteries++;
      byId[p.id] = p;
    });
    if (batteries > 1) fail('only one battery is supported (found ' + batteries + ')');
    wires.forEach(function (w, i) {
      if (!Array.isArray(w) || w.length !== 2) fail('wire #' + i + ' must be [terminalId, terminalId]');
      w.forEach(function (t) {
        var m = typeof t === 'string' && /^(.+):([012])$/.exec(t);
        if (!m) fail('wire #' + i + ' has invalid terminal "' + t + '"');
        if (!byId[m[1]]) fail('wire #' + i + ' references unknown part "' + m[1] + '"');
        if (m[2] === '2' && byId[m[1]].type !== 'transistor') fail('wire #' + i + ' has invalid terminal "' + t + '" (only transistors have :2)');
      });
    });
  }

  function UnionFind() { this.p = Object.create(null); }
  UnionFind.prototype.find = function (x) {
    if (this.p[x] === undefined) this.p[x] = x;
    while (this.p[x] !== x) { this.p[x] = this.p[this.p[x]]; x = this.p[x]; }
    return x;
  };
  UnionFind.prototype.union = function (a, b) { this.p[this.find(a)] = this.find(b); };

  // Gaussian elimination with partial pivoting; A is n x n, b length n.
  function solveLinear(A, b) {
    var n = b.length, i, j, k;
    for (k = 0; k < n; k++) {
      var piv = k;
      for (i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[piv][k])) piv = i;
      if (Math.abs(A[piv][k]) < 1e-18) fail('singular circuit matrix');
      var tmp = A[k]; A[k] = A[piv]; A[piv] = tmp;
      var tb = b[k]; b[k] = b[piv]; b[piv] = tb;
      for (i = k + 1; i < n; i++) {
        var f = A[i][k] / A[k][k];
        if (f === 0) continue;
        for (j = k; j < n; j++) A[i][j] -= f * A[k][j];
        b[i] -= f * b[k];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  function calculateTransistors(parts, wires) {
    if (parts.length > MAX_TRANSISTOR_PARTS) fail('transistor circuits support at most 12 components, including the battery');
    var result = { short: false, hasBattery: false, volts: {}, currents: {}, powered: {},
      batteryCurrent: 0, terminalCurrents: {}, terminalVolts: {} };
    parts.forEach(function (p) {
      result.volts[p.id] = result.currents[p.id] = 0;
      if (LOADS[p.type]) result.powered[p.id] = false;
      if (p.type === 'transistor') {
        result.terminalCurrents[p.id] = [0, 0, 0];
        result.terminalVolts[p.id] = [0, 0];
      }
    });
    var battery = parts.filter(function (p) { return p.type === 'battery'; })[0];
    if (!battery) return result;
    result.hasBattery = true;
    var nodes = new UnionFind(), ideal = new UnionFind();
    function terminalCount(p) { return p.type === 'transistor' ? 3 : 2; }
    parts.forEach(function (p) {
      for (var t = 0; t < terminalCount(p); t++) nodes.find(p.id + ':' + t);
    });
    wires.forEach(function (w) { nodes.union(w[0], w[1]); });
    function terminals(p) {
      var ts = [];
      for (var t = 0; t < terminalCount(p); t++) ts.push(nodes.find(p.id + ':' + t));
      return ts;
    }
    parts.forEach(function (p) {
      var ts = terminals(p);
      ts.forEach(function (t) { ideal.find(t); });
      if (isSwitch(p) && p.closed) ideal.union(ts[0], ts[1]);
    });
    var bt = terminals(battery), neg = bt[0], pos = bt[1];
    if (ideal.find(neg) === ideal.find(pos)) { result.short = true; return result; }

    var elems = parts.filter(function (p) { return p.type !== 'battery' && !isOpen(p); })
      .map(function (p) { return { part: p, ts: terminals(p) }; });
    var adj = Object.create(null);
    elems.forEach(function (e) {
      // All terminals are connected through the explicitly modelled leak branches.
      for (var t = 1; t < e.ts.length; t++) {
        (adj[e.ts[0]] = adj[e.ts[0]] || []).push(e.ts[t]);
        (adj[e.ts[t]] = adj[e.ts[t]] || []).push(e.ts[0]);
      }
    });
    var reach = Object.create(null), stack = [neg, pos];
    reach[neg] = reach[pos] = true;
    while (stack.length) {
      (adj[stack.pop()] || []).forEach(function (t) {
        if (!reach[t]) { reach[t] = true; stack.push(t); }
      });
    }
    var active = elems.filter(function (e) { return reach[e.ts[0]]; });
    var index = Object.create(null), n = 0;
    Object.keys(reach).forEach(function (t) { if (t !== neg && t !== pos) index[t] = n++; });
    function voltage(t, x) { return t === neg ? 0 : t === pos ? BATTERY_VOLTS : x[index[t]]; }
    var nonlinear = active.filter(function (e) { return DIODE[e.part.type] || e.part.type === 'transistor'; });
    nonlinear.forEach(function (e, i) { e.nonlinearIndex = i; });
    function radix(e) { return e.part.type === 'transistor' ? 4 : 2; }

    // Each branch current a -> b is sum(coeff[k] * V[k]) - j. Controlled current
    // stamping puts equal/opposite currents at C/E, and NEVER draws current from B.
    function branches(e, state) {
      var ts = e.ts, a = ts[0], b = ts[1], type = e.part.type;
      function branch(u, v, g, j) { return { a: u, b: v, coeff: [[u, g], [v, -g]], j: j }; }
      if (type === 'transistor') {
        var emitter = ts[2], on = state !== 0;
        var be = branch(a, emitter, DIODE_OFF_CONDUCTANCE + (on ? 1 / TRANSISTOR.rb : 0),
          on ? TRANSISTOR.vf / TRANSISTOR.rb : 0);
        var ce = branch(b, emitter, DIODE_OFF_CONDUCTANCE + (state === 3 ? 1 / TRANSISTOR.rce : 0), 0);
        // States: 0 cutoff, 1 forward BE/reversed CE, 2 forward-active, 3 saturated.
        if (state === 2) {
          var gain = TRANSISTOR.beta / TRANSISTOR.rb;
          ce.coeff.push([a, gain], [emitter, -gain]);
          ce.j = gain * TRANSISTOR.vf;
        }
        return [be, ce];
      }
      var diode = DIODE[type];
      if (diode) return [branch(a, b, DIODE_OFF_CONDUCTANCE + (state ? 1 / diode.r : 0), state ? diode.vf / diode.r : 0)];
      return [branch(a, b, 1 / (isSwitch(e.part) ? SWITCH_RESISTANCE : resistanceOf(e.part)), 0)];
    }
    function branchCurrent(br, x) {
      var current = -br.j, reference = voltage(br.b, x);
      // Coefficients sum to zero. Subtract a common voltage before multiplying
      // to avoid cancelling large common-mode terms in milliohm/leak networks.
      br.coeff.forEach(function (col) { current += col[1] * (voltage(col[0], x) - reference); });
      return current;
    }
    function solveState(states) {
      var A = [], rhs = [];
      for (var i = 0; i < n; i++) { A.push(new Array(n).fill(0)); rhs.push(0); }
      active.forEach(function (e) {
        branches(e, states[e.nonlinearIndex]).forEach(function (br) {
          [[br.a, 1], [br.b, -1]].forEach(function (row) {
            var r = index[row[0]], sign = row[1];
            if (r === undefined) return;
            rhs[r] += sign * br.j;
            br.coeff.forEach(function (col) {
              var c = index[col[0]];
              if (c === undefined) rhs[r] -= sign * col[1] * voltage(col[0], []);
              else A[r][c] += sign * col[1];
            });
          });
        });
      });
      if (!n) return [];
      function linear(b) { return solveLinear(A.map(function (row) { return row.slice(); }), b.slice()); }
      var x = linear(rhs);
      // Refine from branch-current residuals, not A*x-b: the latter loses the
      // tiny leakage terms when large switch conductances share a common voltage.
      for (var refinement = 0; refinement < 6; refinement++) {
        var residual = new Array(n).fill(0);
        active.forEach(function (e) {
          branches(e, states[e.nonlinearIndex]).forEach(function (br) {
            var current = branchCurrent(br, x);
            if (index[br.a] !== undefined) residual[index[br.a]] -= current;
            if (index[br.b] !== undefined) residual[index[br.b]] += current;
          });
        });
        var delta = linear(residual), largest = 0;
        delta.forEach(function (v, i) { x[i] += v; largest = Math.max(largest, Math.abs(v)); });
        if (largest < 1e-10) break;
      }
      return x;
    }
    // Device laws evaluated independently of the selected linear state.
    function readings(e, x) {
      var ts = e.ts, v = voltage(ts[0], x) - voltage(ts[1], x), d = DIODE[e.part.type];
      if (e.part.type === 'transistor') {
        var vbe = voltage(ts[0], x) - voltage(ts[2], x);
        var vce = voltage(ts[1], x) - voltage(ts[2], x);
        var forward = Math.max(0, (vbe - TRANSISTOR.vf) / TRANSISTOR.rb);
        var ib = forward + DIODE_OFF_CONDUCTANCE * vbe;
        var ic = Math.min(TRANSISTOR.beta * forward, Math.max(0, vce) / TRANSISTOR.rce) + DIODE_OFF_CONDUCTANCE * vce;
        return { v: vce, vs: [vbe, vce], is: [ib, ic, -ib - ic],
          state: vbe <= TRANSISTOR.vf ? 0 : vce <= 0 ? 1 : vce / TRANSISTOR.rce >= TRANSISTOR.beta * forward ? 2 : 3 };
      }
      var current = d ? DIODE_OFF_CONDUCTANCE * v + Math.max(0, (v - d.vf) / d.r)
        : v / (isSwitch(e.part) ? SWITCH_RESISTANCE : resistanceOf(e.part));
      return { v: v, is: [current, -current], state: d && v > d.vf ? 1 : 0 };
    }
    var checked = Object.create(null), history = [], attempts = 0;
    function tryState(states) {
      var key = states.join(',');
      if (checked[key]) return null;
      checked[key] = true;
      history.push(states.slice());
      if (++attempts > MAX_TRANSISTOR_STATES) fail('transistor operating-point search exceeded 65536 states; feedback circuit not solved');
      var x;
      try { x = solveState(states); }
      catch (err) {
        // Some trial active regions can be singular even though another region has a solution.
        if (err.message !== 'CircuitEngine: singular circuit matrix') throw err;
        return null;
      }
      var valid = x.every(function (v) { return Number.isFinite(v) && v >= -1e-7 && v <= BATTERY_VOLTS + 1e-7; });
      var kcl = new Array(n).fill(0), scale = 1, desired = [], values = [];
      active.forEach(function (e) {
        var r = readings(e, x);
        values.push(r);
        if (e.nonlinearIndex !== undefined) desired[e.nonlinearIndex] = r.state;
        r.is.forEach(function (i, t) {
          if (!Number.isFinite(i)) valid = false;
          scale = Math.max(scale, Math.abs(i));
          if (index[e.ts[t]] !== undefined) kcl[index[e.ts[t]]] += i;
        });
        // Verify individual branch laws as well as KCL; opposing incorrect states
        // must not cancel their errors and masquerade as an operating point.
        branches(e, states[e.nonlinearIndex]).forEach(function (br, j) {
          var stamped = branchCurrent(br, x);
          if (Math.abs(stamped - r.is[j]) > 1e-8) valid = false;
        });
      });
      if (kcl.some(function (i) { return !Number.isFinite(i) || Math.abs(i) > 1e-8 * scale; })) valid = false;
      return { valid: valid, x: x, desired: desired, values: values };
    }

    var states = nonlinear.map(function () { return 0; }), found = null, trial;
    for (var fast = 0; fast < 64; fast++) {
      trial = tryState(states);
      if (!trial) break;
      if (trial.valid) { found = trial; break; }
      states = trial.desired;
    }
    if (!found) {
      // The transistor matrix is nonsymmetric: the diode-only least-index proof
      // does not apply. Search the finite state graph instead of silently cycling.
      var queue = history.length ? history.slice() : [states.slice()], queued = Object.create(null), head = 0;
      queue.forEach(function (s) { queued[s.join(',')] = true; });
      function enqueue(s) {
        var key = s.join(',');
        if (queued[key]) return;
        if (queue.length >= MAX_TRANSISTOR_STATES) fail('transistor operating-point search exceeded 65536 states; feedback circuit not solved');
        queued[key] = true;
        queue.push(s);
      }
      while (head < queue.length && !found) {
        var s = queue[head++];
        trial = tryState(s);
        if (trial && trial.valid) { found = trial; break; }
        if (trial) enqueue(trial.desired);
        for (var j = 0; j < nonlinear.length; j++) {
          for (var mode = 0; mode < radix(nonlinear[j]); mode++) {
            if (mode === s[j]) continue;
            var next = s.slice(); next[j] = mode; enqueue(next);
          }
        }
      }
    }
    if (!found) fail('no consistent transistor/diode DC operating point found (singular or unsolvable feedback circuit)');
    active.forEach(function (e, i) {
      var p = e.part, r = found.values[i], current = r.is[p.type === 'transistor' ? 1 : 0];
      result.volts[p.id] = Math.abs(r.v) < 1e-12 ? 0 : r.v;
      result.currents[p.id] = Math.abs(current) < 1e-12 ? 0 : current;
      if (p.type === 'transistor') {
        result.terminalCurrents[p.id] = r.is;
        result.terminalVolts[p.id] = r.vs;
      }
      if (LOADS[p.type]) result.powered[p.id] = DIODE[p.type] || p.type === 'transistor'
        ? current >= POWER_THRESHOLD : Math.abs(current) >= POWER_THRESHOLD;
      r.is.forEach(function (current, t) { if (e.ts[t] === pos) result.batteryCurrent += current; });
    });
    parts.forEach(function (p) {
      if (!isOpen(p)) return;
      var ts = terminals(p);
      if (reach[ts[0]] && reach[ts[1]]) result.volts[p.id] = voltage(ts[0], found.x) - voltage(ts[1], found.x);
    });
    if (Math.abs(result.batteryCurrent) < 1e-12) result.batteryCurrent = 0;
    result.volts[battery.id] = -BATTERY_VOLTS;
    result.currents[battery.id] = result.batteryCurrent;
    return result;
  }

  function calculate(parts, wires) {
    validate(parts, wires);
    if (parts.some(function (p) { return p.type === 'transistor'; })) return calculateTransistors(parts, wires);
    var result = { short: false, hasBattery: false, volts: {}, currents: {}, powered: {}, batteryCurrent: 0 };
    parts.forEach(function (p) {
      result.volts[p.id] = 0;
      result.currents[p.id] = 0;
      if (LOADS[p.type]) result.powered[p.id] = false;
    });
    var battery = parts.filter(function (p) { return p.type === 'battery'; })[0];
    if (!battery) return result;
    result.hasBattery = true;

    // Nodes: terminals merged by ideal wires.
    var nodes = new UnionFind();
    parts.forEach(function (p) { nodes.find(p.id + ':0'); nodes.find(p.id + ':1'); });
    wires.forEach(function (w) { nodes.union(w[0], w[1]); });
    function node(pid, t) { return nodes.find(pid + ':' + t); }

    // Short check: wires + closed switches/pushbuttons joining battery terminals (an intact fuse is
    // a finite 0.1 ohm resistance and is solved normally instead).
    var ideal = new UnionFind();
    parts.forEach(function (p) {
      ideal.union(node(p.id, 0), node(p.id, 0));
      ideal.union(node(p.id, 1), node(p.id, 1));
      if (isSwitch(p) && p.closed) ideal.union(node(p.id, 0), node(p.id, 1));
    });
    var neg = node(battery.id, 0), pos = node(battery.id, 1);
    if (ideal.find(neg) === ideal.find(pos)) { result.short = true; return result; }

    // Conducting elements (everything except the battery, open switches/pushbuttons, blown fuses).
    var elems = parts.filter(function (p) {
      return p.type !== 'battery' && !isOpen(p);
    }).map(function (p) { return { part: p, a: node(p.id, 0), b: node(p.id, 1), on: false }; });

    // Nodes connected to the battery through elements.
    var adj = Object.create(null);
    elems.forEach(function (e) {
      (adj[e.a] = adj[e.a] || []).push(e.b);
      (adj[e.b] = adj[e.b] || []).push(e.a);
    });
    var reach = Object.create(null);
    var stack = [neg, pos];
    reach[neg] = reach[pos] = true;
    while (stack.length) {
      (adj[stack.pop()] || []).forEach(function (m) { if (!reach[m]) { reach[m] = true; stack.push(m); } });
    }
    var active = elems.filter(function (e) { return reach[e.a] && reach[e.b]; });
    var index = Object.create(null), n = 0;
    Object.keys(reach).forEach(function (k) { if (k !== neg && k !== pos) index[k] = n++; });

    function voltageOf(k, x) { return k === neg ? 0 : k === pos ? BATTERY_VOLTS : x[index[k]]; }

    // Returns {g, j}: element current a->b = g * (Va - Vb) - j.
    // A diode is always the leak conductance plus, when on, (V - vf) / r in parallel; this keeps the
    // on/off choice an exact linear complementarity problem with a symmetric positive-definite matrix.
    function model(e) {
      var t = e.part.type;
      if (isSwitch(e.part)) return { g: 1 / SWITCH_RESISTANCE, j: 0 };
      if (DIODE[t]) {
        return e.on ? { g: DIODE_OFF_CONDUCTANCE + 1 / DIODE[t].r, j: DIODE[t].vf / DIODE[t].r } : { g: DIODE_OFF_CONDUCTANCE, j: 0 };
      }
      return { g: 1 / resistanceOf(e.part), j: 0 };
    }

    function solve() {
      var A = [], b = [], i;
      for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
      active.forEach(function (e) {
        var m = model(e), ia = index[e.a], ib = index[e.b];
        // KCL: sum of currents leaving each node = 0.
        if (ia !== undefined) { A[ia][ia] += m.g; b[ia] += m.j; }
        if (ib !== undefined) { A[ib][ib] += m.g; b[ib] -= m.j; }
        if (ia !== undefined && ib !== undefined) { A[ia][ib] -= m.g; A[ib][ia] -= m.g; }
        if (ia !== undefined && ib === undefined) b[ia] += m.g * voltageOf(e.b, []);
        if (ib !== undefined && ia === undefined) b[ib] += m.g * voltageOf(e.a, []);
      });
      return n ? solveLinear(A, b) : [];
    }

    // Diode on/off search. Phase 1 flips every inconsistent diode at once (fast, usually <= 5 solves).
    // If that ever cycles, phase 2 uses Murty's least-index rule (flip only the first inconsistent
    // diode), which provably terminates for this positive-definite problem. DIODE_TOL avoids
    // flip-flopping on round-off when a diode sits exactly at its threshold.
    var diodes = active.filter(function (e) { return DIODE[e.part.type]; });
    function inconsistent(e, x) {
      var vd = voltageOf(e.a, x) - voltageOf(e.b, x), vf = DIODE[e.part.type].vf;
      return e.on ? vd < vf - DIODE_TOL : vd > vf + DIODE_TOL;
    }
    var x = solve(), iter, bad;
    for (iter = 0; ; iter++) {
      bad = diodes.filter(function (e) { return inconsistent(e, x); });
      if (!bad.length) break;
      if (iter >= MAX_DIODE_ITERATIONS) fail('diode states did not converge');
      if (iter < FAST_DIODE_ITERATIONS) bad.forEach(function (e) { e.on = !e.on; });
      else bad[0].on = !bad[0].on;
      x = solve();
    }

    active.forEach(function (e) {
      var m = model(e);
      var v = voltageOf(e.a, x) - voltageOf(e.b, x);
      var i = m.g * v - m.j;
      if (Math.abs(v) < 1e-12) v = 0;
      if (Math.abs(i) < 1e-12) i = 0;
      result.volts[e.part.id] = v;
      result.currents[e.part.id] = i;
      if (LOADS[e.part.type]) {
        result.powered[e.part.id] = DIODE[e.part.type] ? i >= POWER_THRESHOLD : Math.abs(i) >= POWER_THRESHOLD;
      }
      if (e.a === pos) result.batteryCurrent += i;
      if (e.b === pos) result.batteryCurrent -= i;
    });
    // Open switches/pushbuttons and blown fuses inside the battery's network show the gap voltage.
    parts.forEach(function (p) {
      if (isOpen(p)) {
        var a = node(p.id, 0), b = node(p.id, 1);
        if (reach[a] && reach[b]) result.volts[p.id] = voltageOf(a, x) - voltageOf(b, x);
      }
    });
    if (Math.abs(result.batteryCurrent) < 1e-12) result.batteryCurrent = 0;
    result.volts[battery.id] = -BATTERY_VOLTS;
    result.currents[battery.id] = result.batteryCurrent;
    return result;
  }

  global.CircuitEngine = {
    calculate: calculate,
    BATTERY_VOLTS: BATTERY_VOLTS,
    FUSE_RATING: FUSE_RATING,
    VARIABLE_RESISTOR_VALUES: VARIABLE_RESISTOR_VALUES.slice()
  };
})(typeof window !== 'undefined' ? window : globalThis);
