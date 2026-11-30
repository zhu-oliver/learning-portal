import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

const __dirname = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../public/games/circuit-city');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8'), ctx);
const { calculate } = ctx.window.CircuitEngine;

const near = (a, b, msg, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${b}, got ${a}`);
const B = { id: 'b', type: 'battery' };
let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); }
}
function noNaN(r) {
  for (const k of ['volts', 'currents']) for (const v of Object.values(r[k])) assert.ok(Number.isFinite(v), k + ' has non-finite value');
  for (const k of ['terminalCurrents', 'terminalVolts']) {
    for (const values of Object.values(r[k] || {})) for (const v of values) assert.ok(Number.isFinite(v), k + ' has non-finite value');
  }
  assert.ok(Number.isFinite(r.batteryCurrent));
}

test('open/closed switch with lamp', () => {
  const wires = [['b:1', 's:0'], ['s:1', 'l:0'], ['l:1', 'b:0']];
  const open = calculate([B, { id: 's', type: 'switch', closed: false }, { id: 'l', type: 'lamp' }], wires);
  assert.strictEqual(open.powered.l, false);
  near(open.currents.l, 0, 'open current');
  near(open.volts.s, 6, 'voltage across open switch');
  const closed = calculate([B, { id: 's', type: 'switch', closed: true }, { id: 'l', type: 'lamp' }], wires);
  assert.strictEqual(closed.powered.l, true);
  near(closed.currents.l, 0.5, 'lamp current');
  near(closed.volts.l, 6, 'lamp volts');
  near(closed.currents.s, 0.5, 'switch current');
  near(closed.batteryCurrent, 0.5, 'battery current');
  near(closed.currents.b, 0.5, 'battery part current');
  near(closed.volts.b, -6, 'battery volts left-right');
  noNaN(closed);
});

test('short by wire and by closed switch', () => {
  const r1 = calculate([B, { id: 'l', type: 'lamp' }], [['b:0', 'b:1'], ['b:1', 'l:0'], ['l:1', 'b:0']]);
  assert.strictEqual(r1.short, true);
  assert.strictEqual(r1.powered.l, false);
  const r2 = calculate([B, { id: 's', type: 'switch', closed: true }], [['b:1', 's:0'], ['s:1', 'b:0']]);
  assert.strictEqual(r2.short, true);
  const r3 = calculate([B, { id: 's', type: 'switch', closed: false }], [['b:1', 's:0'], ['s:1', 'b:0']]);
  assert.strictEqual(r3.short, false);
  noNaN(r1); noNaN(r2);
});

test('series vs parallel lamps', () => {
  const lamps = [{ id: 'l1', type: 'lamp' }, { id: 'l2', type: 'lamp' }];
  const ser = calculate([B, ...lamps], [['b:1', 'l1:0'], ['l1:1', 'l2:0'], ['l2:1', 'b:0']]);
  near(ser.currents.l1, 0.25, 'series current'); near(ser.volts.l2, 3, 'series volts');
  const par = calculate([B, ...lamps], [['b:1', 'l1:0'], ['b:1', 'l2:0'], ['l1:1', 'b:0'], ['l2:1', 'b:0']]);
  near(par.currents.l1, 0.5, 'parallel current'); near(par.batteryCurrent, 1, 'parallel total');
  assert.ok(par.currents.l1 > ser.currents.l1, 'parallel lamps brighter');
});

test('reversed orientation gives negative signs', () => {
  const r = calculate([B, { id: 'l', type: 'lamp' }], [['b:1', 'l:1'], ['l:0', 'b:0']]);
  near(r.currents.l, -0.5, 'current'); near(r.volts.l, -6, 'volts');
  assert.strictEqual(r.powered.l, true);
});

test('resistor voltage divider with mixed branch', () => {
  const r = calculate([B, { id: 'r', type: 'resistor' }, { id: 'l', type: 'lamp' }],
    [['b:1', 'r:0'], ['r:1', 'l:0'], ['l:1', 'b:0']]);
  near(r.volts.r, 4, 'resistor share'); near(r.volts.l, 2, 'lamp share'); near(r.currents.r, 1 / 6, 'current');
});

test('ammeter in series and voltmeter in parallel', () => {
  const r = calculate([B, { id: 'a', type: 'ammeter' }, { id: 'l', type: 'lamp' }, { id: 'v', type: 'voltmeter' }],
    [['b:1', 'a:0'], ['a:1', 'l:0'], ['l:1', 'b:0'], ['v:0', 'l:0'], ['v:1', 'l:1']]);
  near(r.currents.a, 6 / 13, 'ammeter reading');
  near(r.volts.v, 6 * 12 / 13, 'voltmeter reading');
  assert.ok(Math.abs(r.currents.v) < 1e-5, 'voltmeter draws ~0');
  const series = calculate([B, { id: 'v', type: 'voltmeter' }, { id: 'l', type: 'lamp' }], [['b:1', 'v:0'], ['v:1', 'l:0'], ['l:1', 'b:0']]);
  near(series.volts.v, 6, 'series voltmeter reads source'); assert.strictEqual(series.powered.l, false);
});

test('LED and diode forward/reverse', () => {
  const fwd = calculate([B, { id: 'd', type: 'led' }, { id: 'r', type: 'resistor' }], [['b:1', 'd:0'], ['d:1', 'r:0'], ['r:1', 'b:0']]);
  assert.strictEqual(fwd.powered.d, true);
  near(fwd.currents.d, 4 / 44, 'led current'); near(fwd.volts.d, 2 + 20 * 4 / 44, 'led drop');
  const rev = calculate([B, { id: 'd', type: 'led' }, { id: 'r', type: 'resistor' }], [['b:1', 'd:1'], ['d:0', 'r:0'], ['r:1', 'b:0']]);
  assert.strictEqual(rev.powered.d, false);
  assert.ok(Math.abs(rev.currents.d) < 1e-6, 'reverse blocks');
  near(rev.volts.d, -6, 'reverse blocks full voltage', 1e-3);
  const dio = calculate([B, { id: 'd', type: 'diode' }, { id: 'l', type: 'lamp' }], [['b:1', 'd:0'], ['d:1', 'l:0'], ['l:1', 'b:0']]);
  near(dio.currents.d, 5.3 / 13, 'diode current'); assert.strictEqual(dio.powered.l, true);
  noNaN(rev);
});

test('anti-parallel diodes: only forward one conducts', () => {
  const r = calculate([B, { id: 'd1', type: 'diode' }, { id: 'd2', type: 'diode' }, { id: 'l', type: 'lamp' }],
    [['b:1', 'd1:0'], ['d1:1', 'l:0'], ['b:1', 'd2:1'], ['d2:0', 'l:0'], ['l:1', 'b:0']]);
  assert.strictEqual(r.powered.d1, true); assert.strictEqual(r.powered.d2, false);
});

test('motor and buzzer in parallel branches', () => {
  const r = calculate([B, { id: 'm', type: 'motor' }, { id: 'z', type: 'buzzer' }],
    [['b:1', 'm:0'], ['b:1', 'z:0'], ['m:1', 'b:0'], ['z:1', 'b:0']]);
  near(r.currents.m, 6 / 18, 'motor'); near(r.currents.z, 0.2, 'buzzer'); near(r.batteryCurrent, 6 / 18 + 0.2, 'total');
});

test('disconnected, dangling and independent networks', () => {
  const r = calculate([B, { id: 'l1', type: 'lamp' }, { id: 'l2', type: 'lamp' }, { id: 'l3', type: 'lamp' }, { id: 'x', type: 'lamp' }, { id: 'y', type: 'resistor' }],
    [['b:1', 'l1:0'], ['l1:1', 'b:0'], ['b:1', 'l2:0'], ['l2:1', 'l3:0'], ['x:0', 'y:0'], ['x:1', 'y:1']]);
  assert.strictEqual(r.powered.l1, true);
  assert.strictEqual(r.powered.l2, false); near(r.currents.l2, 0, 'dangling current');
  near(r.volts.l3, 0, 'dangling end');
  assert.strictEqual(r.powered.x, false); near(r.volts.x, 0, 'island volts'); near(r.currents.y, 0, 'island current');
  noNaN(r);
});

test('no battery and empty circuit', () => {
  const r = calculate([{ id: 'l', type: 'lamp' }], [['l:0', 'l:1']]);
  assert.strictEqual(r.hasBattery, false); assert.strictEqual(r.short, false); assert.strictEqual(r.powered.l, false);
  const e = calculate([], []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(e)), { short: false, hasBattery: false, volts: {}, currents: {}, powered: {}, batteryCurrent: 0 });
  const lone = calculate([B], []);
  assert.strictEqual(lone.hasBattery, true); near(lone.batteryCurrent, 0, 'no load');
});

test('LED biased exactly at its threshold is stable and off', () => {
  const r = calculate([B, { id: 'd1', type: 'led' }, { id: 'd2', type: 'led' }, { id: 'd3', type: 'led' }],
    [['b:1', 'd1:0'], ['d1:1', 'd2:0'], ['d2:1', 'd3:0'], ['d3:1', 'b:0']]);
  near(r.volts.d2, 2, 'threshold split');
  assert.strictEqual(r.powered.d2, false);
});

test('opposing LED/diode bridge settles consistently', () => {
  // Wheatstone-style bridge with opposing LEDs across the middle and opposing diodes on the legs.
  const parts = [B, { id: 'r1', type: 'resistor' }, { id: 'l1', type: 'lamp' }, { id: 'r2', type: 'lamp' }, { id: 'l2', type: 'resistor' },
    { id: 'e1', type: 'led' }, { id: 'e2', type: 'led' }, { id: 'd1', type: 'diode' }, { id: 'd2', type: 'diode' }];
  const wires = [['b:1', 'r1:0'], ['b:1', 'r2:0'], ['r1:1', 'l1:0'], ['r2:1', 'l2:0'], ['l1:1', 'b:0'], ['l2:1', 'b:0'],
    ['e1:0', 'r1:1'], ['e1:1', 'r2:1'], ['e2:0', 'r2:1'], ['e2:1', 'r1:1'],
    ['d1:0', 'r1:1'], ['d1:1', 'b:0'], ['d2:1', 'r2:1'], ['d2:0', 'b:0']];
  const r = calculate(parts, wires);
  noNaN(r);
  near(r.currents.e1, 0, 'reverse bridge LED off', 1e-6); assert.strictEqual(r.powered.e2, true);
  near(r.volts.e2, 2 + 20 * r.currents.e2, 'forward bridge LED on curve');
  near(r.volts.d1, 0.7 + 1 * r.currents.d1, 'd1 on curve');
  assert.ok(r.currents.d1 > 0.1, 'd1 conducts'); near(r.currents.d2, 0, 'd2 reverse', 1e-6);
});

test('random dense diode networks: converge, KCL holds, diodes consistent', () => {
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const types = ['led', 'diode', 'led', 'diode', 'lamp', 'resistor', 'ammeter', 'voltmeter', 'switch', 'motor'];
  for (let k = 0; k < 3000; k++) {
    const nodeCount = 2 + Math.floor(rnd() * 10), partCount = 1 + Math.floor(rnd() * 25);
    const parts = [B], wires = [], anchor = { 0: 'b:0', 1: 'b:1' }, nodeOf = { 'b:0': 0, 'b:1': 1 };
    const attach = (t, j) => { nodeOf[t] = j; if (anchor[j]) wires.push([t, anchor[j]]); else anchor[j] = t; };
    for (let i = 0; i < partCount; i++) {
      const type = types[Math.floor(rnd() * types.length)];
      parts.push(type === 'switch' ? { id: 'p' + i, type, closed: rnd() < 0.7 } : { id: 'p' + i, type });
      attach('p' + i + ':0', Math.floor(rnd() * nodeCount)); attach('p' + i + ':1', Math.floor(rnd() * nodeCount));
    }
    const r = calculate(parts, wires);
    noNaN(r);
    if (r.short) continue;
    const sum = {};
    for (const p of parts) {
      const i = r.currents[p.id];
      sum[nodeOf[p.id + ':0']] = (sum[nodeOf[p.id + ':0']] || 0) - i;
      sum[nodeOf[p.id + ':1']] = (sum[nodeOf[p.id + ':1']] || 0) + i;
      if (p.type === 'led' || p.type === 'diode') {
        const vf = p.type === 'led' ? 2 : 0.7;
        assert.ok(r.currents[p.id] > -1e-6, `case ${k}: reverse diode current`);
        assert.ok(!(r.volts[p.id] > vf + 1e-3 && r.currents[p.id] < 1e-5), `case ${k}: forward-biased diode left off`);
      }
    }
    for (const j in sum) assert.ok(Math.abs(sum[j]) < 1e-6, `case ${k}: KCL residual ${sum[j]} at node ${j}`);
  }
});

test('invalid input fails clearly', () => {
  const bad = [
    [null, []], [[], {}], [[{ id: 'a', type: 'toaster' }], []], [[B, { id: 'b', type: 'lamp' }], []],
    [[B, { id: 'b2', type: 'battery' }], []], [[B], [['b:2', 'b:0']]], [[B], [['zz:0', 'b:0']]],
    [[B], [['b:0']]], [[{ id: 's', type: 'switch', closed: 'yes' }], []], [[{ type: 'lamp' }], []],
  ];
  for (const [p, w] of bad) assert.throws(() => calculate(p, w), /CircuitEngine:/);
});

// ---- Interactive components: variable_resistor, photoresistor, thermistor, pushbutton, fuse ----
const series = (part) => calculate([B, part, { id: 'l', type: 'lamp' }], [['b:1', part.id + ':0'], [part.id + ':1', 'l:0'], ['l:1', 'b:0']]);

test('variable_resistor: default 24 ohm and every allowed setting', () => {
  const alone = (p) => calculate([B, p], [['b:1', p.id + ':0'], [p.id + ':1', 'b:0']]);
  const d = alone({ id: 'v', type: 'variable_resistor' });
  near(d.currents.v, 6 / 24, 'default'); assert.strictEqual(d.powered.v, true);
  for (const R of [12, 24, 48, 96]) {
    const r = alone({ id: 'v', type: 'variable_resistor', resistance: R });
    near(r.currents.v, 6 / R, 'R=' + R); near(r.volts.v, 6, 'volts R=' + R);
  }
  const div = series({ id: 'v', type: 'variable_resistor', resistance: 48 });
  near(div.volts.v, 6 * 48 / 60, 'divider share'); near(div.volts.l, 6 * 12 / 60, 'lamp share');
  assert.deepStrictEqual(Array.from(ctx.window.CircuitEngine.VARIABLE_RESISTOR_VALUES), [12, 24, 48, 96]);
});

test('photoresistor: dark 96 ohm by default, lit 24 ohm', () => {
  const dark = series({ id: 'p', type: 'photoresistor' });
  near(dark.currents.p, 6 / 108, 'dark'); assert.strictEqual(dark.powered.p, true);
  near(series({ id: 'p', type: 'photoresistor', lit: false }).currents.p, 6 / 108, 'explicit dark');
  const lit = series({ id: 'p', type: 'photoresistor', lit: true });
  near(lit.currents.p, 6 / 36, 'lit'); near(lit.volts.p, 4, 'lit drop');
  assert.ok(lit.currents.l > dark.currents.l, 'light makes lamp brighter');
});

test('thermistor: cold 96 ohm by default, hot 24 ohm', () => {
  near(series({ id: 't', type: 'thermistor' }).currents.t, 6 / 108, 'cold');
  near(series({ id: 't', type: 'thermistor', hot: false }).volts.t, 6 * 96 / 108, 'explicit cold');
  const hot = series({ id: 't', type: 'thermistor', hot: true });
  near(hot.currents.t, 6 / 36, 'hot'); assert.strictEqual(hot.powered.t, true);
});

test('unpowered resistor-like parts report powered=false', () => {
  const r = calculate([B, { id: 'v', type: 'variable_resistor' }, { id: 'p', type: 'photoresistor', lit: true }, { id: 't', type: 'thermistor' }, { id: 'f', type: 'fuse' }],
    [['b:1', 'v:0'], ['v:1', 'p:0'], ['p:1', 't:0'], ['t:1', 'f:0']]);
  for (const id of ['v', 'p', 't', 'f']) { assert.strictEqual(r.powered[id], false, id); near(r.currents[id], 0, id); }
  noNaN(r);
});

test('pushbutton behaves exactly like a switch', () => {
  const wires = [['b:1', 's:0'], ['s:1', 'l:0'], ['l:1', 'b:0']];
  for (const closed of [undefined, false, true]) {
    const sw = calculate([B, { id: 's', type: 'switch', closed }, { id: 'l', type: 'lamp' }], wires);
    const pb = calculate([B, { id: 's', type: 'pushbutton', closed }, { id: 'l', type: 'lamp' }], wires);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(pb)), JSON.parse(JSON.stringify(sw)), 'closed=' + closed);
  }
  const released = calculate([B, { id: 's', type: 'pushbutton' }, { id: 'l', type: 'lamp' }], wires);
  near(released.volts.s, 6, 'gap voltage when released'); assert.strictEqual(released.powered.l, false);
  assert.ok(!('s' in released.powered), 'pushbutton has no powered entry');
  const held = calculate([B, { id: 's', type: 'pushbutton', closed: true }, { id: 'l', type: 'lamp' }], wires);
  near(held.currents.s, 0.5, 'held current');
});

test('closed pushbutton is an ideal short; open one is not', () => {
  const w = [['b:1', 's:0'], ['s:1', 'b:0']];
  assert.strictEqual(calculate([B, { id: 's', type: 'pushbutton', closed: true }], w).short, true);
  assert.strictEqual(calculate([B, { id: 's', type: 'pushbutton', closed: false }], w).short, false);
  const viaLamp = calculate([B, { id: 's', type: 'pushbutton', closed: true }, { id: 'l', type: 'lamp' }],
    [['b:1', 's:0'], ['s:1', 'b:0'], ['b:1', 'l:0'], ['l:1', 'b:0']]);
  assert.strictEqual(viaLamp.short, true); assert.strictEqual(viaLamp.powered.l, false);
});

test('intact fuse: 0.1 ohm, reports current, not an ideal short, never auto-trips', () => {
  const normal = series({ id: 'f', type: 'fuse' });
  near(normal.currents.f, 6 / 12.1, 'fuse in series with lamp'); near(normal.volts.f, 0.1 * 6 / 12.1, 'tiny drop');
  assert.strictEqual(normal.powered.f, true); assert.strictEqual(normal.powered.l, true);
  const dead = calculate([B, { id: 'f', type: 'fuse', blown: false }], [['b:1', 'f:0'], ['f:1', 'b:0']]);
  assert.strictEqual(dead.short, false, 'fuse is not an ideal short path');
  near(dead.currents.f, 60, 'overcurrent reported'); near(dead.batteryCurrent, 60, 'battery current');
  assert.strictEqual(dead.powered.f, true, 'engine does not blow the fuse itself');
  assert.ok(Math.abs(dead.currents.f) > ctx.window.CircuitEngine.FUSE_RATING);
  const rev = calculate([B, { id: 'f', type: 'fuse' }, { id: 'l', type: 'lamp' }], [['b:1', 'f:1'], ['f:0', 'l:0'], ['l:1', 'b:0']]);
  near(rev.currents.f, -6 / 12.1, 'reversed fuse'); assert.strictEqual(rev.powered.f, true);
  noNaN(dead);
});

test('fuse protecting parallel lamps: caller blows it and recalculates', () => {
  const lamps = [{ id: 'l1', type: 'lamp' }, { id: 'l2', type: 'lamp' }, { id: 'l3', type: 'lamp' }];
  const wires = [['b:1', 'f:0'], ['f:1', 'l1:0'], ['f:1', 'l2:0'], ['f:1', 'l3:0'], ['l1:1', 'b:0'], ['l2:1', 'b:0'], ['l3:1', 'b:0']];
  const before = calculate([B, { id: 'f', type: 'fuse' }, ...lamps], wires);
  near(before.currents.f, 6 / (4 + 0.1), '3 lamps through fuse');
  assert.ok(Math.abs(before.currents.f) > 1, 'over rating');
  const after = calculate([B, { id: 'f', type: 'fuse', blown: true }, ...lamps], wires);
  assert.strictEqual(after.powered.f, false);
  near(after.currents.f, 0, 'blown current'); near(after.volts.f, 6, 'gap voltage like open switch');
  for (const l of lamps) assert.strictEqual(after.powered[l.id], false);
  near(after.batteryCurrent, 0, 'no battery current');
  const island = calculate([B, { id: 'f', type: 'fuse', blown: true }], [['f:0', 'f:1']]);
  near(island.volts.f, 0, 'blown fuse off-network reports 0 V');
  // A blown fuse in parallel with a closed pushbutton still lets the pushbutton short the battery.
  const sc = calculate([B, { id: 'f', type: 'fuse', blown: true }, { id: 's', type: 'pushbutton', closed: true }],
    [['b:1', 'f:0'], ['f:1', 'b:0'], ['b:1', 's:0'], ['s:1', 'b:0']]);
  assert.strictEqual(sc.short, true);
});

test('random networks with new parts: KCL holds and readings are finite', () => {
  let seed = 777;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const make = (id) => {
    const k = Math.floor(rnd() * 9);
    if (k === 0) return { id, type: 'variable_resistor', resistance: [12, 24, 48, 96][Math.floor(rnd() * 4)] };
    if (k === 1) return { id, type: 'photoresistor', lit: rnd() < 0.5 };
    if (k === 2) return { id, type: 'thermistor', hot: rnd() < 0.5 };
    if (k === 3) return { id, type: 'pushbutton', closed: rnd() < 0.3 };
    if (k === 4) return { id, type: 'fuse', blown: rnd() < 0.3 };
    return { id, type: ['led', 'diode', 'lamp', 'ammeter'][k - 5] };
  };
  let solved = 0;
  for (let k = 0; k < 1500; k++) {
    const nodeCount = 2 + Math.floor(rnd() * 8), partCount = 1 + Math.floor(rnd() * 15);
    const parts = [B], wires = [], anchor = { 0: 'b:0', 1: 'b:1' }, nodeOf = { 'b:0': 0, 'b:1': 1 };
    const attach = (t, j) => { nodeOf[t] = j; if (anchor[j]) wires.push([t, anchor[j]]); else anchor[j] = t; };
    for (let i = 0; i < partCount; i++) {
      parts.push(make('p' + i));
      attach('p' + i + ':0', Math.floor(rnd() * nodeCount)); attach('p' + i + ':1', Math.floor(rnd() * nodeCount));
    }
    const r = calculate(parts, wires);
    noNaN(r);
    if (r.short) continue;
    solved++;
    const sum = {};
    for (const p of parts) {
      const i = r.currents[p.id];
      sum[nodeOf[p.id + ':0']] = (sum[nodeOf[p.id + ':0']] || 0) - i;
      sum[nodeOf[p.id + ':1']] = (sum[nodeOf[p.id + ':1']] || 0) + i;
      if (p.type === 'fuse' && p.blown) { assert.strictEqual(i, 0); assert.strictEqual(r.powered[p.id], false); }
      if (p.type === 'pushbutton' && !p.closed) assert.strictEqual(i, 0);
      if (['variable_resistor', 'photoresistor', 'thermistor'].includes(p.type) || (p.type === 'fuse' && !p.blown)) {
        assert.strictEqual(r.powered[p.id], Math.abs(i) >= 0.001, `case ${k}: powered ${p.id}`);
      }
    }
    for (const j in sum) assert.ok(Math.abs(sum[j]) < 1e-6 * Math.max(1, Math.abs(r.batteryCurrent)), `case ${k}: KCL residual ${sum[j]} at node ${j}`);
  }
  assert.ok(solved > 500, 'enough non-short cases exercised');
});

test('invalid properties on new parts fail clearly (no hidden defaults)', () => {
  const bad = [
    { type: 'variable_resistor', resistance: 30 }, { type: 'variable_resistor', resistance: '24' },
    { type: 'variable_resistor', resistance: null }, { type: 'variable_resistor', resistance: NaN },
    { type: 'variable_resistor', resistance: 0 }, { type: 'variable_resistor', resistance: -24 },
    { type: 'photoresistor', lit: 1 }, { type: 'photoresistor', lit: 'true' }, { type: 'photoresistor', lit: null },
    { type: 'thermistor', hot: 0 }, { type: 'thermistor', hot: 'hot' },
    { type: 'pushbutton', closed: 'yes' }, { type: 'pushbutton', closed: 1 },
    { type: 'fuse', blown: 'no' }, { type: 'fuse', blown: null }, { type: 'Fuse' }, { type: 'push_button' },
  ];
  for (const p of bad) assert.throws(() => calculate([B, { id: 'x', ...p }], []), /CircuitEngine:/, JSON.stringify(p));
});
// ---- Three-terminal, current-controlled NPN ----
const Q = { id: 'q', type: 'transistor' };
function transistorSwitch(resistance = 24, load = 'lamp', extraWires = [], engine = calculate) {
  const parts = [B, Q, { id: 'rb', type: 'variable_resistor', resistance }, { id: 'load', type: load }];
  const wires = [['b:1', 'rb:0'], ['rb:1', 'q:0'], ['b:1', 'load:0'], ['load:1', 'q:1'], ['q:2', 'b:0'], ...extraWires];
  return { parts, wires, r: engine(parts, wires) };
}
function checkTerminalKCL(parts, wires, r) {
  noNaN(r);
  assert.strictEqual(r.short, false);
  const parent = {}, root = t => parent[t] === undefined ? (parent[t] = t) : parent[t] === t ? t : (parent[t] = root(parent[t]));
  for (const [a, b] of wires) parent[root(a)] = root(b);
  const sums = {};
  for (const p of parts) {
    const currents = p.type === 'transistor' ? r.terminalCurrents[p.id] : [r.currents[p.id], -r.currents[p.id]];
    if (p.type === 'transistor') {
      near(currents.reduce((a, b) => a + b, 0), 0, p.id + ' terminal KCL', 1e-12);
      near(r.currents[p.id], currents[1], p.id + ' scalar collector current', 1e-12);
      near(r.volts[p.id], r.terminalVolts[p.id][1], p.id + ' scalar VCE', 1e-12);
      const [vbe, vce] = r.terminalVolts[p.id], forward = Math.max(0, vbe - 0.7);
      near(currents[0], forward + 1e-9 * vbe, p.id + ' base law', 1e-10);
      near(currents[1], Math.min(5 * forward, Math.max(0, vce)) + 1e-9 * vce, p.id + ' collector law', 1e-10);
      assert.ok(vbe * currents[0] + vce * currents[1] >= -1e-10, 'transistor cannot generate power');
    }
    currents.forEach((current, t) => {
      const node = root(p.id + ':' + t);
      sums[node] = (sums[node] || 0) + current;
    });
  }
  for (const [node, sum] of Object.entries(sums)) near(sum, 0, 'whole-circuit KCL at ' + node, 1e-7 * Math.max(1, r.batteryCurrent));
}

test('NPN disconnected base, collector, emitter and islands do not invent power', () => {
  const parts = [B, Q, { id: 'load', type: 'lamp' }];
  const wires = [['b:1', 'load:0'], ['load:1', 'q:1'], ['q:2', 'b:0']];
  const r = calculate(parts, wires);
  assert.strictEqual(r.powered.q, false); assert.strictEqual(r.powered.load, false);
  near(r.terminalCurrents.q[0], 0, 'open base current', 1e-8);
  near(r.currents.q, 0, 'open base collector current', 1e-8);
  near(r.terminalVolts.q[0], 0, 'open base VBE', 1e-7);
  near(r.volts.q, 6, 'off VCE', 1e-6);
  checkTerminalKCL(parts, wires, r);
  for (const missing of [1, 2]) {
    const driven = transistorSwitch();
    const detached = driven.wires.filter(w => !w.includes('q:' + missing));
    const off = calculate(driven.parts, detached);
    assert.strictEqual(off.powered.q, false, 'missing terminal ' + missing);
    near(off.currents.q, 0, 'missing terminal output ' + missing, 1e-7);
    checkTerminalKCL(driven.parts, detached, off);
  }
  const island = calculate([B, Q, { id: 'r', type: 'resistor' }], [['q:0', 'r:0'], ['q:1', 'r:1']]);
  assert.deepStrictEqual(Array.from(island.terminalCurrents.q), [0, 0, 0]);
  assert.deepStrictEqual(Array.from(island.terminalVolts.q), [0, 0]);
  const noBattery = calculate([Q], []);
  assert.strictEqual(noBattery.hasBattery, false);
  assert.deepStrictEqual(Array.from(noBattery.terminalCurrents.q), [0, 0, 0]);
  // Milliohm branches adjacent to Gohm leaks must retain a stable common-mode
  // voltage, rather than inventing a small voltage source on the dangling base.
  const floatingParts = [B, Q, { id: 's1', type: 'switch', closed: true },
    { id: 's2', type: 'switch', closed: true }, { id: 'd', type: 'diode' }];
  const floatingWires = [['q:1', 'b:0'], ['s1:0', 'q:2'], ['s1:1', 'b:1'], ['s2:1', 'q:0'], ['d:1', 'q:2']];
  const floating = calculate(floatingParts, floatingWires);
  near(floating.terminalVolts.q[0], 0, 'floating base follows emitter', 1e-7);
  near(floating.volts.s2, 0, 'floating closed switch voltage', 1e-10);
  assert.strictEqual(floating.powered.q, false);
  checkTerminalKCL(floatingParts, floatingWires, floating);
});

test('NPN base current controls output; base resistors change active/saturated current', () => {
  for (const load of ['lamp', 'motor']) {
    const bright = transistorSwitch(24, load), dim = transistorSwitch(96, load);
    const resistance = load === 'lamp' ? 12 : 18;
    near(bright.r.terminalCurrents.q[0], 5.3 / 25, '24 ohm base current', 1e-7);
    near(dim.r.terminalCurrents.q[0], 5.3 / 97, '96 ohm base current', 1e-7);
    near(bright.r.currents.q, 6 / (resistance + 1), 'saturated collector current', 1e-7);
    near(dim.r.currents.q, 5 * 5.3 / 97, 'active collector current', 1e-7);
    near(bright.r.volts.q, bright.r.currents.q, '1 ohm saturation drop', 1e-7);
    near(dim.r.volts.q, 6 - resistance * dim.r.currents.q, 'active VCE', 1e-7);
    assert.ok(dim.r.currents.q < bright.r.currents.q);
    assert.strictEqual(bright.r.powered.q, true); assert.strictEqual(dim.r.powered.q, true);
    near(bright.r.batteryCurrent, bright.r.terminalCurrents.q[0] + bright.r.currents.q, 'battery supplies base AND collector', 1e-7);
    checkTerminalKCL(bright.parts, bright.wires, bright.r);
    checkTerminalKCL(dim.parts, dim.wires, dim.r);
    assert.strictEqual(Q.type, 'transistor', 'save data is not mutated');
    assert.ok(!Object.hasOwn(Q, 'state'), 'no operating state written into saved parts');
  }
});

test('NPN reversed BE blocks, reversed CE blocks even with driven base', () => {
  const reversedBE = [['b:0', 'q:0'], ['b:1', 'q:2'], ['b:1', 'load:0'], ['load:1', 'q:1']];
  const parts = [B, Q, { id: 'load', type: 'lamp' }];
  const r = calculate(parts, reversedBE);
  near(r.terminalVolts.q[0], -6, 'reverse VBE', 1e-7);
  near(r.terminalCurrents.q[0], -6e-9, 'reverse base leakage', 1e-12);
  assert.strictEqual(r.powered.q, false); checkTerminalKCL(parts, reversedBE, r);
  const driven = transistorSwitch();
  const wires = driven.wires.filter(w => !w.includes('q:2') && !w.includes('q:1'));
  wires.push(['q:1', 'b:0'], ['q:2', 'b:1']);
  const reverse = calculate(driven.parts, wires);
  assert.strictEqual(reverse.powered.q, false);
  near(reverse.currents.q, -6e-9, 'reverse collector leak', 1e-12);
  checkTerminalKCL(driven.parts, wires, reverse);
  // Base=+6, emitter biased through a resistor, collector=0: BE conducts
  // while CE is reversed. It must not turn into a fabricated reverse amplifier.
  const reverseParts = [B, Q, { id: 're', type: 'resistor' }];
  const reverseWires = [['q:0', 'b:1'], ['q:1', 'b:0'], ['q:2', 're:0'], ['re:1', 'b:0']];
  const reverseDriven = calculate(reverseParts, reverseWires);
  assert.ok(reverseDriven.terminalCurrents.q[0] > 0.1);
  assert.ok(reverseDriven.volts.q < -4);
  assert.strictEqual(reverseDriven.powered.q, false);
  near(reverseDriven.currents.q, 0, 'driven reversed collector', 1e-8);
  checkTerminalKCL(reverseParts, reverseWires, reverseDriven);
});

test('NPN collector-base and emitter-resistor feedback solve simultaneous KCL', () => {
  const parts = [B, Q, { id: 'rb', type: 'resistor' }, { id: 'rc', type: 'lamp' }];
  const wires = [['b:1', 'rc:0'], ['rc:1', 'q:1'], ['q:1', 'rb:0'], ['rb:1', 'q:0'], ['q:2', 'b:0']];
  const r = calculate(parts, wires);
  near(r.volts.q, 200.4 / 97, 'collector feedback VCE', 1e-7);
  near(r.terminalCurrents.q[0], (200.4 / 97 - 0.7) / 25, 'feedback base current', 1e-7);
  checkTerminalKCL(parts, wires, r);
  const emitter = transistorSwitch(96);
  emitter.parts.push({ id: 're', type: 'resistor' });
  emitter.wires = emitter.wires.filter(w => !w.includes('q:2'));
  emitter.wires.push(['q:2', 're:0'], ['re:1', 'b:0']);
  const e = calculate(emitter.parts, emitter.wires);
  near(e.terminalCurrents.q[0], 5.3 / 241, 'emitter feedback base current', 1e-7);
  near(e.currents.q, 5 * 5.3 / 241, 'emitter feedback collector current', 1e-7);
  checkTerminalKCL(emitter.parts, emitter.wires, e);
});

test('NPN mixed diode/switch drive and positive feedback stay self-consistent', () => {
  const parts = [B, Q, { id: 'rb', type: 'variable_resistor', resistance: 96 },
    { id: 'd', type: 'diode' }, { id: 's', type: 'pushbutton' }, { id: 'l', type: 'led' }];
  const wires = [['b:1', 's:0'], ['s:1', 'd:0'], ['d:1', 'rb:0'], ['rb:1', 'q:0'],
    ['q:2', 'b:0'], ['q:1', 'l:1'], ['l:0', 'b:1']];
  for (const closed of [false, true]) {
    const ps = parts.map(p => p.id === 's' ? { ...p, closed } : p);
    const r = calculate(ps, wires);
    assert.strictEqual(r.powered.q, closed); assert.strictEqual(r.powered.l, closed);
    checkTerminalKCL(ps, wires, r);
  }
  const feedbackParts = [B, { id: 'q1', type: 'transistor' }, { id: 'q2', type: 'transistor' },
    { id: 'r1', type: 'resistor' }, { id: 'r2', type: 'resistor' }, { id: 'l1', type: 'lamp' }, { id: 'l2', type: 'lamp' }];
  const feedbackWires = [['b:1', 'l1:0'], ['b:1', 'l2:0'], ['l1:1', 'q1:1'], ['l2:1', 'q2:1'],
    ['q1:2', 'b:0'], ['q2:2', 'b:0'], ['q1:1', 'r2:0'], ['r2:1', 'q2:0'], ['q2:1', 'r1:0'], ['r1:1', 'q1:0']];
  const feedback = calculate(feedbackParts, feedbackWires);
  checkTerminalKCL(feedbackParts, feedbackWires, feedback);
  const repeat = calculate(feedbackParts, feedbackWires);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(repeat)), JSON.parse(JSON.stringify(feedback)), 'DC operating point deterministic');
});

test('NPN terminal validation, component limit and short reporting', () => {
  calculate([B, Q], [['q:2', 'b:0']]);
  for (const terminal of ['q:3', 'q:-1', 'q:02', 'q:B', 'b:2', 'missing:2']) {
    assert.throws(() => calculate([B, Q], [[terminal, 'b:0']]), /CircuitEngine:.*(terminal|unknown)/);
  }
  const twelve = [B, Q, ...Array.from({ length: 10 }, (_, i) => ({ id: 'r' + i, type: 'resistor' }))];
  noNaN(calculate(twelve, []));
  assert.throws(() => calculate([...twelve, { id: 'more', type: 'lamp' }], []), /at most 12 components/);
  const short = calculate([B, Q, { id: 's', type: 'switch', closed: true }], [['b:1', 's:0'], ['s:1', 'b:0']]);
  assert.strictEqual(short.short, true);
  assert.deepStrictEqual(Array.from(short.terminalCurrents.q), [0, 0, 0]);
});

test('NPN bounded fallback solves mixed circuits and errors rather than returning unchecked states', () => {
  const source = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8').replace('fast < 64', 'fast < 0');
  const fallbackContext = { window: {} };
  vm.createContext(fallbackContext);
  vm.runInContext(source, fallbackContext);
  for (const resistance of [24, 96]) {
    const circuit = transistorSwitch(resistance, 'lamp', [], fallbackContext.window.CircuitEngine.calculate);
    checkTerminalKCL(circuit.parts, circuit.wires, circuit.r);
    near(circuit.r.currents.q, transistorSwitch(resistance).r.currents.q, 'fallback collector current', 1e-9);
  }
  const parts = [B, Q, { id: 'rb', type: 'resistor' }, { id: 'd', type: 'diode' }, { id: 'l', type: 'lamp' }];
  const wires = [['b:1', 'l:0'], ['l:1', 'q:1'], ['q:1', 'rb:0'], ['rb:1', 'd:0'], ['d:1', 'q:0'], ['q:2', 'b:0']];
  const r = fallbackContext.window.CircuitEngine.calculate(parts, wires);
  checkTerminalKCL(parts, wires, r);
  const boundedContext = { window: {} };
  vm.createContext(boundedContext);
  vm.runInContext(source.replace('MAX_TRANSISTOR_STATES = 65536', 'MAX_TRANSISTOR_STATES = 1'), boundedContext);
  assert.throws(() => transistorSwitch(24, 'lamp', [], boundedContext.window.CircuitEngine.calculate),
    /CircuitEngine: transistor operating-point search exceeded .*feedback circuit not solved/);
});

test('random mixed NPN networks up to 12 components obey device laws and whole-circuit KCL', () => {
  let seed = 90210, solved = 0;
  const rnd = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const types = ['transistor', 'diode', 'led', 'resistor', 'lamp', 'switch', 'variable_resistor', 'fuse'];
  for (let k = 0; k < 500; k++) {
    const parts = [B, Q], wires = [], anchors = { 0: 'b:0', 1: 'b:1' }, count = 2 + Math.floor(rnd() * 6);
    const attach = t => {
      const node = Math.floor(rnd() * count);
      if (anchors[node]) wires.push([t, anchors[node]]);
      else anchors[node] = t;
    };
    const partCount = 2 + Math.floor(rnd() * 11);
    for (let i = 2; i < partCount; i++) {
      const type = types[Math.floor(rnd() * types.length)];
      parts.push({ id: 'p' + i, type, ...(type === 'switch' ? { closed: rnd() < 0.5 } : {}) });
    }
    for (const p of parts.slice(1)) for (let t = 0; t < (p.type === 'transistor' ? 3 : 2); t++) attach(p.id + ':' + t);
    let r;
    try { r = calculate(parts, wires); }
    catch (e) { throw new Error(`case ${k}: ${e.message}; ${JSON.stringify({ parts, wires })}`); }
    noNaN(r);
    if (!r.short) { solved++; checkTerminalKCL(parts, wires, r); }
  }
  assert.ok(solved > 200, 'enough mixed non-short networks');
});

console.log(failed ? `\n${failed} test(s) failed` : '\nall tests passed');
process.exitCode = failed ? 1 : 0;
