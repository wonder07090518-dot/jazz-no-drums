import {expand} from '../../src/arrangement/expand.js';
export { normalizeTitle } from '../../src/melody/title.js';
export const quarterBeats=s=>{const m=String(s||'').match(/^(\d+)\/(\d+)$/);return m?+m[1]*4/+m[2]:NaN};
const quality=s=>{s=String(s||'').toLowerCase();return /half.?dimin|ø|m7b5|^0|^ø/.test(s)?'half-diminished':/dimin|dim|°|^o/.test(s)?'diminished':/minor|^m(?!aj)|^-/.test(s)?'minor':/dominant|^7|^9|^13|alt/.test(s)?'dominant':'major'};
const chartVariants=song=>{const normal=expand(song);const first=expand({...song,sections:song.sections.map(s=>({...s,repeats:0,endings:s.endings?.slice(0,1)}))});return JSON.stringify(normal.map(x=>x.chords))===JSON.stringify(first.map(x=>x.chords))?[normal]:[normal,first]};
export function align(score,song) {
 const sb=quarterBeats(score.timeSignature), cb=quarterBeats(song.timeSignature); if(!sb||!cb||!(Number.isInteger(sb/cb)||Number.isInteger(cb/sb)))return {reason:'拍号不一致'};
 const sources=[score.measures];const raw=score.parts?.[0]?.measures;if(raw&&JSON.stringify(raw)!==JSON.stringify(score.measures))sources.push(raw);
 let best=null, hadCoverage=false, plausible=false;
 for(const source of sources) {const skip=score.pickup?1:0, count=source.length-skip;
 for(const chart of chartVariants(song)) {const needed=chart.length*cb/sb;if(!Number.isInteger(needed))continue;
 for(let start=skip;start<source.length;start++){const available=count-(start-skip);if(available<needed-2||available<needed*.9)continue;plausible=true;
 for(let t=0;t<12;t++){let total=0,hit=0;const covered=new Set();
 for(let j=0;j<Math.min(needed,available);j++)for(const h of source[start+j].harmony){const time=j*sb+h.beat, bar=Math.floor((time+1e-8)/cb);if(bar>=chart.length)continue;const c=chart[bar].chords.findLast(x=>x.start<=((time%cb)/cb)+.001)||chart[bar].chords[0];if(c?.root==null)continue;covered.add(bar);total++;if((h.root+t)%12===c.root)hit+=quality(h.kind)===quality(c.quality)?1:.7;}
 if(covered.size<chart.length*.75)continue;hadCoverage=true;const similarity=hit/total;const candidate={similarity,t,start,source,chart,covered:covered.size};if(!best||similarity>best.similarity+1e-9||(Math.abs(similarity-best.similarity)<1e-9&&covered.size>best.covered))best=candidate;
 }
 }
 }}
 if(!best && !hadCoverage) { // Melody evidence is only valid for an exact form and a known key.
 const km=String(song.key||'').match(/^([A-G])([b#]?)(.*)$/i), pcs={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 if(km && Number.isFinite(score.keyFifths)) {const target=(pcs[km[1].toUpperCase()]+(km[2]==='#'?1:km[2]==='b'?-1:0)+12)%12;const minor=/^m(?!aj)|minor/i.test(km[3]);const sourceKey=((score.keyFifths*7+(score.keyMode==='minor'?9:0))%12+12)%12;const t=(target-sourceKey+12)%12;
 for(const source of sources)for(const chart of chartVariants(song)){const skip=score.pickup?1:0;if((source.length-skip)*sb!==chart.length*cb)continue;let total=0,hit=0;for(let bar=0;bar<chart.length;bar++){const time=bar*cb, index=skip+Math.floor(time/sb), beat=time%sb, m=source[index], n=m?.notes.find(x=>!x.rest&&x.beat<=beat+1e-8&&x.beat+x.dur>beat+1e-8), c=chart[bar].chords[0];if(!n||!c||!Number.isFinite(n.midi))continue;total++;const q=quality(c.quality), intervals=q==='minor'?[0,3,7,10]:q==='half-diminished'?[0,3,6,10]:q==='diminished'?[0,3,6,9]:q==='dominant'?[0,4,7,10]:[0,4,7,11,9];if(intervals.includes((n.midi+t-c.root+120)%12))hit++;}if(total>=8&&total>=chart.length*.5&&hit/total>=.75){const candidate={similarity:hit/total,t,start:skip,source,chart,covered:total,method:'melody'};if(!best||candidate.similarity>best.similarity)best=candidate;}}
 }}
 if(!best)return {reason:plausible?'和弦信息不足':`小节数不一致 (${score.measures.length-(score.pickup?1:0)}/${expand(song).length})`};if(best.similarity<.7)return {reason:'和弦相似度低',similarity:best.similarity};
 const notes=[];let pending=null;const transpose=best.t>6?best.t-12:best.t;const add=(n,bar,beat)=>{if(n.rest||!Number.isFinite(n.midi))return;const midi=n.midi+transpose;if(n.tie?.includes('stop')&&pending&&pending.note===midi){pending.dur+=n.dur;if(!n.tie.includes('start'))pending=null;return;}const event={bar,beat,dur:n.dur,note:midi};notes.push(event);pending=n.tie?.includes('start')?event:null;};
 if(score.pickup&&best.start===1)for(const n of best.source[0].notes)add(n,-1,cb-score.pickup+n.beat);
 for(let i=best.start;i<best.source.length;i++){for(const n of best.source[i].notes){const time=(i-best.start)*sb+n.beat,bar=Math.floor((time+1e-8)/cb);if(bar>=best.chart.length)continue;add(n,bar,time-bar*cb);}}
 if(best.chart.length!==expand(song).length){const full=expand(song), mapped=[];let base=0, out=0;for(const section of song.sections){const passes=section.repeats!=null?section.repeats+1:Math.max(1,section.endings?.length||0);const firstLength=section.main.length+(section.endings?.[0]?.length||0);for(let pass=0;pass<passes;pass++){const length=section.main.length+(section.endings?.[Math.min(pass,(section.endings?.length||0)-1)]?.length||0);for(let j=0;j<length;j++){if(j<firstLength&&JSON.stringify(full[out+j].chords)===JSON.stringify(best.chart[base+j].chords))for(const n of notes)if(n.bar===base+j)mapped.push({...n,bar:out+j});}out+=length;}base+=firstLength;}notes.splice(0,notes.length,...notes.filter(n=>n.bar<0),...mapped);best.chart=full;}
 if(!notes.length)return {reason:'没有旋律音符'};return {transpose,similarity:best.similarity,method:best.method||'harmony',pickup:score.pickup,pickupBeats:score.pickup&&best.start===1?score.pickup:0,bars:best.chart.length,notes};
}
