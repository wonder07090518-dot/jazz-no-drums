export const DEFAULT_BASS = 0.35;
export function migrateMixSettings(settings) {
  return Object.fromEntries(Object.entries(settings).map(([key, value]) => [key,
    value && typeof value === 'object' && !Array.isArray(value)
      ? { ...value, bass: value.bass ?? DEFAULT_BASS, mixVersion: 3 }
      : value]));
}
export function createMix(ctx, synth, bassSynth) {
  const master = ctx.createGain(), piano = ctx.createGain(), bass = ctx.createGain();
  const low = ctx.createBiquadFilter(), presence = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), compressor = ctx.createDynamicsCompressor(), pianoEq = ctx.createBiquadFilter();
  low.type = 'peaking'; low.frequency.value = 100; low.Q.value = 0.8; low.gain.value = 3;
  presence.type = 'peaking'; presence.frequency.value = 800; presence.Q.value = 1; presence.gain.value = 2.5;
  high.type = 'highshelf'; high.frequency.value = 3000; high.gain.value = -2;
  compressor.threshold.value = -18; compressor.ratio.value = 3; compressor.attack.value = .01; compressor.release.value = .12;
  pianoEq.type = 'peaking'; pianoEq.frequency.value = 800; pianoEq.Q.value = 1; pianoEq.gain.value = -2;
  synth.connect(pianoEq); pianoEq.connect(piano).connect(master);
  bassSynth.connect(low); low.connect(presence).connect(high).connect(compressor).connect(bass).connect(master);
  master.connect(ctx.destination);
  return { master, piano, bass };
}
export function setMixGains(bus, options, at = 0) {
  for (const [name, fallback, max] of [['master', .8, 1], ['piano', 1, 1], ['bass', DEFAULT_BASS, 2]]) {
    const value = Math.max(0, Math.min(max, Number(options[name] ?? fallback) || 0));
    bus[name].gain.setTargetAtTime(value, at, .02);
  }
}

export async function createSynthMix(ctx, WorkletSynthesizer, bank) {
  const synth = new WorkletSynthesizer(ctx), bassSynth = new WorkletSynthesizer(ctx);
  await Promise.all([synth.soundBankManager.addSoundBank(bank.slice(0), "main"), bassSynth.soundBankManager.addSoundBank(bank.slice(0), "main")]);
  await Promise.all([synth.isReady, bassSynth.isReady]);
  return { synth, bassSynth, bus: createMix(ctx, synth, bassSynth) };
}
export function synthForChannel(synth, bassSynth, channel) { return channel === 1 ? bassSynth : synth; }
export function setSaxVolume(synth, options) {
  const volume = options.saxEnabled === false ? 0 : Math.max(0, Math.min(127, Math.round(Number(options.sax ?? 0.85) * 127)));
  synth.controllerChange(2, 7, volume);
  synth.controllerChange(0, 7, Math.round(Math.max(0, Math.min(1, Number(options.piano ?? .7))) * 127));
}
