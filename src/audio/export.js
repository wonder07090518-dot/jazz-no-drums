import { WorkletSynthesizer } from "/node_modules/spessasynth_lib/dist/index.js";
import { expand } from "../arrangement/expand.js";
import { generate } from "../generators/index.js";
import { createSynthMix, setMixGains, synthForChannel, setSaxVolume } from "./mix.js";
import { arrangeBar, saxForBar, pickupEvents } from "./arrangement.js";
import { beatSeconds, foldNote } from "./scheduler.js";

export async function exportWav(song, options) {
  if (options.infinite) throw Error("无限循环没有结束位置，请先关闭无限循环。");
  const all = expand(song, { choruses: Number(options.choruses) || 8, mode: options.mode, bandBars: options.mode === "custom" ? Number(options.bandBars) : undefined, soloBars: options.mode === "custom" ? Number(options.soloBars) : undefined, first: options.first, soloEvery: Number(options.soloEvery) || 2 });
  const count = expand(song).length;
  const bars = all.filter((b, i) => i % count >= options.rangeStart && i % count <= options.rangeEnd && (b.chorus > 1 || i % count >= options.startBar));
  let bpm = Number(options.bpm), time = 0.5;
  const clicks = [];
  const schedule = [];
  const clickBeats = options.intro === "count" ? 4 : options.intro === "two" ? 2 * song.beats : 0;
  const introBeats = options.intro === "piano" ? 0 : Math.max(clickBeats, Math.ceil(Number(options.melody?.pickupBeats || 0)));
  for (let beat = 0; beat < clickBeats; beat++) clicks.push(time + beat * beatSeconds(bpm));
  for (const e of pickupEvents(options.intro === "piano" ? null : options.melody, introBeats, {...options, barBeats:song.beats || 4})) schedule.push({...e,at:time+e.t*beatSeconds(bpm),duration:e.dur*beatSeconds(bpm)});
  time += introBeats * beatSeconds(bpm);
  const pianoIntro = options.intro === "piano" ? expand(song).slice(-2) : [];
  for (const [introIndex, bar] of pianoIntro.entries()) {
    const seconds = beatSeconds(bpm);
    for (const e of generate([{...bar,final:false,part:"band"}], options.style === "auto" ? song.feel : options.style, Number(options.swing), "intro").filter(e => e.channel === 0)) schedule.push({...e, at:time + e.t * seconds,duration:e.dur * seconds});
    if (introIndex === pianoIntro.length - 1) for (const e of pickupEvents(options.melody, bar.beats, {...options,barBeats:bar.beats})) schedule.push({...e,at:time+e.t*seconds,duration:e.dur*seconds});
    time += bar.beats * seconds;
  }
  for (let i = 0; i < bars.length; i++) {
    const bar = arrangeBar({...bars[i], songIndex: all.indexOf(bars[i]) % count}, options);
    if (i && bar.chorus !== bars[i-1].chorus && Number(options.speedStep)) bpm = Math.min(Number(options.speedTarget) || 320, bpm + Number(options.speedStep));
    bar.bpm = bpm;
    const seconds = beatSeconds(bpm);
    for (let beat = 0; beat < bar.beats; beat++) if (options.metronome === "all" || options.metronome === "first" && beat === 0 || options.metronome === "back" && (beat === 1 || beat === 3)) clicks.push(time + beat * seconds);
    const source = bar.part === "solo" && options.soloHint !== "silent" ? {...bar, part:"band", final:false} : bar;
    let events = generate([source, ...(bars[i+1] ? [{...bars[i+1], final:false}] : [])], options.style === "auto" ? song.feel : options.style, Number(options.swing), `export-${i}`).filter(e => e.t >= 0 && e.t < bar.beats && (e.channel === 0 || e.channel === 1));
    if (bar.part === "solo") events = events.filter(e => options.soloHint === "piano" ? e.channel === 0 : options.soloHint === "bass" ? e.channel === 1 : false).map(e => ({...e, vel: options.soloHint === "piano" ? Math.round(e.vel * .45) : e.vel}));
    if (options.soloCue && bar.part === "band" && bars[i+1]?.part === "solo") events.push(...generate([{...bar,final:false}], "ballad", 50, "cue").filter(e => e.channel === 0).slice(0,4).map(e=>({...e,t:bar.beats-1,dur:.3,vel:65})));
    if (bars[i+1] && bars[i+1].chorus !== bar.chorus && arrangeBar(bars[i+1], options).head && options.melody) events.push(...pickupEvents(options.melody, bar.beats, {...options,barBeats:bar.beats}));
    events.push(...saxForBar(bar, {...options, feel:song.feel}, `sax-${bar.chorus}-${bar.songIndex}`));
    for (const e of events) schedule.push({ ...e, at:time + e.t * seconds, duration:e.dur * seconds });
    time += bar.beats * seconds;
  }
  options.onSchedule?.(schedule);
  if (!bars.length) throw Error("所选范围没有小节。");
  if (time > 1800) throw Error("导出时长超过 30 分钟，请减少遍数。");
  const rate = 44100, ctx = new OfflineAudioContext(2, Math.ceil((time + 2) * rate), rate);
  await ctx.audioWorklet.addModule("/node_modules/spessasynth_lib/dist/spessasynth_processor.min.js");
  const bank = await (await fetch("/assets/GeneralUser-GS.sf2")).arrayBuffer();
  const { synth, bassSynth, bus } = await createSynthMix(ctx, WorkletSynthesizer, bank);
  setMixGains(bus, {...options, piano: 1}); const gain = bus.master;
  synth.programChange(0, Number(options.pianoProgram ?? 0)); bassSynth.programChange(1, Number(options.bassProgram ?? 32));
  synth.programChange(2, 66); setSaxVolume(synth, options);
  synth.controllerChange(0, 10, Number(options.pan ?? 64));
  for (const at of clicks) { const osc = ctx.createOscillator(), clickGain = ctx.createGain(); osc.type = "triangle"; osc.frequency.value = 800; clickGain.gain.setValueAtTime(0.0001, at); clickGain.gain.exponentialRampToValueAtTime(Math.max(.0002,Number(options.metroVolume)),at+.002); clickGain.gain.exponentialRampToValueAtTime(.0001,at+.045); osc.connect(clickGain).connect(gain); osc.start(at); osc.stop(at+.05); }
  for (const e of schedule) { const note = foldNote(e.note, e.channel, e.alreadyTransposed ? 0 : options.transpose); synthForChannel(synth,bassSynth,e.channel).noteOn(e.channel,note,e.vel,{time:e.at}); synthForChannel(synth,bassSynth,e.channel).noteOff(e.channel,note,{time:e.at+Math.max(.03,e.duration)}); }
  await Promise.all([synth.getSnapshot(), bassSynth.getSnapshot()]);
  const audio = await ctx.startRendering(), length = audio.length, buffer = new ArrayBuffer(44 + length * 4), view = new DataView(buffer);
  const text = (at,s) => [...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
  text(0,"RIFF"); view.setUint32(4,36+length*4,true); text(8,"WAVEfmt "); view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,2,true); view.setUint32(24,rate,true); view.setUint32(28,rate*4,true); view.setUint16(32,4,true); view.setUint16(34,16,true); text(36,"data"); view.setUint32(40,length*4,true);
  const left=audio.getChannelData(0), right=audio.getChannelData(1); for(let i=0;i<length;i++) for(let c=0;c<2;c++) {const x=Math.max(-1,Math.min(1,c ? right[i] : left[i])); view.setInt16(44+i*4+c*2,x<0?x*32768:x*32767,true);}
  return buffer;
}
