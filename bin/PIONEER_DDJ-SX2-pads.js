// Performance pads and their modes, called with (channel, control, value, status).
// Pad mode buttons are on the deck channels (0-3), pads on channels 7-10.

// PAD MODES //

// each mode button's LED has the same note as the button
PioneerDDJSX2.padModeNotes = {
    0x1B: PioneerDDJSX2.padModes.hotCue,
    0x1E: PioneerDDJSX2.padModes.roll,
    0x20: PioneerDDJSX2.padModes.slicer,
    0x22: PioneerDDJSX2.padModes.sampler,
    0x69: PioneerDDJSX2.padModes.cueLoop,
    0x6B: PioneerDDJSX2.padModes.savedLoop,
    0x6D: PioneerDDJSX2.padModes.slicerLoop,
    0x6F: PioneerDDJSX2.padModes.velocitySampler,
};

PioneerDDJSX2.setPadMode = function(channel, control, value) {
    if (value !== 0x7F) {
        return;
    }
    const P = PioneerDDJSX2;
    let mode = P.padModeNotes[control];
    if (mode === P.padModes.slicer && !P.settings.slicer) {
        mode = P.padModes.beatJump;
    }
    if (P.padMode[channel] === P.padModes.slicerLoop && mode !== P.padModes.slicerLoop) {
        P.setLoop(P.deckGroup(channel), false); // the domain loop belongs to the mode
    }
    P.padMode[channel] = mode;
    let color = 0x7F;
    switch (mode) {
    case P.padModes.roll:
        color = P.settings.rollColors[P.rollPrec[channel]];
        break;
    case P.padModes.sampler:
    case P.padModes.velocitySampler:
        P.repaintSampler(channel);
        break;
    case P.padModes.cueLoop:
        color = P.settings.cueLoopColor;
        P.cueLoopLeds(channel);
        break;
    case P.padModes.slicerLoop:
        P.slicerLoopOn(channel);
        // fall through
    case P.padModes.slicer:
        color = P.settings.slicerColors[P.slicerDomain[channel]];
        P.slicerLeds(channel);
        break;
    case P.padModes.beatJump:
        P.beatJumpLeds(channel);
        break;
    }
    midi.sendShortMsg(0x90 + channel, control, color);
};

// pad mode parameter buttons, dir = -1 (left) or 1 (right)

PioneerDDJSX2.rollParam = dir => function(channel, control, value) {
    if (value === 0x7F) {
        const prec = Math.max(0, Math.min(4, PioneerDDJSX2.rollPrec[channel] + dir));
        PioneerDDJSX2.rollPrec[channel] = prec;
        midi.sendShortMsg(0x90 + channel, 0x1E, PioneerDDJSX2.settings.rollColors[prec]);
    }
};

// slicer domain: 8, 16, 32 or 64 beats. not while a pad is held: the jump back counts slices.
PioneerDDJSX2.slicerParam = dir => function(channel, control, value) {
    const P = PioneerDDJSX2;
    const domain = P.slicerDomain[channel] + dir;
    if (value === 0x7F && domain >= 0 && domain < 4 && P.slicerPad[channel] < 0) {
        P.slicerDomain[channel] = domain;
        const looping = P.padMode[channel] === P.padModes.slicerLoop;
        midi.sendShortMsg(0x90 + channel, looping ? 0x6D : 0x20, P.settings.slicerColors[domain]);
        if (looping) {
            P.slicerLoopOn(channel);
        }
        P.slicerLeds(channel);
    }
};

// 8 banks of 8 samplers
PioneerDDJSX2.samplerParam = dir => function(channel, control, value) {
    const bank = PioneerDDJSX2.samplerBank[channel] + dir;
    if (value === 0x7F && bank >= 0 && bank < 8) {
        PioneerDDJSX2.samplerBank[channel] = bank;
        PioneerDDJSX2.repaintSampler(channel);
    }
};

// PADS (MIDI channel 7-10 = deck 1-4) //

// records the press when a flip is recording; empty pads set a cue, which isn't recorded
PioneerDDJSX2.hotCuePad = function(channel, control, value) {
    const deck = channel - 7;
    const group = PioneerDDJSX2.deckGroup(deck);
    const n = control + 1;
    const cues = PioneerDDJSX2.flipRec[deck];
    if (value === 0x7F && cues && engine.getValue(group, `hotcue_${n}_status`)) {
        cues.push({at: engine.getValue(group, "playposition"), n});
    }
    engine.setValue(group, `hotcue_${n}_activate`, value === 0x7F ? 1 : 0);
};

// SLICER: the domain is the block of 8-64 beats under the playhead, counted from the first beat.
// Its 8 slices are on the pads. Holding a pad loops its slice; on release the deck jumps to
// where it would have been. SLICER LOOP: same, but the domain loops.
// All jumps are whole slices (beatjump), so the deck never leaves the beat grid.

PioneerDDJSX2.slicerBeats = deck => 8 << PioneerDDJSX2.slicerDomain[deck];

// sample position of beat n, counted like currentBeat
// shortcut: assumes a constant beat grid like currentBeat does, upgrade if Mixxx exposes beat positions.
PioneerDDJSX2.beatPosition = function(group, n) {
    const beatLength = engine.getValue(group, "track_samplerate") * 120 / engine.getValue(group, "file_bpm");
    return engine.getValue(group, "beat_next") + (n - PioneerDDJSX2.currentBeat(group) - 1) * beatLength;
};

// unlike reloop_toggle, loop_enabled never jumps
PioneerDDJSX2.loopBeats = function(group, start, beats) {
    engine.setValue(group, "loop_start_position", PioneerDDJSX2.beatPosition(group, start));
    engine.setValue(group, "loop_end_position", PioneerDDJSX2.beatPosition(group, start + beats));
    engine.setValue(group, "loop_enabled", 1);
};

PioneerDDJSX2.slicerLoopOn = function(deck) {
    const group = PioneerDDJSX2.deckGroup(deck);
    const beat = PioneerDDJSX2.currentBeat(group);
    const size = PioneerDDJSX2.slicerBeats(deck);
    if (beat >= 0) {
        PioneerDDJSX2.loopBeats(group, beat - beat % size, size);
    }
};

// beatjump keeps the position within the beat; skip 0, it would still seek
PioneerDDJSX2.beatJump = function(group, beats) {
    if (beats) {
        engine.setValue(group, "beatjump", beats);
    }
};

// beatjump inside an active loop moves the loop instead, so loops go off first
PioneerDDJSX2.slicerPadPress = function(channel, control, value) {
    const P = PioneerDDJSX2;
    const deck = channel - 7;
    const group = P.deckGroup(deck);
    const pad = control & 7;
    const size = P.slicerBeats(deck);
    const slice = size / 8;
    const beat = P.currentBeat(group);
    const now = beat + engine.getValue(group, "beat_distance");
    if (value === 0x7F && beat >= 0) {
        const jump = (pad - Math.floor(beat % size / slice)) * slice;
        if (!engine.getValue(group, "play")) {
            P.beatJump(group, jump);
            return;
        }
        if (P.slicerPad[deck] < 0) {
            P.slicerFrom[deck] = {beat: now, time: Date.now()};
        }
        P.slicerPad[deck] = pad;
        engine.setValue(group, "loop_enabled", 0);
        P.beatJump(group, jump);
        P.loopBeats(group, beat - beat % slice + jump, slice);
    } else if (value === 0 && pad === P.slicerPad[deck]) {
        engine.setValue(group, "loop_enabled", 0);
        if (beat >= 0) {
            // the deck stays a whole number of slices from where the track would be,
            // so the clock only has to be right within half a slice
            const from = P.slicerFrom[deck];
            const elapsed = (Date.now() - from.time) / 60000 * engine.getValue(group, "bpm");
            let jump = Math.round((from.beat + elapsed - now) / slice) * slice;
            const start = beat - beat % size;
            if (control >= 0x60) { // slicer loop: wrap into the domain
                jump -= Math.floor((beat + jump - start) / size) * size;
            }
            P.beatJump(group, jump);
            if (control >= 0x60) {
                P.loopBeats(group, start, size);
            }
        }
        P.slicerPad[deck] = -1;
    }
};

// BEAT JUMP (SLICER while settings.slicer is off): pad pairs jump back/forward by beatJumpSizes.
// Top row: -1 +1 -4 +4, bottom row: -16 +16 -32 +32. Inside an active loop, beatjump moves the loop.
PioneerDDJSX2.beatJumpPad = function(channel, control, value) {
    const pad = control & 7;
    const size = PioneerDDJSX2.settings.beatJumpSizes[pad >> 1];
    if (value === 0x7F) {
        PioneerDDJSX2.beatJump(PioneerDDJSX2.deckGroup(channel - 7), pad & 1 ? size : -size);
    }
    midi.sendShortMsg(0x90 + channel, control, value === 0x7F ? 0x40 : 0x7F); // white while held
};

PioneerDDJSX2.rollPad = function(channel, control, value) {
    const deck = channel - 7;
    const prec = PioneerDDJSX2.rollPrec[deck];
    const interval = PioneerDDJSX2.settings.loopIntervals[control - 0x10 + prec];
    engine.setValue(PioneerDDJSX2.deckGroup(deck), `beatlooproll_${interval}_activate`, value === 0x7F ? 1 : 0);
    midi.sendShortMsg(0x90 + channel, control, value === 0x7F ? PioneerDDJSX2.settings.rollColors[prec] : 0x00);
};

// press: loop from the hot cue, beatloop_size long. press the same pad again to exit.
PioneerDDJSX2.hotCueLoop = function(channel, control, value) {
    if (value !== 0x7F) {
        return;
    }
    const P = PioneerDDJSX2;
    const deck = channel - 7;
    const group = P.deckGroup(deck);
    const pad = control & 7;
    if (!P.cueLoopOn[deck] || control >= 0x48 || P.cueLoopPad[deck] !== pad) {
        engine.setValue(group, `hotcue_${pad + 1}_activate`, 1);
        // read after activating: activating an empty hot cue sets it
        const start = engine.getValue(group, `hotcue_${pad + 1}_position`);
        const beatLength = engine.getValue(group, "track_samplerate") * 120 / engine.getValue(group, "file_bpm");
        engine.setValue(group, "loop_start_position", start);
        engine.setValue(group, "loop_end_position", start + beatLength * engine.getValue(group, "beatloop_size"));
        P.setLoop(group, true);
        P.stopCueLoop(deck); // restore the previous pad
        P.cueLoopOn[deck] = true;
        P.cueLoopPad[deck] = pad;
    } else {
        P.setLoop(group, false);
        P.stopCueLoop(deck);
    }
};

// pad 0x50+i saves/recalls hot cues 16+2i (start) and 17+2i (end)
PioneerDDJSX2.savedLoop = function(channel, control, value) {
    if (value !== 0x7F) {
        return;
    }
    const group = PioneerDDJSX2.deckGroup(channel - 7);
    const start = `hotcue_${(control - 0x48) * 2}`;
    const end = `hotcue_${(control - 0x48) * 2 + 1}`;
    const loopStart = engine.getValue(group, "loop_start_position");
    const loopEnd = engine.getValue(group, "loop_end_position");
    if (engine.getValue(group, `${start}_position`) === -1) {
        if (loopStart !== -1 && loopEnd !== -1) {
            engine.setValue(group, `${start}_set`, 1);
            engine.setValue(group, `${end}_set`, 1);
            engine.setValue(group, `${start}_position`, loopStart);
            engine.setValue(group, `${end}_position`, loopEnd);
        }
    } else {
        engine.setValue(group, "loop_start_position", engine.getValue(group, `${start}_position`));
        engine.setValue(group, "loop_end_position", engine.getValue(group, `${end}_position`));
        PioneerDDJSX2.setLoop(group, true);
    }
};

PioneerDDJSX2.clearSavedLoop = function(channel, control, value) {
    if (value === 0x7F) {
        const group = PioneerDDJSX2.deckGroup(channel - 7);
        const n = (control - 0x50) * 2;
        engine.setValue(group, `hotcue_${n}_clear`, 1);
        engine.setValue(group, `hotcue_${n + 1}_clear`, 1);
    }
};

// SAMPLERS: pad = slot in the deck's current bank //

PioneerDDJSX2.samplerIndex = (channel, control) => (control & 7) + PioneerDDJSX2.samplerBank[channel - 7] * 8;

// an empty pad loads the track selected in the library
PioneerDDJSX2.samplerPlay = function(channel, control, value) {
    const sampler = `[Sampler${1 + PioneerDDJSX2.samplerIndex(channel, control)}]`;
    const key = engine.getValue(sampler, "track_loaded") ? "start_play" : "LoadSelectedTrack";
    engine.setParameter(sampler, key, value & 1);
};

PioneerDDJSX2.samplerStop = function(channel, control, value) {
    engine.setParameter(`[Sampler${1 + PioneerDDJSX2.samplerIndex(channel, control)}]`, "start_stop", value & 1);
};

// pregain = master sampler volume * this pad's volume
PioneerDDJSX2.setSampleGain = function(channel, control, value) {
    const i = PioneerDDJSX2.samplerIndex(channel, control);
    PioneerDDJSX2.sampleVolume[i] = value / 127;
    engine.setParameter(`[Sampler${1 + i}]`, "pregain", PioneerDDJSX2.samplerVolume * PioneerDDJSX2.sampleVolume[i]);
};

PioneerDDJSX2.setSamplerVolume = function(channel, control, value) {
    PioneerDDJSX2.samplerVolume = value / 127;
    for (let i = 0; i < engine.getValue("[App]", "num_samplers"); i++) {
        engine.setParameter(`[Sampler${i + 1}]`, "pregain", PioneerDDJSX2.samplerVolume * PioneerDDJSX2.sampleVolume[i]);
    }
};
