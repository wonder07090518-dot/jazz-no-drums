import puppeteer from 'puppeteer-core';
import { startServer } from './server.mjs';
const server = await startServer(0);
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try {
 const page = await browser.newPage();
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 const result = await page.evaluate(async () => {
   const {exportWav}=await import('/src/audio/export.js');
   const songs=await (await fetch('/data/library.json')).json();
   const song=songs.find(s=>s.title==='Autumn Leaves');
   const base={choruses:1,mode:'normal',rangeStart:0,rangeEnd:7,startBar:0,bpm:130,intro:'none',style:'swing',swing:50,metronome:'none',pianoProgram:0,bassProgram:32,pan:64,transpose:0,master:.8,piano:0,bass:1.4};
   async function run(opts) {const wav=await exportWav(song,opts); const d=new DataView(wav); let sum=0,peak=0;for(let i=44;i<d.byteLength;i+=2){const x=d.getInt16(i,true)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));}return {rms:Math.sqrt(sum/((d.byteLength-44)/2)),peak};}
   return {bass:await run(base),silence:await run({...base,bass:0}),piano:await run({...base,piano:.7,bass:0})};
 });
 console.log(JSON.stringify(result));
} finally {await browser.close();server.close();}
