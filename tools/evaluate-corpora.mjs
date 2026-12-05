import fs from 'node:fs';
import path from 'node:path';
import {normalizeTitle} from './lib/align.mjs';
const library=JSON.parse(fs.readFileSync('data/library.json')).filter(s=>s.source!=='Jazz Harmony Treebank');
const rows=JSON.parse(fs.readFileSync(process.env.JAZZ_TREEBANK_PATH||'data/upstream/JazzHarmonyTreebank/treebank.json'));
function similarity(a,b) {a=normalizeTitle(a);b=normalizeTitle(b);if(!a||!b)return 0;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]!==b[j-1]));prev=next;}return 1-prev[b.length]/Math.max(a.length,b.length);}
const uncertain=[];const seen=new Set();
const dir='data/upstream/irealb/kern/iRb_v1-0';const files=fs.readdirSync(dir).filter(x=>x.endsWith('.jazz'));const titles=files.map(x=>fs.readFileSync(path.join(dir,x),'utf8').match(/^!!!OTL:\s*(.+)$/m)?.[1]).filter(Boolean);
for(const title of [...rows.map(r=>r.title),...titles]) for(const song of library){const score=similarity(song.title,title);const id=JSON.stringify([song.title,title]);if(score>=.8&&score<=.95&&!seen.has(id)){seen.add(id);uncertain.push({a:song.title,b:title,score:Math.round(score*10000)/10000});}}
uncertain.sort((a,b)=>a.a.localeCompare(b.a)||a.b.localeCompare(b.b));fs.writeFileSync('data/dedupe-uncertain.json',JSON.stringify(uncertain,null,2)+'\n');
const occupied=new Set(library.map(x=>normalizeTitle(x.title)));console.log(JSON.stringify({treebank:rows.length,uncertain:uncertain.length,zenodoFiles:files.length,zenodoTitles:titles.length,zenodoUniqueNotExact:new Set(titles.map(normalizeTitle).filter(t=>t&&!occupied.has(t))).size},null,2));
