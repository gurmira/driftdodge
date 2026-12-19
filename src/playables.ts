import { DEFAULT_EQUIPPED, DEFAULT_OWNED, getCosmetic, type CosmeticSlot } from "./cosmetics";
import { setAudioEnabled } from "./audio";

export interface PlayerProgress {
  bestScore: number;
  coins: number;
  ownedCosmetics: string[];
  equippedCosmetics: Record<CosmeticSlot, string>;
}

interface YouTubeGameSdk {
  IN_PLAYABLES_ENV: boolean;
  game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  engagement: {
    sendScore(score: { value: number }): Promise<void>;
  };
  system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (isAudioEnabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
  health?: {
    logWarning(): void;
  };
}

declare global {
  interface Window {
    ytgame?: YouTubeGameSdk;
  }
}

const SAVE_KEY = "drift-dodge-player-progress";
const LEGACY_BEST_SCORE_KEY = "drift-dodge-best-score";

export function createDefaultProgress(): PlayerProgress {
  return {
    bestScore: 0,
    coins: 0,
    ownedCosmetics: [...DEFAULT_OWNED],
    equippedCosmetics: { ...DEFAULT_EQUIPPED },
  };
}

function isValidNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeProgress(value: unknown): PlayerProgress {
  const progress = createDefaultProgress();
  if (!isRecord(value)) return progress;

  if (isValidNonNegativeInteger(value.bestScore)) progress.bestScore = value.bestScore;
  if (isValidNonNegativeInteger(value.coins)) progress.coins = value.coins;

  const owned = new Set(DEFAULT_OWNED);
  if (Array.isArray(value.ownedCosmetics)) {
    for (const id of value.ownedCosmetics) {
      if (typeof id === "string" && getCosmetic(id)) owned.add(id);
    }
  }
  progress.ownedCosmetics = [...owned];

  if (isRecord(value.equippedCosmetics)) {
    for (const slot of Object.keys(DEFAULT_EQUIPPED) as CosmeticSlot[]) {
      const id = value.equippedCosmetics[slot];
      if (typeof id !== "string") continue;
      const cosmetic = getCosmetic(id);
      if (cosmetic?.slot === slot && owned.has(id)) progress.equippedCosmetics[slot] = id;
    }
  }

  return progress;
}

function reportSdkWarning(message: string, error: unknown): void {
  console.warn(message, error);
  try {
    window.ytgame?.health?.logWarning();
  } catch (healthError) {
    console.warn("YouTube Playables health warning could not be recorded.", healthError);
  }
}

function getLegacyBestScore(): number {
  try {
    const value = Number(window.localStorage.getItem(LEGACY_BEST_SCORE_KEY) ?? "0");
    return isValidNonNegativeInteger(value) ? value : 0;
  } catch (error) {
    console.warn("Unable to read the previous high score.", error);
    return 0;
  }
}

function getLocalProgress(): PlayerProgress {
  const legacyBestScore = getLegacyBestScore();
  try {
    const serialized = window.localStorage.getItem(SAVE_KEY);
    if (!serialized) return { ...createDefaultProgress(), bestScore: legacyBestScore };
    const progress = sanitizeProgress(JSON.parse(serialized));
    progress.bestScore = Math.max(progress.bestScore, legacyBestScore);
    return progress;
  } catch (error) {
    console.warn("Unable to load saved player progress; starting with defaults.", error);
    return { ...createDefaultProgress(), bestScore: legacyBestScore };
  }
}

function restoreRemoteProgress(serialized: string, localProgress: PlayerProgress): PlayerProgress {
  if (!serialized) return localProgress;
  const progress = sanitizeProgress(JSON.parse(serialized));
  progress.bestScore = Math.max(progress.bestScore, localProgress.bestScore);
  return progress;
}

export interface PlayablesCallbacks {
  pause(): void;
  resume(): void;
}

export function connectPlayables(callbacks: PlayablesCallbacks): Promise<PlayerProgress> {
  const sdk = window.ytgame;
  if (!sdk || !sdk.IN_PLAYABLES_ENV) {
    return Promise.resolve(getLocalProgress());
  }

  try {
    sdk.system.onPause(callbacks.pause);
    sdk.system.onResume(callbacks.resume);
    setAudioEnabled(sdk.system.isAudioEnabled());
    sdk.system.onAudioEnabledChange(setAudioEnabled);
  } catch (error) {
    reportSdkWarning("YouTube Playables system events could not be initialized.", error);
  }

  const firstFrame = new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          sdk.game.firstFrameReady();
        } catch (error) {
          reportSdkWarning("YouTube Playables first frame could not be reported.", error);
        }
        resolve();
      });
    });
  });

  const localProgress = getLocalProgress();
  const loadedProgress = Promise.resolve()
    .then(() => sdk.game.loadData())
    .then((serialized) => restoreRemoteProgress(serialized, localProgress))
    .catch((error: unknown) => {
      reportSdkWarning("YouTube Playables save data could not be loaded; using local progress.", error);
      return localProgress;
    });

  return Promise.all([loadedProgress, firstFrame]).then(([progress]) => progress);
}

export function notifyPlayableGameReady(): void {
  const sdk = window.ytgame;
  if (!sdk || !sdk.IN_PLAYABLES_ENV) return;
  try {
    sdk.game.gameReady();
  } catch (error) {
    reportSdkWarning("YouTube Playables game readiness could not be reported.", error);
  }
}

export function savePlayerProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn("Unable to save player progress locally.", error);
  }

  const sdk = window.ytgame;
  if (!sdk || !sdk.IN_PLAYABLES_ENV) return;

  void sdk.game.saveData(JSON.stringify(progress)).catch((error: unknown) => {
    reportSdkWarning("YouTube Playables save data could not be written.", error);
  });
}

export function submitScore(score: number): void {
  const sdk = window.ytgame;
  if (!sdk || !sdk.IN_PLAYABLES_ENV) return;

  void sdk.engagement.sendScore({ value: score }).catch((error: unknown) => {
    reportSdkWarning("The score could not be submitted to YouTube Playables.", error);
  });
}
