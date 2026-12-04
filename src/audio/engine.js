import { WorkletSynthesizer } from "/node_modules/spessasynth_lib/dist/index.js";
import { generate } from "../generators/index.js";
import { expand } from "../arrangement/expand.js";
import { createSynthMix, setMixGains, synthForChannel, setSaxVolume } from "./mix.js";
import { arrangeBar, saxForBar, pickupEvents } from "./arrangement.js";
import { beatSeconds, foldNote } from "./scheduler.js";

export class AudioEngine {
  constructor() {
    this.playing = false;
    this.position = null;
    this.stats = [];
    this.options = {};
  }
  async init() {
    if (this.synth) {
      await this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    await this.ctx.audioWorklet.addModule(
      "/node_modules/spessasynth_lib/dist/spessasynth_processor.min.js",
    );
    const response = await fetch("/assets/GeneralUser-GS.sf2");
    if (!response.ok)
      throw new Error("音色库缺失，请先运行初始化（npm run setup）。");
    const bank = await response.arrayBuffer();
    if (bank.byteLength < 20000000)
      throw new Error("音色库不完整，请重新运行初始化（npm run setup）。");
    ({ synth: this.synth, bassSynth: this.bassSynth, bus: this.bus } = await createSynthMix(this.ctx, WorkletSynthesizer, bank));
    this.master = this.bus.master;
    this.synth.programChange(0, 0);
    this.synth.programChange(2, 66);
    this.bassSynth.programChange(1, 32);
    await this.ctx.resume();
  }
  mix(options) {
    const activeBpm = this.options.bpm;
    this.options = { ...this.options, ...options };
    if (this.playing) this.options.bpm = activeBpm;
    if (!this.synth) return;
    setMixGains(this.bus, {...this.options, piano: 1}, this.ctx.currentTime);
    this.synth.controllerChange(
      0,
      10,
      Math.round(Number(this.options.pan ?? 64)),
    );
    this.synth.programChange(0, Number(this.options.pianoProgram ?? 0));
    this.bassSynth.programChange(1, Number(this.options.bassProgram ?? 32));
    setSaxVolume(this.synth, this.options);
  }
  async play(song, options = {}) {
    await this.init();
    this.stop();
    this.song = song;
    this.options = { ...options };
    this.mix(options);
    this.bars = expand(song, {
      choruses: Number(options.choruses) || 8,
      mode: options.mode || "normal",
      bandBars:
        options.mode === "custom" ? Number(options.bandBars) || 4 : undefined,
      soloBars:
        options.mode === "custom" ? Number(options.soloBars) || 4 : undefined,
      first: options.first,
      soloEvery: Number(options.soloEvery) || 2,
    });
    const baseLength = expand(song, { choruses: 1 }).length;
    const start = Math.max(0, Number(options.startBar || 0));
    this.queue = this.bars
      .map((bar, i) => ({ ...bar, songIndex: i % baseLength }))
      .filter(
        (b) =>
          (b.chorus > 1 || b.songIndex >= start) &&
          b.songIndex >= Number(options.rangeStart || 0) &&
          b.songIndex <= Number(options.rangeEnd ?? baseLength),
      );
    this.index = 0;
    this.cycle = 0;
    this.beat = 0;
    this.events = [];
    this.eventIndex = 0;
    this.timeline = [];
    this.countRemaining =
      options.intro === "none" || options.intro === "piano"
        ? 0
        : options.intro === "two"
          ? (song.beats || 4) * 2
          : 4;
    const pickup = Number(options.melody?.pickupBeats || 0);
    const needed = Math.ceil(pickup);
    this.silentCount = this.countRemaining < needed;
    this.countRemaining = options.intro === "piano" ? this.countRemaining : Math.max(this.countRemaining, needed);
    this.pickupCount = this.countRemaining;
    this.pickupEvents = pickupEvents(options.melody, this.countRemaining, {...options, barBeats:song.beats || 4});
    if (options.intro === "piano") {
      const intro = expand(song, { choruses: 1 })
        .slice(-2)
        .map((b) => ({ ...b, final: false, part: "band", intro: true }));
      this.queue.unshift(...intro);
    }
    this.nextTime = this.ctx.currentTime + 0.12;
    this.playing = true;
    this.tick();
    this.timer = setInterval(() => this.tick(), 25);
  }
  setBpm(bpm) {
    const value = Math.max(30, Math.min(320, Number(bpm) || 120));
    if (this.playing) this.pendingBpm = value; else this.options.bpm = value;
  }
  click(time, strong = false) {
    const osc = this.ctx.createOscillator(),
      gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(strong ? 1100 : 800, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, Number(this.options.metroVolume ?? 0.18)),
      time + 0.002,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + 0.05);
  }
  tick() {
    const horizon = this.ctx.currentTime + 0.1;
    while (this.playing && this.nextTime < horizon) {
      if (this.beat === 0 && this.pendingBpm != null && !this.countRemaining) { this.options.bpm = this.pendingBpm; this.pendingBpm = null; }
      const time = this.nextTime,
        seconds = beatSeconds(this.options.bpm || this.song.bpm);
      if (this.countRemaining > 0) {
        if (!this.silentCount) this.click(time, this.countRemaining === 1);
        const countBeat = this.pickupCount - this.countRemaining;
        for (const event of this.pickupEvents.filter(e => e.t >= countBeat && e.t < countBeat + 1)) {
          const at = time + (event.t - countBeat) * seconds;
          this.synth.noteOn(2, event.note, event.vel, {time:at});
          this.synth.noteOff(2, event.note, {time:at + event.dur * seconds});
        }
        this.timeline.push({ time, count: this.countRemaining });
        this.countRemaining--;
        this.nextTime += seconds;
        continue;
      }
      if (this.index >= this.queue.length) {
        if (this.options.infinite) {
          this.index = 0;
          this.cycle++;
        } else {
          this.playing = false;
          clearInterval(this.timer);
          this.endTime = time;
          break;
        }
      }
      const originalBar = this.queue[this.index];
      const bar = {...arrangeBar(this.cycle ? { ...originalBar, chorus: originalBar.chorus + this.cycle * (Number(this.options.choruses) || 8) } : originalBar, this.options), bpm: Number(this.options.bpm) || this.song.bpm};
      if (this.beat === 0) {
        let generationBar = bar;
        if (bar.part === "solo" && this.options.soloHint !== "silent")
          generationBar = { ...bar, part: "band", final: false };
        const next = this.queue[this.index + 1];
        const generationBars = [
          generationBar,
          ...(next ? [{ ...next, final: false }] : []),
        ];
        this.events = generate(
          generationBars,
          this.options.style === "auto" ? this.song.feel : this.options.style,
          Number(this.options.swing ?? 50),
          `${this.index}-${Date.now()}`,
        ).filter(
          (e) =>
            e.t >= 0 && e.t < bar.beats && (e.channel === 0 || e.channel === 1),
        );
        if (bar.part === "solo")
          this.events = this.events
            .filter((e) =>
              this.options.soloHint === "piano"
                ? e.channel === 0
                : this.options.soloHint === "bass"
                  ? e.channel === 1
                  : false,
            )
            .map((e) => ({
              ...e,
              vel:
                this.options.soloHint === "piano"
                  ? Math.round(e.vel * 0.45)
                  : e.vel,
            }));
        if (this.options.soloCue && bar.part === "band" && next?.part === "solo") {
          const cue = generate([{ ...bar, part: "band", final: false }], "ballad", 50, "cue")
            .filter(e => e.channel === 0).slice(0, 4)
            .map(e => ({ ...e, t: bar.beats - 1, dur: 0.3, vel: 65 }));
          this.events.push(...cue);
          this.events.sort((a, b) => a.t - b.t);
        }
        if (next && (next.chorus !== bar.chorus || bar.intro && !next.intro) && arrangeBar(next, this.options).head && this.options.melody)
          this.events.push(...pickupEvents(this.options.melody, bar.beats, {...this.options, barBeats:bar.beats}));
        this.events.push(...saxForBar(bar, {...this.options, feel: this.song.feel}, `sax-${bar.chorus}-${bar.songIndex}`));
        this.events.sort((a,b) => a.t-b.t);
        if (bar.intro) this.events = this.events.filter((e) => e.channel === 0 || e.channel === 2);
        this.eventIndex = 0;
      }
      this.timeline.push({ time, bar, beat: this.beat, index: this.index });
      const met = this.options.metronome;
      if (
        met === "all" ||
        (met === "first" && this.beat === 0) ||
        (met === "back" && (this.beat === 1 || this.beat === 3))
      )
        this.click(time, this.beat === 0);
      while (
        this.eventIndex < this.events.length &&
        this.events[this.eventIndex].t < this.beat + 1
      ) {
        const event = this.events[this.eventIndex++];
        const at = time + (event.t - this.beat) * seconds;
        const note = foldNote(
          event.note,
          event.channel,
          event.alreadyTransposed ? 0 : this.options.transpose,
        );
        const voice = synthForChannel(this.synth, this.bassSynth, event.channel);
        voice.noteOn(
          event.channel,
          note,
          Math.max(1, Math.min(127, event.vel)),
          { time: at },
        );
        voice.noteOff(event.channel, note, {
          time: at + Math.max(0.03, Math.min(event.dur, bar.beats - event.t) * seconds),
        });
        this.stats.push({ channel: event.channel, note });
      }
      this.nextTime += seconds;
      this.beat++;
      if (this.beat >= bar.beats) {
        this.beat = 0;
        this.index++;
        const following = this.queue[this.index];
        if (
          following &&
          following.chorus !== bar.chorus &&
          Number(this.options.speedStep) > 0
        )
          this.setBpm(
            Math.min(
              Number(this.options.speedTarget) || 320,
              Number(this.options.bpm) + Number(this.options.speedStep),
            ),
          );
      }
    }
  }
  current() {
    if (!this.ctx) return null;
    while (
      this.timeline?.length > 1 &&
      this.timeline[1].time <= this.ctx.currentTime
    )
      this.timeline.shift();
    return this.timeline?.[0]?.time <= this.ctx.currentTime
      ? this.timeline[0]
      : null;
  }
  async pause() {
    if (!this.playing) return;
    clearInterval(this.timer);
    this.playing = false;
    this.paused = true;
    await this.ctx.suspend();
  }
  async resume() {
    if (!this.paused) return;
    await this.ctx.resume();
    this.paused = false;
    this.playing = true;
    this.tick();
    this.timer = setInterval(() => this.tick(), 25);
  }
  stop() {
    clearInterval(this.timer);
    this.playing = false;
    this.paused = false;
    this.pendingBpm = null;
    if (this.synth) {
      this.ctx.resume();
      this.synth.stopAll(false);
      this.bassSynth.stopAll(false);
    }
    this.timeline = [];
  }
}
