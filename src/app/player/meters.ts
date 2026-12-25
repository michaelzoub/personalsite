// A media element can only be bound to one Web Audio source across scene mounts.
const graphs = new WeakMap<HTMLAudioElement, ReturnType<typeof graph>>();

function graph(audio: HTMLAudioElement) {
  const context = new AudioContext();
  const source = context.createMediaElementSource(audio);
  source.connect(context.destination);
  const splitter = context.createChannelSplitter(2);
  source.connect(splitter);
  const channels = [0, 1].map(i => {
    const analyser = context.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.72;
    splitter.connect(analyser, i);
    return analyser;
  });
  const samples = new Float32Array(4096);
  const bins = new Float32Array(2048);
  const levels = [0, 0];
  const spectrum = new Float32Array(64);
  // Logarithmic bands from 30 Hz to 18 kHz, pooled across both channels.
  const edges = Array.from({ length: 65 }, (_, i) =>
    Math.min(bins.length - 1, Math.round(30 * 600 ** (i / 64) * 4096 / context.sampleRate)),
  );
  function read() {
    spectrum.fill(0);
    channels.forEach((channel, i) => {
      channel.getFloatTimeDomainData(samples);
      let power = 0;
      for (const sample of samples) power += sample * sample;
      const db = 10 * Math.log10(power / samples.length);
      const level = Math.min(1, Math.max(0, 1 + db / 48));
      levels[i] += (level - levels[i]) * (level > levels[i] ? 0.65 : 0.2);
      channel.getFloatFrequencyData(bins);
      for (let b = 0; b < spectrum.length; b++) {
        const end = Math.max(edges[b] + 1, edges[b + 1]);
        for (let k = edges[b]; k < end; k++) {
          spectrum[b] = Math.max(spectrum[b], Math.min(1, (bins[k] + 90) / 85));
        }
      }
    });
    return { levels, spectrum };
  }
  return { context, read };
}

export function attachMeters(audio: HTMLAudioElement) {
  let meter = graphs.get(audio);
  function enable() {
    if (!window.AudioContext) return;
    if (!meter) {
      meter = graph(audio);
      graphs.set(audio, meter);
    }
    if (meter.context.state === "suspended") void meter.context.resume();
  }
  window.addEventListener("pointerdown", enable, true);
  window.addEventListener("keydown", enable, true);
  audio.addEventListener("playing", enable);
  return {
    read: () => audio.paused ? undefined : meter?.read(),
    dispose() {
      window.removeEventListener("pointerdown", enable, true);
      window.removeEventListener("keydown", enable, true);
      audio.removeEventListener("playing", enable);
      void meter?.context.suspend();
    },
  };
}
