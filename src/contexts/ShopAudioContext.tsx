import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_AMBIENCE_SETTINGS,
  DEFAULT_VINYL_BGM,
} from '../data/shopContent';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  fetchAmbienceSettings,
  fetchVinylBgm,
} from '../services/firestore';
import type { AmbienceSettings, VinylBgmSettings } from '../types/library';
import { extractYouTubeVideoId, parseAudioSource } from '../utils/audioEmbed';
import { playDoorEnterSfx, playPaperFlipSfx } from '../utils/pageFlipSound';

const AUDIO_PREFS_KEY = 'mephistonilgul_audio_mixer_v1';

interface StoredAudioPrefs {
  bgmVolume: number;
  ambienceVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
}

const DEFAULT_PREFS: StoredAudioPrefs = {
  bgmVolume: 0.45,
  ambienceVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.5,
};

function loadAudioPrefs(): StoredAudioPrefs {
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<StoredAudioPrefs>;
    return {
      bgmVolume:
        typeof p.bgmVolume === 'number'
          ? Math.max(0, Math.min(1, p.bgmVolume))
          : DEFAULT_PREFS.bgmVolume,
      ambienceVolume:
        typeof p.ambienceVolume === 'number'
          ? Math.max(0, Math.min(1, p.ambienceVolume))
          : DEFAULT_PREFS.ambienceVolume,
      sfxEnabled:
        typeof p.sfxEnabled === 'boolean'
          ? p.sfxEnabled
          : DEFAULT_PREFS.sfxEnabled,
      sfxVolume:
        typeof p.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, p.sfxVolume))
          : DEFAULT_PREFS.sfxVolume,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveAudioPrefs(prefs: StoredAudioPrefs): void {
  try {
    window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface YTPlayerInstance {
  playVideo?: () => void;
  pauseVideo?: () => void;
  unMute?: () => void;
  mute?: () => void;
  setVolume?: (volume: number) => void;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  loadVideoById?: (opts: { videoId: string }) => void;
  cueVideoById?: (opts: { videoId: string }) => void;
  destroy?: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    config: {
      height: string | number;
      width: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

function safePlayYouTube(
  player: YTPlayerInstance | null,
  volume: number
): void {
  if (!player) return;
  try {
    if (typeof player.unMute === 'function') player.unMute();
    if (typeof player.setVolume === 'function') {
      player.setVolume(Math.round(volume * 100));
    }
    if (typeof player.playVideo === 'function') player.playVideo();
  } catch {
    // Ignore transient player state errors
  }
}

function safePauseYouTube(player: YTPlayerInstance | null): void {
  if (!player) return;
  try {
    if (typeof player.pauseVideo === 'function') player.pauseVideo();
  } catch {
    // Ignore transient player state errors
  }
}

function safeVolumeYouTube(
  player: YTPlayerInstance | null,
  volume: number
): void {
  if (!player) return;
  try {
    if (typeof player.setVolume === 'function') {
      player.setVolume(Math.round(volume * 100));
    }
  } catch {
    // Ignore transient player state errors
  }
}

const AMBIENT_CHORDS = [
  [220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66],
  [174.61, 220.0, 261.63],
  [164.81, 246.94, 329.63],
];

// Valid offscreen non-zero YouTube host style (so browsers ALWAYS allow audio playback)
const OFFSCREEN_YT_STYLE: React.CSSProperties = {
  position: 'fixed',
  bottom: '-300px',
  right: '-300px',
  width: '200px',
  height: '200px',
  opacity: 0.01,
  pointerEvents: 'none',
  overflow: 'hidden',
  zIndex: -1,
};

interface ShopAudioContextValue {
  // Channel 1: Gramophone / Vinyl BGM
  bgm: VinylBgmSettings;
  isBgmPlaying: boolean;
  bgmVolume: number;
  toggleBgm: () => void;
  setBgmPlaying: (playing: boolean) => void;
  setBgmVolume: (vol: number) => void;

  // Channel 2: London Rain & Carriage Ambience (YouTube)
  ambience: AmbienceSettings;
  isAmbiencePlaying: boolean;
  ambienceVolume: number;
  toggleAmbience: () => void;
  setAmbiencePlaying: (playing: boolean) => void;
  setAmbienceVolume: (vol: number) => void;

  // Channel 3: Page Flip SFX
  sfxEnabled: boolean;
  sfxVolume: number;
  setSfxEnabled: (enabled: boolean) => void;
  setSfxVolume: (vol: number) => void;
  playPageFlip: () => void;

  // Unlock audio & auto-start Ambience + Gramophone BGM when user clicks "Mở cửa"
  enterShopWithAudio: () => void;

  // Refresh settings after admin edits
  refreshAudioSettings: () => Promise<void>;
}

const ShopAudioContext = createContext<ShopAudioContextValue | null>(null);

export function ShopAudioProvider({ children }: { children: ReactNode }) {
  const initialPrefs = useRef<StoredAudioPrefs>(loadAudioPrefs());

  const [bgm, setBgm] = useState<VinylBgmSettings>(DEFAULT_VINYL_BGM);
  const [ambience, setAmbience] = useState<AmbienceSettings>(
    DEFAULT_AMBIENCE_SETTINGS
  );

  const [isBgmPlaying, setIsBgmPlaying] = useState(false);
  const [bgmVolume, setBgmVolumeState] = useState(initialPrefs.current.bgmVolume);

  const [isAmbiencePlaying, setIsAmbiencePlaying] = useState(false);
  const [ambienceVolume, setAmbienceVolumeState] = useState(
    initialPrefs.current.ambienceVolume
  );

  const [sfxEnabled, setSfxEnabledState] = useState(
    initialPrefs.current.sfxEnabled
  );
  const [sfxVolume, setSfxVolumeState] = useState(
    initialPrefs.current.sfxVolume
  );

  // Refs for persistent hidden players
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const webAudioCtxRef = useRef<AudioContext | null>(null);
  const webGainRef = useRef<GainNode | null>(null);
  const chordTimerRef = useRef<number | null>(null);

  const bgmYtHostRef = useRef<HTMLDivElement>(null);
  const bgmYtPlayerRef = useRef<YTPlayerInstance | null>(null);
  const bgmYtReadyRef = useRef(false);
  const bgmYtLoadedIdRef = useRef('');

  const ambYtHostRef = useRef<HTMLDivElement>(null);
  const ambYtPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ambYtReadyRef = useRef(false);
  const ambYtLoadedIdRef = useRef('');

  const isBgmPlayingRef = useRef(isBgmPlaying);
  const bgmVolRef = useRef(bgmVolume);
  const isAmbPlayingRef = useRef(isAmbiencePlaying);
  const ambVolRef = useRef(ambienceVolume);
  isBgmPlayingRef.current = isBgmPlaying;
  bgmVolRef.current = bgmVolume;
  isAmbPlayingRef.current = isAmbiencePlaying;
  ambVolRef.current = ambienceVolume;

  // Persist audio mixer preferences in localStorage
  useEffect(() => {
    saveAudioPrefs({
      bgmVolume,
      ambienceVolume,
      sfxEnabled,
      sfxVolume,
    });
  }, [bgmVolume, ambienceVolume, sfxEnabled, sfxVolume]);

  // Fetch BGM & Ambience config from Firestore once at app root
  const refreshAudioSettings = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    const [bgmRes, ambRes] = await Promise.allSettled([
      fetchVinylBgm(),
      fetchAmbienceSettings(),
    ]);
    if (bgmRes.status === 'fulfilled' && bgmRes.value) {
      setBgm(bgmRes.value);
    }
    if (ambRes.status === 'fulfilled' && ambRes.value) {
      setAmbience(ambRes.value);
    }
  }, []);

  useEffect(() => {
    void refreshAudioSettings();
  }, [refreshAudioSettings]);

  const parsedBgm = parseAudioSource(bgm.audioUrl);
  const ambienceVideoId =
    extractYouTubeVideoId(ambience?.videoId || ambience?.youtubeUrl) ||
    DEFAULT_AMBIENCE_SETTINGS.videoId;
  const bgmYtVideoId = parsedBgm.kind === 'youtube' ? parsedBgm.videoId : '';

  // ==================== CHANNEL 1: GRAMOPHONE / VINYL BGM ====================
  // 1a. Direct MP3 / audio URL
  useEffect(() => {
    if (parsedBgm.kind !== 'direct') return;
    const el = bgmAudioRef.current;
    if (!el) return;
    el.volume = bgmVolume;
    if (isBgmPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [parsedBgm.kind, parsedBgm, isBgmPlaying, bgmVolume]);

  // 1b. Pre-initialize YouTube BGM player (autoplay: 0, 200x200 offscreen) so user clicks unlock audio immediately
  useEffect(() => {
    if (!bgmYtVideoId) {
      if (bgmYtPlayerRef.current) {
        try {
          bgmYtPlayerRef.current.destroy?.();
        } catch {
          // ignore
        }
        bgmYtPlayerRef.current = null;
        bgmYtReadyRef.current = false;
        bgmYtLoadedIdRef.current = '';
      }
      return;
    }

    let cancelled = false;
    const initBgmYt = async () => {
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !bgmYtHostRef.current) return;

        if (!bgmYtPlayerRef.current) {
          const mount = document.createElement('div');
          bgmYtHostRef.current.innerHTML = '';
          bgmYtHostRef.current.appendChild(mount);
          bgmYtLoadedIdRef.current = bgmYtVideoId;
          bgmYtReadyRef.current = false;

          bgmYtPlayerRef.current = new YT.Player(mount, {
            width: 200,
            height: 200,
            videoId: bgmYtVideoId,
            playerVars: {
              enablejsapi: 1,
              autoplay: 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              loop: 1,
              playlist: bgmYtVideoId,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: (e) => {
                bgmYtReadyRef.current = true;
                safeVolumeYouTube(e.target, bgmVolRef.current);
                if (isBgmPlayingRef.current) {
                  safePlayYouTube(e.target, bgmVolRef.current);
                }
              },
              onStateChange: (e) => {
                if (
                  e.data === (YT.PlayerState?.ENDED ?? 0) &&
                  isBgmPlayingRef.current
                ) {
                  e.target.seekTo?.(0, true);
                  safePlayYouTube(e.target, bgmVolRef.current);
                }
              },
            },
          });
        } else if (
          bgmYtReadyRef.current &&
          bgmYtLoadedIdRef.current !== bgmYtVideoId
        ) {
          bgmYtLoadedIdRef.current = bgmYtVideoId;
          if (isBgmPlayingRef.current) {
            bgmYtPlayerRef.current.loadVideoById?.({ videoId: bgmYtVideoId });
            safePlayYouTube(bgmYtPlayerRef.current, bgmVolRef.current);
          } else {
            bgmYtPlayerRef.current.cueVideoById?.({ videoId: bgmYtVideoId });
          }
        }
      } catch {
        // Ignore network errors
      }
    };

    void initBgmYt();
    return () => {
      cancelled = true;
    };
  }, [bgmYtVideoId]);

  // Sync play/pause for YouTube BGM
  useEffect(() => {
    if (!bgmYtPlayerRef.current || !bgmYtReadyRef.current) return;
    if (isBgmPlaying) {
      safePlayYouTube(bgmYtPlayerRef.current, bgmVolRef.current);
    } else {
      safePauseYouTube(bgmYtPlayerRef.current);
    }
  }, [isBgmPlaying]);

  // 1c. Built-in gentle Web Audio piano chords when no custom BGM URL is set
  useEffect(() => {
    const cleanup = () => {
      if (chordTimerRef.current !== null) {
        window.clearInterval(chordTimerRef.current);
        chordTimerRef.current = null;
      }
      if (webAudioCtxRef.current) {
        webAudioCtxRef.current.close().catch(() => {});
        webAudioCtxRef.current = null;
        webGainRef.current = null;
      }
    };

    if (parsedBgm.kind !== 'none' || !isBgmPlaying) {
      cleanup();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = bgmVolRef.current * 0.045;
    masterGain.connect(ctx.destination);

    webAudioCtxRef.current = ctx;
    webGainRef.current = masterGain;

    let step = 0;
    const playChord = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const notes = AMBIENT_CHORDS[step % AMBIENT_CHORDS.length];
      step += 1;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);

        env.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.14);
        env.gain.exponentialRampToValueAtTime(
          0.35,
          ctx.currentTime + i * 0.14 + 0.18
        );
        env.gain.exponentialRampToValueAtTime(
          0.0001,
          ctx.currentTime + i * 0.14 + 2.8
        );

        osc.connect(env);
        env.connect(masterGain);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 2.9);
      });
    };

    playChord();
    chordTimerRef.current = window.setInterval(playChord, 3100);
    return cleanup;
  }, [parsedBgm.kind, isBgmPlaying]);

  // Real-time BGM volume sync across all 3 engines
  useEffect(() => {
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = bgmVolume;
    }
    if (webGainRef.current && webAudioCtxRef.current) {
      webGainRef.current.gain.setTargetAtTime(
        bgmVolume * 0.045,
        webAudioCtxRef.current.currentTime,
        0.08
      );
    }
    if (bgmYtPlayerRef.current && bgmYtReadyRef.current) {
      safeVolumeYouTube(bgmYtPlayerRef.current, bgmVolume);
    }
  }, [bgmVolume]);

  // ==================== CHANNEL 2: LONDON RAIN & CARRIAGE AMBIENCE ====================
  // Pre-initialize on mount with autoplay: 0 & 200x200 offscreen frame so user clicks unMute + play immediately!
  useEffect(() => {
    if (!ambienceVideoId) return;

    let cancelled = false;
    const initAmbYt = async () => {
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !ambYtHostRef.current) return;

        if (!ambYtPlayerRef.current) {
          const mount = document.createElement('div');
          ambYtHostRef.current.innerHTML = '';
          ambYtHostRef.current.appendChild(mount);
          ambYtLoadedIdRef.current = ambienceVideoId;
          ambYtReadyRef.current = false;

          ambYtPlayerRef.current = new YT.Player(mount, {
            width: 200,
            height: 200,
            videoId: ambienceVideoId,
            playerVars: {
              enablejsapi: 1,
              autoplay: 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              loop: 1,
              playlist: ambienceVideoId,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: (e) => {
                ambYtReadyRef.current = true;
                safeVolumeYouTube(e.target, ambVolRef.current);
                if (isAmbPlayingRef.current) {
                  safePlayYouTube(e.target, ambVolRef.current);
                }
              },
              onStateChange: (e) => {
                if (
                  e.data === (YT.PlayerState?.ENDED ?? 0) &&
                  isAmbPlayingRef.current
                ) {
                  e.target.seekTo?.(0, true);
                  safePlayYouTube(e.target, ambVolRef.current);
                }
              },
            },
          });
        } else if (
          ambYtReadyRef.current &&
          ambYtLoadedIdRef.current !== ambienceVideoId
        ) {
          ambYtLoadedIdRef.current = ambienceVideoId;
          if (isAmbPlayingRef.current) {
            ambYtPlayerRef.current.loadVideoById?.({ videoId: ambienceVideoId });
            safePlayYouTube(ambYtPlayerRef.current, ambVolRef.current);
          } else {
            ambYtPlayerRef.current.cueVideoById?.({ videoId: ambienceVideoId });
          }
        }
      } catch {
        // Ignore network errors
      }
    };

    void initAmbYt();
    return () => {
      cancelled = true;
    };
  }, [ambienceVideoId]);

  // Sync play/pause for YouTube Ambience
  useEffect(() => {
    if (!ambYtPlayerRef.current || !ambYtReadyRef.current) return;
    if (isAmbiencePlaying) {
      safePlayYouTube(ambYtPlayerRef.current, ambVolRef.current);
    } else {
      safePauseYouTube(ambYtPlayerRef.current);
    }
  }, [isAmbiencePlaying]);

  useEffect(() => {
    if (ambYtPlayerRef.current && ambYtReadyRef.current) {
      safeVolumeYouTube(ambYtPlayerRef.current, ambienceVolume);
    }
  }, [ambienceVolume]);

  // Cleanup hidden YouTube players on root unmount
  useEffect(() => {
    return () => {
      try {
        bgmYtPlayerRef.current?.destroy?.();
        ambYtPlayerRef.current?.destroy?.();
      } catch {
        // ignore
      }
    };
  }, []);

  // ==================== DIRECT USER GESTURE ACTIONS ====================
  // Calling playVideo/unMute synchronously inside user click handlers unlocks browser audio reliably!
  const toggleBgm = useCallback(() => {
    setIsBgmPlaying((prev) => {
      const next = !prev;
      isBgmPlayingRef.current = next;
      if (next) {
        if (bgmYtPlayerRef.current && bgmYtReadyRef.current) {
          safePlayYouTube(bgmYtPlayerRef.current, bgmVolRef.current);
        }
        if (bgmAudioRef.current) {
          bgmAudioRef.current.volume = bgmVolRef.current;
          bgmAudioRef.current.play().catch(() => {});
        }
      } else {
        if (bgmYtPlayerRef.current && bgmYtReadyRef.current) {
          safePauseYouTube(bgmYtPlayerRef.current);
        }
        bgmAudioRef.current?.pause();
      }
      return next;
    });
  }, []);

  const toggleAmbience = useCallback(() => {
    setIsAmbiencePlaying((prev) => {
      const next = !prev;
      isAmbPlayingRef.current = next;
      if (next) {
        if (ambYtPlayerRef.current && ambYtReadyRef.current) {
          safePlayYouTube(ambYtPlayerRef.current, ambVolRef.current);
        }
      } else {
        if (ambYtPlayerRef.current && ambYtReadyRef.current) {
          safePauseYouTube(ambYtPlayerRef.current);
        }
      }
      return next;
    });
  }, []);

  const enterShopWithAudio = useCallback(() => {
    // 1. Play subtle Victorian door-latch + warm brass chime sound
    if (sfxEnabled) {
      playDoorEnterSfx(Math.max(0.35, sfxVolume));
    }

    // 2. Enable & synchronously unlock both London Rain Ambience + Gramophone BGM inside click gesture
    isAmbPlayingRef.current = true;
    setIsAmbiencePlaying(true);
    if (ambYtPlayerRef.current && ambYtReadyRef.current) {
      safePlayYouTube(ambYtPlayerRef.current, ambVolRef.current);
    }

    isBgmPlayingRef.current = true;
    setIsBgmPlaying(true);
    if (bgmYtPlayerRef.current && bgmYtReadyRef.current) {
      safePlayYouTube(bgmYtPlayerRef.current, bgmVolRef.current);
    }
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = bgmVolRef.current;
      bgmAudioRef.current.play().catch(() => {});
    }
  }, [sfxEnabled, sfxVolume]);

  // ==================== CHANNEL 3: PAGE FLIP SFX ====================
  const playPageFlip = useCallback(() => {
    if (!sfxEnabled) return;
    playPaperFlipSfx(sfxVolume);
  }, [sfxEnabled, sfxVolume]);

  const setBgmVolume = useCallback((vol: number) => {
    setBgmVolumeState(Math.max(0, Math.min(1, vol)));
  }, []);

  const setAmbienceVolume = useCallback((vol: number) => {
    setAmbienceVolumeState(Math.max(0, Math.min(1, vol)));
  }, []);

  const setSfxVolume = useCallback((vol: number) => {
    setSfxVolumeState(Math.max(0, Math.min(1, vol)));
  }, []);

  return (
    <ShopAudioContext.Provider
      value={{
        bgm,
        isBgmPlaying,
        bgmVolume,
        toggleBgm,
        setBgmPlaying: setIsBgmPlaying,
        setBgmVolume,
        ambience,
        isAmbiencePlaying,
        ambienceVolume,
        toggleAmbience,
        setAmbiencePlaying: setIsAmbiencePlaying,
        setAmbienceVolume,
        sfxEnabled,
        sfxVolume,
        setSfxEnabled: setSfxEnabledState,
        setSfxVolume,
        playPageFlip,
        enterShopWithAudio,
        refreshAudioSettings,
      }}
    >
      {/* Persistent Hidden Audio Engines (valid 200x200 offscreen frame so browsers allow YouTube audio!) */}
      {parsedBgm.kind === 'direct' && (
        <audio ref={bgmAudioRef} src={parsedBgm.url} loop preload="none" />
      )}
      <div ref={bgmYtHostRef} aria-hidden="true" style={OFFSCREEN_YT_STYLE} />
      <div ref={ambYtHostRef} aria-hidden="true" style={OFFSCREEN_YT_STYLE} />
      {children}
    </ShopAudioContext.Provider>
  );
}

export function useShopAudio(): ShopAudioContextValue {
  const ctx = useContext(ShopAudioContext);
  if (!ctx) {
    throw new Error('useShopAudio must be used within ShopAudioProvider');
  }
  return ctx;
}
