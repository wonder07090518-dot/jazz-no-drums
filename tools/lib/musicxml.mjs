import fs from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { DOMParser } from '@xmldom/xmldom';
export const children = (n, name) => Array.from(n?.childNodes || []).filter(x => x.nodeType === 1 && (!name || x.localName === name));
export const child = (n, name) => children(n, name)[0];
export const val = (n, name, fallback = '') => child(n, name)?.textContent?.trim() ?? fallback;
export const num = (n, name, fallback = 0) => Number(val(n, name, fallback));
const pcs = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export function expandMeasures(measures) {
  const out=[]; let start=0, pass=1, active=false, steps=0; const repeated=new Set();
  for(let i=0;i<measures.length && steps++ < measures.length*8+8;i++) {
    const m=measures[i];
    if(m.forward && !active){start=i; active=true; pass=1;}
    if(!m.ending || m.ending.includes(pass)) out.push(structuredClone(m));
    if(m.backward && !repeated.has(i)){repeated.add(i);pass=2;active=true;i=start-1;continue;}
    if(m.backward && pass===2) { active=false; }
    if(!m.ending && !active && pass===2 && i>start && !m.backward) pass=1;
  }
  if(steps>=measures.length*8+8) throw Error('无法展开反复');
  return out;
}
export function parseMusicXML(input) {
  let xml;
  if(typeof input==='string' && input.trimStart().startsWith('<')) xml=input;
  else { const data=typeof input==='string'?fs.readFileSync(input):input; const zip=unzipSync(data); const container=zip['META-INF/container.xml']; if(!container) throw Error('缺少 container.xml'); const raw=strFromU8(container); let root=Object.keys(zip).find(x=>x !== 'META-INF/container.xml' && /\.(musicxml|xml)$/i.test(x) && raw.includes(x)); if(!root) root=Object.keys(zip).find(x=>x !== 'META-INF/container.xml' && /\.(musicxml|xml)$/i.test(x)); if(!root) throw Error('缺少 MusicXML rootfile'); xml=strFromU8(zip[root]); }
  const doc=new DOMParser().parseFromString(xml,'text/xml'); if(doc.getElementsByTagName('parsererror').length) throw Error('XML 无效');
  const part=doc.getElementsByTagName('part')[0]; if(!part) throw Error('缺少 part');
  let divisions=1, timeSignature='4/4', keyFifths=0, keyMode='major', ending=null;
  const measures=[];
  for(const measure of children(part,'measure')) {
    const m={notes:[],harmony:[],forward:false,backward:false,ending:null,pickup:measure.getAttribute('implicit')==='yes'}; let pos=0,lastPos=0, max=0;
    for(const e of children(measure)) {
      if(e.localName==='attributes') {divisions=num(e,'divisions',divisions); const t=child(e,'time'); if(t) timeSignature=`${val(t,'beats','4')}/${val(t,'beat-type','4')}`; const k=child(e,'key'); if(k) {keyFifths=num(k,'fifths');keyMode=val(k,'mode','major');}}
      else if(e.localName==='backup') pos-=num(e,'duration')/divisions;
      else if(e.localName==='forward') pos+=num(e,'duration')/divisions;
      else if(e.localName==='harmony') { const root=child(e,'root'), bass=child(e,'bass'); if(root) m.harmony.push({beat:pos+num(e,'offset')/divisions,root:((pcs[val(root,'root-step')]??0)+num(root,'root-alter')+12)%12,kind:val(e,'kind'),kindText:child(e,'kind')?.getAttribute('text')||'',degrees:children(e,'degree').map(d=>({value:num(d,'degree-value'),alter:num(d,'degree-alter'),type:val(d,'degree-type')})),bass:bass?((pcs[val(bass,'bass-step')]??0)+num(bass,'bass-alter')+12)%12:null,offset:num(e,'offset')/divisions}); }
      else if(e.localName==='note') { if(child(e,'grace')) continue; const chord=!!child(e,'chord'), duration=num(e,'duration')/divisions, beat=chord?lastPos:pos, pitch=child(e,'pitch'); const n={beat,dur:duration,rest:!!child(e,'rest'),chord,tie:children(e,'tie').map(x=>x.getAttribute('type'))}; if(pitch) {n.step=val(pitch,'step');n.alter=num(pitch,'alter');n.octave=num(pitch,'octave');n.midi=(n.octave+1)*12+pcs[n.step]+n.alter;}
        if(chord) {const previous=m.notes.findLast(x=>Math.abs(x.beat-beat)<1e-8 && !x.rest); if(previous && n.midi>previous.midi) Object.assign(previous,n,{chord:false});} else {m.notes.push(n);lastPos=pos;pos+=duration;max=Math.max(max,pos);}
      } else if(e.localName==='barline') {const repeat=child(e,'repeat'); if(repeat?.getAttribute('direction')==='forward') m.forward=true; if(repeat?.getAttribute('direction')==='backward') m.backward=true; const en=child(e,'ending'); if(en) {const type=en.getAttribute('type'); if(type==='start') {ending=en.getAttribute('number').split(/[,\s]+/).map(Number).filter(Number.isFinite);m.ending=ending;} else {m.ending=ending;ending=null;} }}
    }
    if(!m.ending && ending) m.ending=ending; m.duration=max; measures.push(m);
  }
  if(!measures.length) throw Error('缺少小节');
  const expanded=expandMeasures(measures); return {timeSignature,keyFifths,keyMode,divisions,parts:[{measures}],measures:expanded,pickup:measures[0].pickup?measures[0].duration:0};
}
