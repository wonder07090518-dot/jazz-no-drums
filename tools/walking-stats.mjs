import fs from 'node:fs';
import { expand } from '../src/arrangement/expand.js';
import { walking } from '../src/generators/walking.js';
import { twoFeel } from '../src/generators/twoFeel.js';
import { current } from '../src/generators/common.js';

const pc = n => (n % 12 + 12) % 12;
const key = c => c.noChord ? '' : `${c.root}/${c.bass ?? ''}/${c.symbol ?? ''}`;
export function statistics(songs, generator = walking) {
 const m = {bars:0, approach:[0,0], root:[0,0], third:[0,0], leap:[0,0], repeat:[0,0], runs:0, identical:[0,0], arch:[0,0], range:{'28-35':0,'36-43':0,'44-51':0,'52-55':0}};
 for (const song of songs) {
  const bars = expand(song); const events = generator(bars, 'swing', 50, 42).filter(e => e.vel > 65);
  let offset = 0, previous = null, dir = 0, run = 0, previousBar = null; const means=[];
  for (let i=0;i<bars.length;i++) {
   const bar=bars[i], beats=bar.beats ?? 4; const line=events.filter(e=>e.t>=offset-.03 && e.t<offset+beats-.03).sort((a,b)=>a.t-b.t);
   const at = beat => line.find(e=>Math.abs(e.t-(offset+beat))<.04);
   m.bars++; const pitches=line.map(e=>e.note); means.push(pitches.length ? pitches.reduce((a,b)=>a+b,0)/pitches.length : null);
   if(previousBar && pitches.length && previousBar.length) {m.identical[1]++; if(pitches.join(',')===previousBar.join(',')) m.identical[0]++;} previousBar=pitches;
   for(const e of line) { const n=e.note; m.range[n<36?'28-35':n<44?'36-43':n<52?'44-51':'52-55']++; if(previous!==null) {const d=n-previous; m.leap[1]++;m.repeat[1]++;if(Math.abs(d)>7)m.leap[0]++;if(!d)m.repeat[0]++; const sign=Math.sign(d); if(sign && sign===dir) run++; else {dir=sign;run=sign?1:0;} if(run===5)m.runs++;} previous=n; }
   const c0=current(bar,0); const prev=i?current(bars[i-1],(bars[i-1].beats??4)-.001):null;
   if(!c0.noChord && (!prev || key(c0)!==key(prev))) {m.root[1]++;const e=at(0);if(e && pc(e.note)===pc(c0.bass??c0.root))m.root[0]++;}
   const c3=current(bar,2); if(!c3.noChord && beats>2) {m.third[1]++;const e=at(2);if(e && (c3.intervals??[0,4,7,10]).some(v=>pc(c3.root+v)===pc(e.note)))m.third[0]++;}
   for(let b=0;b<beats;b++) {const c=current(bar,b), next=b+1<beats?current(bar,b+1):i+1<bars.length?current(bars[i+1],0):null; if(!c.noChord && next && !next.noChord && key(c)!==key(next)) {m.approach[1]++;const e=at(b);if(e && [1,2,10,11].includes(pc(e.note-(next.bass??next.root))))m.approach[0]++;}}
   offset+=beats;
  }
  for(let i=0;i+3<means.length;i+=4) if(means.slice(i,i+4).every(Number.isFinite)) {m.arch[1]++;if(Math.max(means[i+1],means[i+2])>Math.max(means[i],means[i+3]))m.arch[0]++;}
 }
 return m;
}
if (process.argv[1]?.endsWith('walking-stats.mjs')) {
 const songs=JSON.parse(fs.readFileSync(new URL('../data/library.json',import.meta.url))).filter(s=>s.timeSignature==='4/4' && s.beats===4).slice(0,120);
 if(songs.length!==120) throw Error('Need 120 4/4 songs');
 console.log(JSON.stringify({songs: songs.length, seed:42, walking:statistics(songs), twoFeel:statistics(songs,twoFeel)},null,2));
}
