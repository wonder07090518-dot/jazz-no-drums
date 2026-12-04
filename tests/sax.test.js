import test from 'node:test';
import assert from 'node:assert/strict';
import { melodyEvents, improvSax, saxOctave } from '../src/generators/sax.js';
import { generateWithMelody } from '../src/generators/index.js';
const bars = [{beats:4,chords:['Cmaj7'],bpm:120}, {beats:4,chords:['Dm7'],bpm:120}, {beats:4,chords:['G7'],part:'solo'}];
const melody = {bars:3, notes:[{bar:0,beat:0,dur:1,note:60},{bar:1,beat:0.5,dur:1,note:62},{bar:2,beat:0,dur:1,note:64}]};
test('head mapping, swing and solo silence', () => {
 const straight = melodyEvents(melody,bars,{style:'bossa',seed:42});
 const swung = melodyEvents(melody,bars,{style:'swing',swing:100,seed:42});
 assert.equal(straight.length,2); assert.ok(Math.abs(straight[0].t)<0.02); assert.ok(Math.abs(straight[1].t-4.5)<0.02); assert.ok(swung[1].t > straight[1].t+0.2);
});
test('octave is uniform and generated lines are reproducible and monophonic', () => {
 assert.equal(saxOctave([84,86]),-24);
 const a = improvSax(Array(12).fill(bars[0]), {seed:9});
 assert.deepEqual(a,improvSax(Array(12).fill(bars[0]), {seed:9}));
 for (const [i,e] of a.entries()) { assert.equal(e.channel,2); assert.ok(e.note>=46 && e.note<=79); if(i) assert.ok(a[i-1].t+a[i-1].dur<=e.t+1e-9); }
 assert.ok(generateWithMelody(bars,{melody}).some(e=>e.channel===2));
});
