// Smoke test: loads the mapping into a fake Mixxx and presses every mapped control.
// run: npm test
"use strict";
const fs = require("fs");
const assert = require("assert");
const vm = require("vm");

const bin = `${__dirname}/../bin/`;
const xml = fs.readFileSync(`${bin}PIONEER_DDJ-SX2.midi.xml`, "utf8");

// fake Mixxx
const values = {"[App]num_samplers": 16};
const sent = [];
const inputs = new Map(); // MIDI key -> handler
let conns = [];
const timers = [];
const get = (group, key) => values[group + key] ?? (/position$/.test(key) ? -1 : 0);
const settings = {centerLight: "beats", seratoMode: true};
const midiKey = (status, note) => (status << 8) | note;
const mixxx = {
    engine: {
        getValue: get,
        setValue(group, key, value) {
            values[group + key] = Number(value);
            conns.filter(c => c.group === group && c.key === key).forEach(c => c.callback(Number(value), group, key));
        },
        setParameter(group, key, value) {
            values[group + key] = value;
        },
        getSetting: name => settings[name],
        makeConnection(group, key, callback) {
            const sampler = /^\[Sampler(\d+)\]$/.exec(group);
            if (sampler && sampler[1] > values["[App]num_samplers"]) {
                return undefined;
            }
            const conn = {
                group, key, callback,
                disconnect: () => { conns = conns.filter(c => c !== conn); },
                trigger: () => callback(get(group, key), group, key),
            };
            conns.push(conn);
            return conn;
        },
        beginTimer(ms, callback) {
            assert.strictEqual(typeof callback, "function");
            timers.push(callback);
            return timers.length;
        },
        stopTimer() {},
        scratchEnable() {},
        scratchDisable() {},
        scratchTick() {},
        isScratching: () => false,
    },
    midi: {
        sendShortMsg(status, note, value) {
            for (const byte of [status, note, value]) {
                assert(Number.isInteger(byte) && byte >= 0 && byte <= 0xFF, `bad MIDI ${status} ${note} ${value}`);
            }
            sent.push([status, note, value]);
        },
        sendSysexMsg() {},
        makeInputHandler(status, note, handler) {
            assert.strictEqual(typeof handler, "function", `no handler for ${status.toString(16)} ${note.toString(16)}`);
            assert(!inputs.has(midiKey(status, note)), `bound twice: ${status.toString(16)} ${note.toString(16)}`);
            inputs.set(midiKey(status, note), handler);
        },
    },
    ColorMapper: class {
        getValueForNearestColor() {
            return 1;
        }
    },
};

// load the script files in the order the XML lists them
const context = vm.createContext(mixxx);
const files = [...xml.matchAll(/<file [^>]*filename="([^"]+)"/g)].map(m => m[1]);
assert.strictEqual(files.length, 4);
files.forEach(file => vm.runInContext(fs.readFileSync(bin + file, "utf8"), context, {filename: file}));
const P = context.PioneerDDJSX2;

P.init();
assert(conns.length > 100, "connections bound");
assert(inputs.size > 500, "inputs bound");

// XML bindings and script bindings must not overlap: Mixxx ignores the script one
for (const [, status, note] of xml.matchAll(/<status>(\w+)<\/status>\s*<midino>(\w+)<\/midino>/g)) {
    assert(!inputs.has(midiKey(Number(status), Number(note))), `XML and script both bind ${status} ${note}`);
}

// press and release everything, in every pad mode
const pressAll = () => {
    for (const mode of Object.values(P.padModes)) {
        P.padMode.fill(mode);
        for (const [key, handler] of inputs) {
            for (const value of [0x7F, 0x00]) {
                handler((key >> 8) & 0x0F, key & 0xFF, value, key >> 8);
            }
        }
    }
};
pressAll();

// disabling a loop on one deck must not cancel another deck's cue loop
P.cueLoopOn = [true, true, false, false];
mixxx.engine.setValue("[Channel2]", "loop_enabled", 0);
assert.deepStrictEqual(P.cueLoopOn, [true, false, false, false]);

// tempo fader takeover: no jump until the fader passes the deck's tempo, triangles point the way
P.faderPos = [];
P.tempoTaken.fill(false);
mixxx.engine.setValue("[Channel1]", "rate", 0);
mixxx.engine.setValue("[Channel3]", "rate", 0);
const fader = value => inputs.get(midiKey(0xB0, 0x00))(0, 0x00, value, 0xB0);
const triangles = status => [0x34, 0x37].map(n => sent.filter(m => m[0] === status && m[1] === n).at(-1)[2]);
fader(64); // first move takes over
assert.strictEqual(get("[Channel1]", "rate"), 0);
mixxx.engine.setValue("[Channel1]", "rate", 0.5); // e.g. sync
assert.deepStrictEqual(triangles(0x90), [0x00, 0x7F]);
fader(60); // not there yet
assert.strictEqual(get("[Channel1]", "rate"), 0.5);
assert.deepStrictEqual(triangles(0x90), [0x00, 0x7F]);
fader(0); // passes 0.5: picked up
assert.strictEqual(get("[Channel1]", "rate"), 1);
assert.deepStrictEqual(triangles(0x90), [0x00, 0x00]);
assert.strictEqual(get("[Channel3]", "rate"), 0, "deck 3 shares the fader but wasn't active");
assert.deepStrictEqual(triangles(0x92), [0x7F, 0x00]);

// SHIFT + jog: super fast search moves superSearchSeconds per wheel turn, clamped to the track
mixxx.engine.setValue("[Channel2]", "duration", 300);
mixxx.engine.setValue("[Channel2]", "playposition", 0.5);
const search = value => inputs.get(midiKey(0xB1, 0x1F))(1, 0x1F, value, 0xB1);
search(0x40 + 8);
const expected = 0.5 + 8 / P.settings.jogResolution * P.settings.superSearchSeconds / 300;
assert(Math.abs(get("[Channel2]", "playposition") - expected) < 1e-9);
mixxx.engine.setValue("[Channel2]", "playposition", 0);
search(0x40 - 8);
assert.strictEqual(get("[Channel2]", "playposition"), 0);

// 1/2X and 2X resize loops that Mixxx won't (not matching beatloop_size), keeping the start
mixxx.engine.setValue("[Channel1]", "loop_start_position", 1000);
mixxx.engine.setValue("[Channel1]", "loop_end_position", 5000);
mixxx.engine.setValue("[Channel1]", "loop_enabled", 1);
inputs.get(midiKey(0x90, 0x12))(0, 0x12, 0x7F, 0x90);
assert.strictEqual(get("[Channel1]", "loop_end_position"), 3000);
inputs.get(midiKey(0x90, 0x13))(0, 0x13, 0x7F, 0x90);
assert.strictEqual(get("[Channel1]", "loop_end_position"), 5000);
assert.strictEqual(get("[Channel1]", "loop_halve"), 0, "button released, LED off");

// flip: record hot cue presses, replay them at the same track positions, loop at the end
{
    const g = "[Channel1]";
    const pressed = [];
    const spy = [1, 2].map(n => mixxx.engine.makeConnection(g, `hotcue_${n}_activate`, v => v && pressed.push(n)));
    const button = note => inputs.get(midiKey(0x90, note))(0, note, 0x7F, 0x90);
    const pad = n => inputs.get(midiKey(0x97, n - 1))(7, n - 1, 0x7F, 0x97);
    const at = pos => mixxx.engine.setValue(g, "playposition", pos);
    mixxx.engine.setValue(g, "duration", 100);
    P.loadActions(1, g);
    P.flipSlot[0] = 0; // the press-everything loop above moved these
    P.flipLoop[0] = false;
    mixxx.engine.setValue(g, "hotcue_1_status", 1);
    mixxx.engine.setValue(g, "hotcue_2_status", 1);
    button(0x4A); // REC
    at(0.10); pad(1); // start
    at(0.20); pad(2);
    at(0.30); button(0x4A); // end
    assert.deepStrictEqual(pressed, [1, 2]);
    pressed.length = 0;
    button(0x4B); // START
    assert.deepStrictEqual(pressed, [1]);
    at(0.15); at(0.201); // reaches the second press
    assert.deepStrictEqual(pressed, [1, 2]);
    at(0.25); at(0.301); // end without loop: done
    assert.strictEqual(P.flipStep[0], -1);
    button(0x5A); // LOOP
    button(0x4B);
    at(0.201); at(0.301); // end with loop: back to the first cue
    assert.deepStrictEqual(pressed, [1, 2, 1, 2, 1]);
    at(0.9); // DJ jumped far away: nothing fires
    assert.strictEqual(pressed.length, 5);
    button(0x49); // SLOT 2 is empty
    button(0x4B);
    assert.strictEqual(P.flipStep[0], -1);
    spy.forEach(c => c.disconnect());
}

// fader start sets play instead of toggling it
mixxx.engine.setValue("[Channel1]", "play", 1);
inputs.get(midiKey(0x90, 0x66))(0, 0x66, 0x7F, 0x90);
assert.strictEqual(get("[Channel1]", "play"), 1);

// GRID CLEAR lights its own LED, not GRID ADJUST's
inputs.get(midiKey(0x90, 0x65))(0, 0x65, 0x7F, 0x90);
assert.deepStrictEqual(sent.at(-1), [0x90, 0x65, 0x7F]);

// grid edit works from the jog top with VINYL on (0x22) and off (0x23)
for (const cc of [0x22, 0x23]) {
    mixxx.engine.setValue("[Channel1]", "beats_translate_later", 0);
    inputs.get(midiKey(0x90, 0x0A))(0, 0x0A, 0x7F, 0x90); // hold GRID SLIDE
    inputs.get(midiKey(0xB0, cc))(0, cc, 0x41, 0xB0);
    inputs.get(midiKey(0x90, 0x0A))(0, 0x0A, 0x00, 0x90);
    assert.strictEqual(get("[Channel1]", "beats_translate_later"), 1, `grid slide via ${cc}`);
}

// beat jump (SLICER by default): pad pairs jump back/forward, SLICER LOOP and PARAMETER do nothing
{
    const jumps = [];
    const spy = mixxx.engine.makeConnection("[Channel1]", "beatjump", v => jumps.push(v));
    inputs.get(midiKey(0x90, 0x20))(0, 0x20, 0x7F, 0x90);
    assert.strictEqual(P.padMode[0], P.padModes.beatJump);
    for (let pad = 0; pad < 8; pad++) {
        inputs.get(midiKey(0x97, 0x20 + pad))(7, 0x20 + pad, 0x7F, 0x97);
    }
    assert.deepStrictEqual(jumps, [-1, 1, -4, 4, -16, 16, -32, 32]);
    for (const note of [0x6D, 0x26, 0x2E]) {
        assert(!inputs.has(midiKey(0x90, note)), `${note} unbound without the slicer`);
    }
    assert(!inputs.has(midiKey(0x97, 0x60)));
    spy.disconnect();
}

// the slicer is still there behind settings.slicer
const rebind = slicer => {
    P.shutdown();
    inputs.clear();
    P.settings.slicer = slicer;
    P.init();
};
rebind(true);
pressAll();
P.padMode.fill(P.padModes.hotCue);

// SLICER and SLICER LOOP light their mode button with the domain size color
for (const note of [0x20, 0x6D]) {
    inputs.get(midiKey(0x90, note))(0, note, 0x7F, 0x90);
    assert(sent.some(m => m[0] === 0x90 && m[1] === note && m[2] === P.settings.slicerColors[P.slicerDomain[0]]));
}

// slicer: 120 BPM, one beat = 44100 samples, playhead half way through beat 10 (slice 2 of the 8-beat domain 8..15)
{
    const g = "[Channel1]";
    const beat = 44100;
    let clock = 0;
    context.Date = {now: () => clock};
    const jumps = [];
    const spy = mixxx.engine.makeConnection(g, "beatjump", v => jumps.push(v));
    const at = b => {
        mixxx.engine.setValue(g, "beat_next", (Math.floor(b) + 1) * beat);
        mixxx.engine.setValue(g, "beat_distance", b % 1);
    };
    const loop = () => [get(g, "loop_start_position") / beat, get(g, "loop_end_position") / beat, get(g, "loop_enabled")];
    const pad = (note, value) => inputs.get(midiKey(0x97, note))(7, note, value, 0x97);
    for (const [key, value] of [["track_samplerate", 44100], ["file_bpm", 120], ["bpm", 120], ["play", 1], ["slip_enabled", 0]]) {
        mixxx.engine.setValue(g, key, value);
    }
    P.slicerDomain[0] = 0;
    P.slicerPad[0] = -1;
    at(10.5);
    inputs.get(midiKey(0x90, 0x20))(0, 0x20, 0x7F, 0x90); // SLICER
    pad(0x23, 0x7F); // slice 3: one slice forward, looping
    assert.deepStrictEqual(jumps, [1]);
    assert.deepStrictEqual(loop(), [11, 12, 1]);
    clock += 2000; // 4 beats: the track would be at 14.5
    at(11.5);
    pad(0x23, 0x00);
    assert.deepStrictEqual(jumps, [1, 3]);
    assert.strictEqual(get(g, "loop_enabled"), 0);
    assert.strictEqual(P.slicerPad[0], -1);
    assert.strictEqual(get(g, "slip_enabled"), 0, "no slip return on top of the slicer's jump");

    // SLICER LOOP: the domain loops, the jump back wraps into it
    jumps.length = 0;
    at(10.5);
    inputs.get(midiKey(0x90, 0x6D))(0, 0x6D, 0x7F, 0x90);
    assert.deepStrictEqual(loop(), [8, 16, 1]);
    pad(0x67, 0x7F); // slice 7
    assert.deepStrictEqual(jumps, [5]);
    assert.deepStrictEqual(loop(), [15, 16, 1]);
    clock += 8000 + 100; // 16 beats (and a late clock): the track would be at 26.5, i.e. 10.5 in the domain
    at(15.5);
    pad(0x67, 0x00);
    assert.deepStrictEqual(jumps, [5, -5]);
    assert.deepStrictEqual(loop(), [8, 16, 1]);

    // PARAMETER: 16-beat domain, 2-beat slices
    inputs.get(midiKey(0x90, 0x32))(0, 0x32, 0x7F, 0x90);
    assert.strictEqual(P.slicerDomain[0], 1);
    assert.deepStrictEqual(loop(), [0, 16, 1]);
    jumps.length = 0;
    at(10.5);
    pad(0x67, 0x7F); // from beat 10.5 (slice 5) to slice 7: 14.5
    assert.deepStrictEqual(jumps, [4]);
    assert.deepStrictEqual(loop(), [14, 16, 1]);
    pad(0x67, 0x00);

    // stopped deck: the pad just jumps
    mixxx.engine.setValue(g, "play", 0);
    jumps.length = 0;
    pad(0x60, 0x7F);
    assert.deepStrictEqual(jumps, [-10]);
    assert.strictEqual(P.slicerPad[0], -1);
    inputs.get(midiKey(0x90, 0x1B))(0, 0x1B, 0x7F, 0x90); // back to HOT CUE
    spy.disconnect();
}
rebind(false);

// VINYL toggles its LED
const vinyl = P.vinylOn[0];
inputs.get(midiKey(0x90, 0x17))(0, 0x17, 0x7F, 0x90);
assert.deepStrictEqual(sent.at(-1), [0x90, 0x0D, vinyl ? 0x00 : 0x7F]);

// slip: end of a scratch, loop or reverse turns slip off (Mixxx jumps back) and on again a moment later
{
    const g = "[Channel1]";
    const slip = () => get(g, "slip_enabled");
    const ends = {
        scratch() {
            mixxx.engine.isScratching = () => true;
            P.toggleScratch(0, false);
            mixxx.engine.isScratching = () => false;
        },
        loop: () => mixxx.engine.setValue(g, "loop_enabled", 0),
        reverse() {
            P.reverse[0] = true;
            inputs.get(midiKey(0x90, 0x38))(0, 0x38, 0x7F, 0x90);
        },
    };
    for (const [name, end] of Object.entries(ends)) {
        mixxx.engine.setValue(g, "loop_enabled", 1);
        mixxx.engine.setValue(g, "slip_enabled", 1);
        end();
        assert.strictEqual(slip(), 0, `${name}: jumps back`);
        timers.at(-1)();
        assert.strictEqual(slip(), 1, `${name}: slip on again`);
    }
    // SLIP pressed while jumping back turns slip off for good
    ends.loop();
    inputs.get(midiKey(0x90, 0x40))(0, 0x40, 0x7F, 0x90);
    assert.strictEqual(slip(), 0);
    assert.strictEqual(P.slipTimer[0], 0);
    // without slip nothing happens
    ends.scratch();
    assert.strictEqual(slip(), 0);
}

// tempo range is a real value, not a normalized parameter
assert.strictEqual(get("[Channel1]", "rateRange"), P.settings.tempoRanges[P.tempoRange[0]]);

P.shutdown();
assert.strictEqual(conns.length, 0, "all connections released");
console.log(`ok: ${inputs.size} inputs, ${sent.length} MIDI messages`);
