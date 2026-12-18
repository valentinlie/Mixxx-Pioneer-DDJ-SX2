# Pioneer DDJ-SX2 MIDI Mapping for Mixxx - user guide

this guide goes through every control of the DDJ-SX2, in the same order as the official Pioneer manual (Part names and functions).

"same" means the control works like in Serato - refer to the official manual for these.

the mapping options are in **Preferences > Controllers > Pioneer DDJ-SX2**:
- Jog wheel center light: beat counter (default), platter rotation or off.
- Serato mode: keeps the controller in Serato mode, which is needed for the needle position, the jog wheel center light and the slip flash. leave it on.

# browser section

- LOAD: loads the selected track to the deck. pressing it twice (Instant Double) does not copy the other deck's track.
- BPM (SHIFT + LOAD on deck 1): toggles the BPM info of the Deere skin instead of sorting the library.
- TRACK#, SONG and ARTIST (SHIFT + LOAD on decks 3, 2 and 4): no effect.
- rotary selector:
  - turn: moves the cursor in whichever library panel has focus.
  - press: switches between the left (sidebar) and right (track list) panels of the Library.
- BACK: goes to the left panel of the Library.
- VIEW (SHIFT + BACK) toggles between 8 view modes:
  - two decks, waveforms in decks, mixer visible
  - four decks, waveforms in decks, mixer visible
  - two decks, parallel waveforms, mixer visible
  - four decks, parallel waveforms, mixer visible
  - two decks, waveforms in decks, mixer hidden
  - four decks, waveforms in decks, mixer hidden
  - two decks, parallel waveforms, mixer hidden
  - four decks, parallel waveforms, mixer hidden

  parallel waveforms is a Deere-skin-specific setting.
- LOAD PREPARE: loads the selected track to the preview deck.
- AREA (SHIFT + LOAD PREPARE): expands the library, or collapses it if already expanded.

# deck section

## jog dial and tempo

- jog dial:
  - VINYL mode on: touching the top scratches, turning the outer section bends the pitch. same.
  - VINYL mode off: turning the top bends the pitch while playing, and scratches while stopped.
  - SHIFT + jog dial: super fast search instead of skip mode. one turn moves 30 seconds through the track (`superSearchSeconds` in the script).
  - while GRID ADJUST or GRID SLIDE is held, turning the top edits the beat grid (see below).
- NEEDLE SEARCH: same.
- TEMPO slider: works like in Serato. when the deck's tempo doesn't match the slider (after sync, tempo reset, switching decks or changing it in Mixxx), the slider does nothing until you move it past the deck's tempo. decks 1/3 and 2/4 share the slider.
- takeover indicators (the triangle LEDs next to the tempo slider): until the slider takes over, they show which way to move it.
- KEY LOCK: same.
- SHIFT + KEY LOCK: changes the tempo range. the available ranges are:
  - ±8%
  - ±16%
  - ±50%
  - ±90% (Mixxx maximum)
- KEY LOCK (press for over 1 second): resets the tempo. same.

## loops

- AUTO LOOP: starts a beat loop at the playing position. if a loop is playing, it exits the loop instead.
- LOOP ACTIVE (SHIFT + AUTO LOOP): turns the loop on/off (reloop).
- 1/2X and 2X: halve/double the auto loop size and the playing loop, whichever way it was made (4 beat, cue loop, saved loop, loop in/out).
- loop shift (SHIFT + 1/2X / SHIFT + 2X): moves the loop 4 beats back/forward. Serato moves it by the loop's length.
- LOOP IN: sets the loop in point. same.
- LOOP IN (press for over 1 second): 4 beat loop from the loop in point. same.
- loop SLOT SELECT (SHIFT + LOOP IN): no effect, since Mixxx does not have loop slots.
- LOOP OUT: sets the loop out point and starts the loop. same.
- RELOOP/EXIT (SHIFT + LOOP OUT): turns the loop on/off, same as LOOP ACTIVE.

## flip

Mixxx does not have Flip, so the mapping does a basic version of it:
- REC: arm recording. recording starts with the first hot cue you press (the flip's start) and records every hot cue press after that. press REC again to stop: that position is the flip's end. the light stays on while recording.
- START: play the flip: jumps to its first hot cue and presses each recorded hot cue again where you pressed it. at the end the track plays on. press again to stop the flip.
- LOOP (SHIFT + REC): when the flip ends, start it over.
- SLOT: next of 6 slots. the light is on when the slot has a flip.

differences from Serato: flips only record hot cues (no censor), they are lost when you load another track, and moving a hot cue changes the flips that use it.

## pad mode buttons

see the performance pads section for what each mode does.

- HOT CUE: hot cue mode.
- CUE LOOP (SHIFT + HOT CUE): cue loop mode.
- HOT CUE (press for over 1 second): toggles quantize. same.
- ROLL: roll mode.
- SAVED LOOP (SHIFT + ROLL): saved loop mode.
- SLICER: beat jump mode.
- SLICER LOOP (SHIFT + SLICER): no effect.

the Serato-style slicer is still in the script, just off. to get it back on SLICER and SLICER LOOP, set `slicer: true` in `settings` in `PIONEER_DDJ-SX2-scripts.js`.
- SAMPLER: sampler mode.
- VELOCITY SAMPLER (SHIFT + SAMPLER): velocity sampler mode.
- PARAMETER◀ / PARAMETER▶: depend on the pad mode (see performance pads).

## transport

- PLAY/PAUSE: same.
- stutter (SHIFT + PLAY/PAUSE): same.
- CUE: same.
- previous track (SHIFT + CUE): sets the playback position to the beginning of the track. if it's already on the beginning, it does nothing (it does not load the previous track).
- SYNC: enables sync lock mode on both decks of the pair (1+2 or 3+4). Mixxx's own SYNC button only sets the tempo of a deck to match the other(s), and does not enable sync lock unless long-pressed.
- SYNC OFF (SHIFT + SYNC): disables sync lock on both decks of the pair.
- SHIFT: same.
- DECK: same. dual deck mode has not been tested.

## beat grid

- GRID ADJUST: hold it and turn the jog dial to change the beat grid tempo.
- GRID SET (SHIFT + GRID ADJUST): sets the beat grid to the playing position. Mixxx does not have the concept of beat markers, but oddly enough it supports variable tempo tracks with no configuration whatsoever...
- GRID SLIDE: hold it and turn the jog dial to slide the beat grid.
- GRID CLEAR (SHIFT + GRID SLIDE): has no effect for now (Mixxx has no control to clear a beat grid).

## slip, censor and panels

- SLIP: same. the button flashes while playback continues in the background.
- VINYL (SHIFT + SLIP): toggles vinyl mode. same.
- CENSOR: same.
- reverse (SHIFT + CENSOR): same. the button flashes while reversed.
- PANEL SELECT: cycles between sampler panel, effect panel and nothing.
- SHIFT + PANEL SELECT: same, in reverse order.

# mixer section

- FX 1 / FX 2 assign: assign the channel to effect unit 1/2. same. when the mapping is loaded, unit 1 is assigned to deck 1 and unit 2 to deck 2.
- TRIM, EQ (HI, MID, LOW): same.
- channel level indicators: same.
- FILTER: same. when this mapping is loaded, the filter resonance is increased to sound better.
- headphones CUE: same.
- tap (SHIFT + headphones CUE): sets the track's BPM by tapping. same.
- MIC TALK OVER: handled by the controller.
- channel fader: same.
- channel fader start (SHIFT + channel fader): moving the fader up starts playback, moving it back down returns to the cue and stops.
- crossfader assign switch: same.
- crossfader: same.
- crossfader start (SHIFT + crossfader): not implemented (?).
- CROSS FADER CURVE (front panel): sets Mixxx's crossfader curve.
- INPUT SELECT (front panel): any input other than PC mutes the deck in Mixxx.
- MASTER LEVEL, master level indicator, BOOTH MONITOR LEVEL, HEADPHONES MIX, HEADPHONES LEVEL, MASTER CUE: handled by the controller, not by the mapping.
- SAMPLER VOLUME: sets pre-gain on all sampler slots, since there's no global sampler volume control in Mixxx.

# effect section

Mixxx's effect framework now has a "collapsed" mode which maps much better to the DDJ-SX2.

however, Mixxx still has an "advanced" ("expanded") mode in where every effect parameter is exposed.

this mapping only supports the collapsed mode, but I may revive the code for handling the advanced mode at some point.

- effect parameter knobs (1, 2, 3): set each effect's meta knob.
- effect parameter buttons (ON): toggle each effect.
- FX SELECT (SHIFT + ON): changes that effect to the next one.
- FX BEATS knob: sets the dry/wet level of the effect unit.
- TAP: switches the effect unit between dry/wet and dry+wet mixing. the light is on in dry+wet mode.
- FX MODE (SHIFT + TAP): expands or collapses the effect unit in the skin.

# jog dial display section

- the white ring shows the needle position, like a 33⅓ rpm platter.
- the four red lights in the center show the current beat (default), the number of platter rotations or nothing. you can change this in the mapping options.
- the hot cue distance and slip status displays are not implemented.

# performance pads

these allow you to trigger... yeah. you know.

- hot cue mode: set, seek to and clear (SHIFT + pad) hot cues. same.
  - PARAMETER◀ / PARAMETER▶: temporary pitch bend down/up while held.
- roll mode: trigger beat loops. the first pad triggers the shortest loop and the last one triggers the longest.
  - PARAMETER◀ / PARAMETER▶ select the duration of these (in beats). the available durations are:
    - 1/32 shortest; 4 longest
    - 1/16 shortest; 8 longest
    - 1/8 shortest; 16 longest (default)
    - 1/4 shortest; 32 longest
    - 1/2 shortest; 64 longest
  - the color of the mode indicator will change to reflect the selected durations.
- beat jump mode: jumps back/forward while staying on the beat. pads come in pairs (left back, right forward):
  - top row: 1 beat, 4 beats
  - bottom row: 16 beats, 32 beats
  - change the sizes with `beatJumpSizes` in the script.
  - inside an active loop, the loop moves along (Mixxx's beat jump).
  - SHIFT + pad and PARAMETER◀ / PARAMETER▶ have no effect.
- slicer mode (off by default, see SLICER): like Serato. the domain (8 beats by default) is split into 8 slices, one per pad.
  - the domain is the block of beats under the playhead, counted from the track's first beat. once the playhead leaves it, the next block is the domain.
  - the pad of the slice that is playing is white.
  - holding a pad loops its slice. on release, the track continues where it would have been (like slip).
  - jumps keep the position within the beat, so the deck stays in time. on a stopped deck, a pad just jumps to its slice.
  - PARAMETER◀ / PARAMETER▶ set the domain to 8, 16, 32 or 64 beats (slices of 1, 2, 4 or 8 beats). the color of the mode indicator shows it.
  - differences from Serato: no quantization setting (a held pad always loops the whole slice), and the beat grid must have a constant tempo.
- sampler mode: trigger samples.
  - PARAMETER◀ / PARAMETER▶ choose between pages.
  - each page has 8 samples.
  - you can select one of 8 pages.
  - pressing an empty pad loads the track selected in the library into it.
  - SHIFT + pad stops the sample.
  - the Deere (64 Samplers) or Tango (64 Samplers) skin is necessary to view all 64 samples.
- cue loop mode: same function as hot cue, but starts a loop from the hot cue.
  - the loop is as long as the auto loop size.
  - pressing an empty pad sets the hot cue first.
  - press the same pad again to exit the loop. SHIFT + pad restarts the loop from the hot cue.
  - PARAMETER◀ / PARAMETER▶ halve/double the loop.
- saved loop mode: this allows you to store loops for later usage.
  - Mixxx does not have loop slots.
  - therefore this feature is implemented using hot cues 16 to 31 as loop markers (two per pad).
  - pressing an empty pad while a loop is set saves it. pressing a saved pad plays its loop.
  - SHIFT + pad clears the saved loop.
  - PARAMETER◀ / PARAMETER▶ have no effect.
- slicer loop mode (off by default): same as slicer mode, but the domain loops (a Mixxx loop). leaving the mode ends the loop. PARAMETER◀ / PARAMETER▶ also set the domain here.
- velocity sampler mode: same thing as sampler, except that the pads become pressure-sensitive and set the sample's volume when pressed.
