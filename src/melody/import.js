export function parseMidi(buffer, beats = 4, pickup = 0, transpose = 0) {
 const d = new DataView(buffer), u = new Uint8Array(buffer), str = (i,n) => String.fromCharCode(...u.slice(i,i+n));
 if (str(0,4) !== 'MThd' || d.getUint16(12) & 0x8000) throw Error('不支持的 MIDI 文件');
 const division = d.getUint16(12); let pos = 8 + d.getUint32(4), tracks = [];
 const vlq = () => { let v=0,b; do { if(pos>=u.length) throw Error('MIDI 文件不完整'); b=u[pos++]; v=(v<<7)|(b&127); } while(b&128); return v; };
 while(pos+8<=u.length) { const type=str(pos,4), len=d.getUint32(pos+4); pos+=8; const end=pos+len; if(end>u.length) throw Error('MIDI 文件不完整'); if(type !== 'MTrk') {pos=end;continue;} let tick=0,status=0,active=new Map(), notes=[];
  while(pos<end) { tick+=vlq(); let b=u[pos++]; if(b<128){if(!status) throw Error('MIDI 状态无效');pos--;}else status=b;
   if(status===255){pos++;const size=vlq();pos+=size;continue;} if(status===240||status===247){const size=vlq();pos+=size;continue;}
   const kind=status&240, channel=status&15, a=u[pos++], v=kind===192||kind===208?0:u[pos++]; const key=channel*128+a;
   if(kind===144 && v>0){if(!active.has(key)) active.set(key,[]);active.get(key).push(tick);} else if(kind===128 || kind===144 && v===0){const start=active.get(key)?.shift();if(start!==undefined && tick>start) notes.push({time:start/division,dur:(tick-start)/division,note:a+transpose});}
  } tracks.push(notes); pos=end;
 }
 const best=tracks.sort((a,b)=>b.length-a.length)[0]; if(!best?.length) throw Error('没有找到音符');
 const notes=best.map(n=>{const t=n.time-pickup, bar=Math.floor(t/beats);return {bar,beat:t-bar*beats,dur:n.dur,note:n.note};});
 return {notes, pickupBeats:pickup, bars:Math.max(1,...notes.map(n=>n.bar+1))};
}
export function parseMusicXml(text, beats=4, pickup=0, transpose=0) {
 const doc=new DOMParser().parseFromString(text,'application/xml'); if(doc.querySelector('parsererror')) throw Error('MusicXML 无效');
 const measures=doc.querySelectorAll('part:first-of-type > measure'); let divisions=1; const notes=[]; const pc={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 measures.forEach((measure,i)=>{let pos=0,last=0; for(const node of measure.children){if(node.localName==='attributes') divisions=Number(node.querySelector('divisions')?.textContent)||divisions; else if(node.localName==='backup') pos-=Number(node.querySelector('duration')?.textContent||0)/divisions; else if(node.localName==='forward') pos+=Number(node.querySelector('duration')?.textContent||0)/divisions; else if(node.localName==='note' && !node.querySelector('grace')) {const dur=Number(node.querySelector('duration')?.textContent||0)/divisions, chord=!!node.querySelector('chord'), at=chord?last:pos, pitch=node.querySelector('pitch');if(pitch){const step=pitch.querySelector('step')?.textContent, octave=Number(pitch.querySelector('octave')?.textContent), alter=Number(pitch.querySelector('alter')?.textContent||0), t=i*beats+at-pickup, bar=Math.floor(t/beats); notes.push({bar,beat:t-bar*beats,dur,note:(octave+1)*12+pc[step]+alter+transpose});} if(!chord){last=pos;pos+=dur;}} }});
 if(!notes.length) throw Error('没有找到音符');return {notes,pickupBeats:pickup,bars:measures.length};
}
