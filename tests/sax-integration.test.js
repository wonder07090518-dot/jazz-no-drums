import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isHead, arrangeBar, pickupEvents} from '../src/audio/arrangement.js';
import {parseMidi} from '../src/melody/import.js';
import {synthForChannel} from '../src/audio/mix.js';
test('头尾主旋律和无限循环',()=>{assert.equal(isHead(1,{choruses:1}),true);assert.deepEqual([1,2].map(n=>isHead(n,{choruses:2})),[true,true]);assert.deepEqual([1,2,3].map(n=>isHead(n,{choruses:3})),[true,false,true]);assert.deepEqual([1,2,9].map(n=>isHead(n,{infinite:true,headEvery:8})),[true,false,true]);assert.equal(arrangeBar({chorus:1,part:'solo'},{choruses:2}).part,'band');});
test('弱起按数拍末尾对齐',()=>{const melody={bars:1,notes:[{bar:-1,beat:3,dur:1,note:60}]};const [e]=pickupEvents(melody,4,{barBeats:4,style:'even8'});assert.ok(Math.abs(e.t-3)<.02);});
test('合成 MIDI 选择音符最多的轨道',()=>{const bytes=Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,13,0,144,60,100,131,96,128,60,0,0,255,47,0]);const m=parseMidi(bytes.buffer,4);assert.equal(m.notes.length,1);assert.equal(m.notes[0].note,60);assert.equal(m.notes[0].dur,1);});
test('通道 1 使用独立贝斯合成器',()=>{const a={},b={};assert.equal(synthForChannel(a,b,1),b);assert.equal(synthForChannel(a,b,0),a);assert.equal(synthForChannel(a,b,2),a);});
