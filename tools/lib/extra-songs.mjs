import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseMusicXML} from './musicxml.mjs';
import {parseMscx} from './mscx.mjs';
import {normalizeTitle} from './align.mjs';
import {parseChord} from '../../src/theory/chord.js';
import {mapFeel,difficulty} from '../build-library.mjs';

const names=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const kinds={major:'',minor:'m',dominant:'7','major-seventh':'maj7','minor-seventh':'m7','diminished':'dim','diminished-seventh':'dim7','half-diminished':'m7b5',augmented:'aug','augmented-seventh':'aug7','dominant-ninth':'9','major-ninth':'maj9','minor-ninth':'m9','dominant-13th':'13','major-sixth':'6','minor-sixth':'m6','suspended-fourth':'sus4','suspended-second':'sus2','minor-major':'mmaj7','minor-major-seventh':'mmaj7','dominant-11th':'11','major-13th':'maj13','minor-13th':'m13'};
function chord(h, beats) {
 let suffix=kinds[h.kind];
 if(suffix===undefined) suffix=h.kindText || h.kind || '';
 suffix=suffix.replace(/\s/g,'').replace(/\^/g,'maj').replace(/Δ/g,'maj').replace(/ø/g,'m7b5').replace(/°/g,'dim');
 for(const d of h.degrees||[]) if(d.alter && [5,9,11,13].includes(d.value)) suffix+=(d.alter<0?'b':'#')+d.value;
 const symbol=names[h.root]+suffix+(h.bass!=null&&h.bass!==h.root?'/'+names[h.bass]:'');
 return {...parseChord(symbol),start:Math.max(0,Math.min(0.999999,h.beat/beats)),duration:0};
}
export function fromScore(score,title,composer,source) {
 const beats=Number(score.timeSignature.split('/')[0])*4/Number(score.timeSignature.split('/')[1]);
 if(!Number.isFinite(beats)||beats<=0) throw Error('无效拍号');
 const measures=score.measures.slice(score.pickup?1:0);
 const coverage=measures.filter(m=>m.harmony.length).length/Math.max(1,measures.length);
 if(coverage<.7) throw Error('和弦覆盖不足');
 let last=score.pickup&&score.measures[0].harmony.length ? chord(score.measures[0].harmony.at(-1),beats) : null; const bars=measures.map(m=>{let cs=m.harmony.map(h=>chord(h,beats)).sort((a,b)=>a.start-b.start); if(!cs.length){if(!last)throw Error('首小节没有和弦');return [{...last,start:0,duration:1}];} if(cs[0].start>0){if(last)cs.unshift({...last,start:0});else cs[0].start=0;} cs=cs.filter((c,i)=>i===cs.length-1||c.start<cs[i+1].start); for(let i=0;i<cs.length;i++)cs[i].duration=(cs[i+1]?.start??1)-cs[i].start;last=cs.at(-1);return cs;});
 const style=mapFeel(title,title,beats), fifths=score.keyFifths||0, minor=score.keyMode==='minor';
 const key=names[((fifths*7+(minor?9:0))%12+12)%12]+(minor?'m':'');
 const song={title,composer,key,timeSignature:score.timeSignature,beats,sections:[{label:'A',main:bars,endings:[]}],barCount:bars.length,feel:style.feel,feelLabel:style.label,bpm:style.bpm,famous:false,chineseTitle:'',source,chartQuality:'lead-sheet',category:/traditional/i.test(composer)||/\b(christmas|hymn|carol|march|spiritual|folk|lullaby)\b/i.test(title)?'老歌/民谣':'standard'};
 song.difficulty=difficulty(song);
 const notes=[];let pending=null;function add(n,bar,beat){if(n.rest||!Number.isFinite(n.midi))return;if(n.tie?.includes('stop')&&pending&&pending.note===n.midi){pending.dur+=n.dur;if(!n.tie.includes('start'))pending=null;return;}const event={bar,beat,dur:n.dur,note:n.midi};notes.push(event);pending=n.tie?.includes('start')?event:null;}
 if(score.pickup)for(const n of score.measures[0].notes)add(n,-1,beats-score.pickup+n.beat);
 measures.forEach((m,i)=>m.notes.forEach(n=>add(n,i,n.beat)));
 if(!notes.length)throw Error('没有旋律音符');
 return {song,coverage,melody:{source,sourceTitle:title,transpose:0,similarity:1,method:'same-score',pickup:score.pickup,pickupBeats:score.pickup,bars:bars.length,notes}};
}
export function collectExtra(existing,aliases={}) {
 const root=process.env.OPENEWLD_DIR||'data/upstream/OpenEWLD',freed=process.env.FREED_JAZZ_DIR||'data/upstream/FreedJazz';
 const alias=new Map(Object.entries(aliases).map(([a,b])=>[normalizeTitle(a),normalizeTitle(b)]));const key=t=>alias.get(normalizeTitle(t))||normalizeTitle(t);const occupied=new Set(existing.map(s=>key(s.title)));const candidates=new Map(),failures=[];
 function add(title,composer,source,file,parse){try{const k=key(title);if(!k||occupied.has(k))return;const candidate=fromScore(parse(file),title,composer,source);const old=candidates.get(k);if(!old||candidate.coverage>old.coverage)candidates.set(k,candidate);}catch(e){failures.push({title,source,reason:e.message});}}
 const db=path.join(root,'OpenEWLD.db');if(fs.existsSync(db)){const p=spawnSync('python3',['-c',"import sqlite3,json,sys; print(json.dumps(sqlite3.connect(sys.argv[1]).execute('select title,path_leadsheet from works').fetchall()))",db],{encoding:'utf8'});if(p.status!==0)throw Error(p.stderr);for(const [title,file] of JSON.parse(p.stdout)){const composer=file.split('/')[1]?.replace(/^\[|\]$/g,'')||'';add(title,composer,'OpenEWLD',path.join(root,file),parseMusicXML);}}
 const dir=path.join(freed,'scores');if(fs.existsSync(dir))for(const slug of fs.readdirSync(dir)){const file=path.join(dir,slug,slug+'.mscx');if(!fs.existsSync(file))continue;const xml=fs.readFileSync(file,'utf8');const title=xml.match(/<metaTag name="workTitle">([^<]+)<\/metaTag>/)?.[1]||slug.replaceAll('-',' ');const composer=xml.match(/<metaTag name="composer">([^<]+)<\/metaTag>/)?.[1]||'';add(title,composer,'FreedJazz',file,parseMscx);}
 return {entries:[...candidates.values()],failures};
}
