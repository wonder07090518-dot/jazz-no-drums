import fs from 'node:fs';
import {normalizeTitle} from './align.mjs';
import {parseChord} from '../../src/theory/chord.js';
import {mapFeel,difficulty} from '../build-library.mjs';

// Only independently checked titles; the remaining near matches need review.
const selected = new Set(['Deluge','Killer Joe','Sister Sadie','Strode Rode']);
export function treebankSong(row, famous=[]) {
 const {numerator:n,denominator:d}=row.meter;
 const beats=n*4/d;
 if(!Number.isFinite(beats)||beats<=0||!row.chords.length||row.chords.length!==row.measures.length||row.chords.length!==row.beats.length) throw Error('无效拍号或和弦序列');
 const bars=[];
 for(let i=0;i<row.chords.length;i++) {
  const m=row.measures[i], start=(row.beats[i]-1)/n;
  if(!Number.isInteger(m)||m<1||start<0||start>=1||m>bars.length+1) throw Error('无效小节或拍位');
  if(!bars[m-1]) bars[m-1]=[];
  const bar=bars[m-1]; if(bar.length && start<=bar.at(-1).start) throw Error('拍位未递增');
  const symbol=row.chords[i].replace(/\^/g,'maj').replace(/%7?/g,'m7b5');
  bar.push({...parseChord(symbol),start,duration:0});
 }
 for(const bar of bars) {if(!bar?.length||bar[0].start!==0)throw Error('小节缺少首拍');bar.forEach((c,i)=>c.duration=(bar[i+1]?.start??1)-c.start);}
 const style=mapFeel('',row.title,beats), key=String(row.key||'').replace(/^([a-g])(-?)/,(_,x,flat)=>x.toUpperCase()+(flat?'b':'')+'m').replace('-', 'b');
 const song={title:row.title,composer:row.composers||'',key,timeSignature:`${n}/${d}`,beats,sections:[{label:'A',main:bars,endings:[]}],barCount:bars.length,feel:style.feel,feelLabel:style.label,bpm:style.bpm,famous:false,chineseTitle:'',source:'Jazz Harmony Treebank',chartQuality:'corpus',category:'standard'};
 const f=famous.find(x=>normalizeTitle(x.title)===normalizeTitle(row.title)); if(f){song.famous=true;song.bpm=f.bpm;song.feel=f.feel;song.chineseTitle=f.chineseTitle||'';}
 song.difficulty=difficulty(song);return song;
}
export function collectTreebank(existing, file=process.env.JAZZ_TREEBANK_PATH||'data/upstream/JazzHarmonyTreebank/treebank.json') {
 if(!fs.existsSync(file))return {songs:[],failures:[]};
 const occupied=new Set(existing.map(s=>normalizeTitle(s.title))), songs=[],failures=[];
 const famous=JSON.parse(fs.readFileSync('data/famous.json')); 
 for(const row of JSON.parse(fs.readFileSync(file))) {if(!selected.has(row.title)||occupied.has(normalizeTitle(row.title)))continue;try{const song=treebankSong(row,famous);songs.push(song);occupied.add(normalizeTitle(row.title));}catch(e){failures.push({title:row.title,error:e.message});}}
 return {songs,failures};
}
