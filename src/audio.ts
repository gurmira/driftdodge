let audioEnabled = true;
let musicMuted = false;
let audioContext: AudioContext | undefined;
let musicSource: AudioBufferSourceNode | undefined;
let musicGain: GainNode | undefined;

export function isMusicMuted(): boolean {
  return musicMuted;
}

export function setMusicMuted(muted: boolean): void {
  musicMuted = muted;
  if (!audioContext || !musicGain) {
    if (!muted && audioEnabled) startBackgroundMusic();
    return;
  }

  musicGain.gain.setTargetAtTime(muted ? 0 : 0.08, audioContext.currentTime, 0.08);
  if (!muted && audioEnabled && audioContext.state === "suspended") {
    void audioContext.resume().catch((error: unknown) => {
      console.warn("Unable to resume background music.", error);
    });
  }
}

export function setAudioEnabled(enabled: boolean): void {
  audioEnabled = enabled;
  if (!enabled) {
    if (!audioContext) return;
    if (musicGain) musicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.04);
    if (audioContext.state === "running") {
      void audioContext.suspend().catch((error: unknown) => {
        console.warn("Unable to pause game audio.", error);
      });
    }
    return;
  }

  if (!audioContext) {
    startBackgroundMusic();
    return;
  }

  if (musicGain) {
    musicGain.gain.setTargetAtTime(musicMuted ? 0 : 0.08, audioContext.currentTime, 0.08);
  }
  if (audioContext.state === "suspended") {
    void audioContext.resume().catch((error: unknown) => {
      console.warn("Unable to resume game audio.", error);
    });
  }
}

function getAudioContext(): AudioContext | undefined {
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return undefined;

  try {
    audioContext ??= new AudioContextConstructor();
    return audioContext;
  } catch (error) {
    console.warn("Unable to initialize game audio.", error);
    return undefined;
  }
}

export function startBackgroundMusic(): void {
  if (!audioEnabled || musicMuted || musicSource) return;
  const context = getAudioContext();
  if (!context) return;

  try {
    const noteDuration = 0.25;
    const melody = [
      523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46,
      523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 587.33,
    ];
    const sampleRate = context.sampleRate;
    const duration = melody.length * noteDuration;
    const buffer = context.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    const samples = buffer.getChannelData(0);

    for (let index = 0; index < samples.length; index += 1) {
      const time = index / sampleRate;
      const step = Math.floor(time / noteDuration);
      const localTime = time - step * noteDuration;
      const frequency = melody[step];
      const phase = (time * frequency) % 1;
      const pulse = phase < 0.5 ? 1 : -1;
      const envelope = Math.min(1, localTime * 70) * Math.exp(-localTime * 3.8);
      const bassFrequency = melody[Math.floor(step / 4) * 4] / 2;
      const bassEnvelope = Math.min(1, localTime * 45) * Math.exp(-localTime * 2.4);
      samples[index] =
        (pulse * 0.18 + Math.sin(2 * Math.PI * frequency * time) * 0.42) * envelope +
        Math.sin(2 * Math.PI * bassFrequency * time) * bassEnvelope * 0.12;
    }

    musicSource = context.createBufferSource();
    musicGain = context.createGain();
    musicSource.buffer = buffer;
    musicSource.loop = true;
    musicGain.gain.value = musicMuted ? 0 : 0.08;
    musicSource.connect(musicGain);
    musicGain.connect(context.destination);
    musicSource.start();
    if (context.state === "suspended") {
      void context.resume().catch((error: unknown) => {
        console.warn("Unable to start background music.", error);
      });
    }
  } catch (error) {
    musicSource = undefined;
    musicGain = undefined;
    console.warn("Unable to create background music.", error);
  }
}

export function pauseGameAudio(): void {
  if (!audioContext || audioContext.state !== "running") return;
  void audioContext.suspend().catch((error: unknown) => {
    console.warn("Unable to pause game audio.", error);
  });
}

export function resumeGameAudio(): void {
  if (!audioEnabled || !audioContext || audioContext.state !== "suspended") return;
  void audioContext.resume().catch((error: unknown) => {
    console.warn("Unable to resume game audio.", error);
  });
}

export function playTone(frequency: number, duration: number, waveform: OscillatorType = "sine"): void {
  if (!audioEnabled) return;
  const context = getAudioContext();
  if (!context) return;

  try {
    if (context.state === "suspended") {
      void context.resume().catch((error: unknown) => {
        console.warn("Unable to resume game audio for a sound effect.", error);
      });
    }

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch (error) {
    console.warn("Unable to play the game sound.", error);
  }
}
