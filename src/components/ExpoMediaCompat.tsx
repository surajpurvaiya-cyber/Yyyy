import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  enqueueMediaCacheDownload,
  getCachedMediaUrlSync,
  markCachedBlobUrlMounted,
} from '../lib/videoCache';

const BLACK_POSTER_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const VIDEO_STYLE_VERSION = '3';
let videoStyleInjected = false;
const ensureWebVideoStyle = () => {
  if (videoStyleInjected || typeof document === 'undefined') return;
  const existingEl = document.getElementById('masti-expo-video-style');
  if (existingEl && existingEl.getAttribute('data-v') === VIDEO_STYLE_VERSION) {
    videoStyleInjected = true;
    return;
  }
  const styleEl = existingEl || document.createElement('style');
  styleEl.id = 'masti-expo-video-style';
  styleEl.setAttribute('data-v', VIDEO_STYLE_VERSION);
  styleEl.textContent = `
    video.masti-expo-video::-webkit-media-controls-overlay-play-button,
    video.masti-expo-video::-webkit-media-controls-start-playback-button {
      display: none !important;
      opacity: 0 !important;
      pointer-events: none !important;
      -webkit-appearance: none !important;
    }
    video.masti-expo-video:not([controls])::-webkit-media-controls {
      display: none !important;
    }
    @keyframes mastiAnimZoomOut {
      0% { transform: scale(1.42); }
      75% { transform: scale(1); }
      100% { transform: scale(1); }
    }
    @keyframes mastiAnimZoomIn {
      0% { transform: scale(1); }
      75% { transform: scale(1.38); }
      100% { transform: scale(1.38); }
    }
    @keyframes mastiAnimPulseZoom {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.22); }
    }
    @keyframes mastiAnimBounce {
      0%, 100% { transform: scale(1) translateY(0px); }
      25% { transform: scale(1.18) translateY(-6px); }
      50% { transform: scale(1.04) translateY(3px); }
      75% { transform: scale(1.12) translateY(-2px); }
    }
    @keyframes mastiAnimShakeCam {
      0%, 100% { transform: scale(1.08) translate3d(0px, 0px, 0px) rotate(0deg); }
      20% { transform: scale(1.08) translate3d(-6px, 4px, 0px) rotate(-0.8deg); }
      40% { transform: scale(1.08) translate3d(6px, -4px, 0px) rotate(0.8deg); }
      60% { transform: scale(1.08) translate3d(-5px, -3px, 0px) rotate(-0.4deg); }
      80% { transform: scale(1.08) translate3d(5px, 5px, 0px) rotate(0.4deg); }
    }
    @keyframes mastiAnimKenBurns {
      0% { transform: scale(1.26) translate3d(-4%, -2%, 0px); }
      50% { transform: scale(1.06) translate3d(3%, 2%, 0px); }
      100% { transform: scale(1.26) translate3d(-4%, -2%, 0px); }
    }
    @keyframes mastiAnimSlideUp {
      0% { transform: scale(1.16) translateY(24px); opacity: 0.72; }
      65%, 100% { transform: scale(1) translateY(0px); opacity: 1; }
    }
    @keyframes mastiAnimSpinPop {
      0%, 100% { transform: scale(1.30) rotate(-4deg); }
      50% { transform: scale(1) rotate(0deg); }
    }
    video.masti-expo-video.masti-anim-zoom-out {
      animation: mastiAnimZoomOut 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-zoom-in {
      animation: mastiAnimZoomIn 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-pulse-zoom {
      animation: mastiAnimPulseZoom 1.5s ease-in-out infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-bounce {
      animation: mastiAnimBounce 1.4s ease-in-out infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-shake-cam {
      animation: mastiAnimShakeCam 0.55s linear infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-ken-burns {
      animation: mastiAnimKenBurns 5s ease-in-out infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-slide-up {
      animation: mastiAnimSlideUp 2.0s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-spin-pop {
      animation: mastiAnimSpinPop 2.4s ease-in-out infinite;
      transform-origin: center center;
      will-change: transform;
    }
    video.masti-expo-video.masti-anim-paused {
      animation-play-state: paused !important;
    }
  `;
  if (!existingEl) {
    document.head?.appendChild(styleEl);
  }
  videoStyleInjected = true;
};

const resolveVideoAnimationClass = (raw?: string): string => {
  if (!raw || raw === 'None') return '';
  if (raw.includes('mastiAnimZoomOut') || raw === 'Zoom Out') return 'masti-anim-zoom-out';
  if (raw.includes('mastiAnimZoomIn') || raw === 'Zoom In') return 'masti-anim-zoom-in';
  if (raw.includes('mastiAnimPulseZoom') || raw === 'Pulse Zoom') return 'masti-anim-pulse-zoom';
  if (raw.includes('mastiAnimBounce') || raw === 'Bounce') return 'masti-anim-bounce';
  if (raw.includes('mastiAnimShakeCam') || raw === 'Shake Cam') return 'masti-anim-shake-cam';
  if (raw.includes('mastiAnimKenBurns') || raw === 'Ken Burns') return 'masti-anim-ken-burns';
  if (raw.includes('mastiAnimSlideUp') || raw === 'Slide Up') return 'masti-anim-slide-up';
  if (raw.includes('mastiAnimSpinPop') || raw === 'Spin Pop') return 'masti-anim-spin-pop';
  return '';
};

export const Video = forwardRef<any, any>((props, ref) => {
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const freezeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasFrozenFrameRef = useRef(false);
  const lastRetryKeyRef = useRef<number | undefined>(props.retryKey);
  const uri = typeof props.source === 'string' ? props.source : props.source?.uri;
  const fixingInfinityDurRef = useRef(false);
  const unmountedRef = useRef(false);
  const autoMutedByPolicyRef = useRef(false);
  const isBufferingRef = useRef(false);
  const statusCallbackRef = useRef(props.onPlaybackStatusUpdate);
  statusCallbackRef.current = props.onPlaybackStatusUpdate;

  ensureWebVideoStyle();

  const captureLastFrame = () => {
    const el = videoElRef.current;
    const canvas = freezeCanvasRef.current;
    if (!el || !canvas || el.readyState < 2 || !el.videoWidth || !el.videoHeight) return;
    try {
      const rect = el.getBoundingClientRect();
      const targetW = Math.max(1, Math.round(rect.width || el.clientWidth || el.videoWidth));
      const targetH = Math.max(1, Math.round(rect.height || el.clientHeight || el.videoHeight));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const vw = el.videoWidth;
      const vh = el.videoHeight;
      const isContain = props.resizeMode === 'contain';
      const scale = isContain
        ? Math.min(targetW / vw, targetH / vh)
        : Math.max(targetW / vw, targetH / vh);
      const drawW = vw * scale;
      const drawH = vh * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(el, dx, dy, drawW, drawH);
      hasFrozenFrameRef.current = true;
      canvas.style.opacity = '1';
    } catch {}
  };

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!uri || !uri.startsWith('blob:')) return;
    markCachedBlobUrlMounted(uri, true);
    return () => {
      markCachedBlobUrlMounted(uri, false);
    };
  }, [uri]);

  useEffect(() => {
    fixingInfinityDurRef.current = false;
    isBufferingRef.current = false;
    if (!uri && freezeCanvasRef.current) {
      freezeCanvasRef.current.style.opacity = '0';
      hasFrozenFrameRef.current = false;
    }
    const el = videoElRef.current;
    if (el && el.readyState >= 2 && uri) {
      captureLastFrame();
      queueMicrotask(() => {
        if (!unmountedRef.current && videoElRef.current === el && el.readyState >= 2) {
          props.onReadyForDisplay?.();
        }
      });
    }
    return () => {
      captureLastFrame();
    };
  }, [uri]);

  useEffect(() => {
    if (props.retryKey === undefined || props.retryKey === lastRetryKeyRef.current) return;
    lastRetryKeyRef.current = props.retryKey;
    const el = videoElRef.current;
    if (!el || !uri) return;
    captureLastFrame();
    try {
      el.load();
      if (props.shouldPlay) {
        el.play().catch(() => {});
      }
    } catch {}
  }, [props.retryKey, uri]);

  // Global user gesture listener: if autoplay policy forced muted playback,
  // unmute as soon as user touches or clicks anywhere on the screen!
  useEffect(() => {
    const tryUnmute = () => {
      const el = videoElRef.current;
      if (!el || unmountedRef.current) return;
      if (autoMutedByPolicyRef.current && !props.isMuted && props.shouldPlay) {
        autoMutedByPolicyRef.current = false;
        el.muted = false;
        if (typeof props.volume === 'number') {
          el.volume = Math.max(0, Math.min(1, props.volume));
        } else {
          el.volume = 1;
        }
        el.play().catch(() => {});
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('click', tryUnmute, { capture: true, passive: true });
      window.addEventListener('touchstart', tryUnmute, { capture: true, passive: true });
      window.addEventListener('pointerdown', tryUnmute, { capture: true, passive: true });
      return () => {
        window.removeEventListener('click', tryUnmute, { capture: true });
        window.removeEventListener('touchstart', tryUnmute, { capture: true });
        window.removeEventListener('pointerdown', tryUnmute, { capture: true });
      };
    }
  }, [props.isMuted, props.shouldPlay, props.volume]);

  useImperativeHandle(ref, () => ({
    playAsync: async () => {
      const el = videoElRef.current;
      if (!el) return;
      if (!props.isMuted) {
        el.muted = false;
        if (typeof props.volume === 'number') {
          el.volume = Math.max(0, Math.min(1, props.volume));
        } else {
          el.volume = 1;
        }
        autoMutedByPolicyRef.current = false;
      }
      try {
        await el.play();
      } catch {
        const el2 = videoElRef.current;
        if (el2 && !props.isMuted) {
          autoMutedByPolicyRef.current = true;
          el2.muted = true;
          try {
            await el2.play();
          } catch {}
        }
      }
    },
    pauseAsync: async () => {
      if (videoElRef.current) videoElRef.current.pause();
    },
    stopAsync: async () => {
      if (videoElRef.current) {
        videoElRef.current.pause();
        videoElRef.current.currentTime = 0;
      }
    },
    setPositionAsync: async (millis: number) => {
      const el = videoElRef.current;
      if (!el) return;
      const targetSec = Math.max(0, (Number(millis) || 0) / 1000);
      const maxSec = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : targetSec;
      try {
        el.currentTime = Math.min(targetSec, maxSec);
      } catch {}
    },
    setIsMutedAsync: async (muted: boolean) => {
      if (videoElRef.current) {
        videoElRef.current.muted = muted;
        if (!muted) {
          autoMutedByPolicyRef.current = false;
        }
      }
    },
    setVolumeAsync: async (volume: number) => {
      if (videoElRef.current) {
        const vol = Math.max(0, Math.min(1, Number(volume) || 0));
        videoElRef.current.volume = vol;
        if (vol > 0 && !props.isMuted) {
          videoElRef.current.muted = false;
          autoMutedByPolicyRef.current = false;
        }
      }
    },
    setRateAsync: async (rate: number) => {
      if (videoElRef.current && Number.isFinite(rate) && rate > 0) {
        videoElRef.current.playbackRate = Math.max(0.25, Math.min(4, rate));
      }
    },
    unloadAsync: async () => {
      if (videoElRef.current) {
        videoElRef.current.pause();
        videoElRef.current.src = '';
      }
    },
    getStatusAsync: async () => {
      if (!videoElRef.current) return { isLoaded: false, isPlaying: false };
      const el = videoElRef.current;
      const durMs = Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 : 0;
      const posMs = Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
      return {
        isLoaded: true,
        isPlaying: !el.paused,
        durationMillis: durMs,
        positionMillis: posMs,
        isLooping: el.loop,
        isMuted: el.muted,
      };
    },
  }));

  useEffect(() => {
    const el = videoElRef.current;
    if (!el) return;
    if (props.shouldPlay) {
      if (!props.isMuted) {
        el.muted = false;
        if (typeof props.volume === 'number') {
          el.volume = Math.max(0, Math.min(1, props.volume));
        } else {
          el.volume = 1;
        }
      } else {
        el.muted = true;
      }
      const p = el.play();
      if (p !== undefined) {
        p.catch(() => {
          if (!props.isMuted) {
            autoMutedByPolicyRef.current = true;
            el.muted = true;
            el.play().catch(() => {});
          }
        });
      }
    } else {
      el.pause();
    }
  }, [props.shouldPlay, uri, props.isMuted, props.volume]);

  useEffect(() => {
    return () => {
      unmountedRef.current = true;
      const el = videoElRef.current;
      if (el) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.muted = !!props.isMuted;
      if (!props.isMuted) {
        autoMutedByPolicyRef.current = false;
      }
    }
  }, [props.isMuted]);

  useEffect(() => {
    if (videoElRef.current && typeof props.volume === 'number') {
      const vol = Math.max(0, Math.min(1, props.volume));
      videoElRef.current.volume = vol;
      if (vol > 0 && !props.isMuted && videoElRef.current.muted && !autoMutedByPolicyRef.current) {
        videoElRef.current.muted = false;
      }
    }
  }, [props.volume, props.isMuted]);

  useEffect(() => {
    const el = videoElRef.current;
    if (!el) return;
    if (typeof props.playbackRate === 'number' && Number.isFinite(props.playbackRate) && props.playbackRate > 0) {
      const rate = Math.max(0.25, Math.min(4, props.playbackRate));
      el.defaultPlaybackRate = rate;
      el.playbackRate = rate;
    }
  }, [props.playbackRate, uri]);

  useEffect(() => {
    if (videoElRef.current) videoElRef.current.loop = !!props.isLooping;
  }, [props.isLooping]);

  useEffect(() => {
    const el = videoElRef.current;
    if (!el || typeof props.positionMillis !== 'number' || !Number.isFinite(props.positionMillis)) return;
    if (el.readyState >= 1 && !props.shouldPlay) {
      try {
        el.currentTime = Math.max(0, props.positionMillis / 1000);
      } catch {}
    }
  }, [props.positionMillis, props.shouldPlay]);

  useEffect(() => {
    if (!props.shouldPlay) return;
    const interval = setInterval(() => {
      const el = videoElRef.current;
      const cb = statusCallbackRef.current;
      if (!el || !cb || el.paused || fixingInfinityDurRef.current) return;
      const durMs = Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 : 0;
      const posMs = Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
      const buffering = isBufferingRef.current || (el.readyState < 3 && el.networkState === 2);
      cb({
        isLoaded: true,
        isPlaying: !el.paused && !buffering,
        durationMillis: durMs,
        positionMillis: posMs,
        isLooping: el.loop,
        isMuted: el.muted,
        isBuffering: buffering,
      });
    }, 33);
    return () => clearInterval(interval);
  }, [props.shouldPlay, uri]);

  const emitStatusUpdate = (isBuffering = false) => {
    isBufferingRef.current = Boolean(isBuffering);
    if (!videoElRef.current || !props.onPlaybackStatusUpdate || fixingInfinityDurRef.current) return;
    const el = videoElRef.current;
    const durMs = Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 : 0;
    const posMs = Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
    props.onPlaybackStatusUpdate({
      isLoaded: true,
      isPlaying: !el.paused && !isBuffering,
      durationMillis: durMs,
      positionMillis: posMs,
      isLooping: el.loop,
      isMuted: el.muted,
      isBuffering: Boolean(isBuffering),
    });
  };

  const resolveInfinityDurationIfNeeded = () => {
    const el = videoElRef.current;
    if (!el || fixingInfinityDurRef.current) return;
    if (el.duration === Infinity) {
      fixingInfinityDurRef.current = true;
      const wasPlaying = !el.paused;
      const onSeekToEnd = () => {
        el.removeEventListener('timeupdate', onSeekToEnd);
        try {
          el.currentTime = 0;
        } catch {}
        fixingInfinityDurRef.current = false;
        if (wasPlaying) el.play().catch(() => {});
        emitStatusUpdate(false);
      };
      el.addEventListener('timeupdate', onSeekToEnd, { once: true });
      try {
        el.currentTime = 1e101;
      } catch {
        fixingInfinityDurRef.current = false;
      }
    }
  };

  const applyPlaybackRate = () => {
    const el = videoElRef.current;
    if (!el) return;
    if (typeof props.playbackRate === 'number' && Number.isFinite(props.playbackRate) && props.playbackRate > 0) {
      const rate = Math.max(0.25, Math.min(4, props.playbackRate));
      el.defaultPlaybackRate = rate;
      if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = rate;
    }
  };

  const handleTimeUpdate = () => {
    applyPlaybackRate();
    emitStatusUpdate(false);
  };

  const handleLoadedMetadata = () => {
    applyPlaybackRate();
    resolveInfinityDurationIfNeeded();
    if (!fixingInfinityDurRef.current) emitStatusUpdate(false);
  };

  const handleCanPlay = () => {
    applyPlaybackRate();
    resolveInfinityDurationIfNeeded();
    if (fixingInfinityDurRef.current) return;
    captureLastFrame();
    props.onReadyForDisplay?.();
    if (videoElRef.current && props.onLoad) {
      const el = videoElRef.current;
      const durMs = Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 : 0;
      const posMs = Number.isFinite(el.currentTime) ? el.currentTime * 1000 : 0;
      props.onLoad({
        isLoaded: true,
        isPlaying: !el.paused,
        durationMillis: durMs,
        positionMillis: posMs,
        isLooping: el.loop,
        isMuted: el.muted,
      });
    }
    emitStatusUpdate(false);
  };

  const handleEnded = () => {
    if (!videoElRef.current || !props.onPlaybackStatusUpdate) return;
    const el = videoElRef.current;
    const durMs = Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 : 0;
    props.onPlaybackStatusUpdate({
      isLoaded: true,
      isPlaying: false,
      didJustFinish: true,
      durationMillis: durMs,
      positionMillis: durMs,
      isLooping: el.loop,
      isMuted: el.muted,
    });
  };

  const objectFit = props.resizeMode === 'contain' ? 'contain' : 'cover';
  const posterUri = props.posterSource?.uri || BLACK_POSTER_DATA_URI;
  const animClass = resolveVideoAnimationClass(props.videoAnimation);
  const videoClassName = [
    'masti-expo-video',
    animClass,
    animClass && props.shouldPlay === false ? 'masti-anim-paused' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <View style={[styles.container, props.style]}>
      <canvas
        ref={freezeCanvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          opacity: 0,
          zIndex: 0,
        }}
      />
      {uri ? (
        <video
          ref={videoElRef}
          className={videoClassName}
          src={uri}
          poster={posterUri}
          preload={uri.startsWith('blob:') ? 'auto' : (props.preload ?? (props.shouldPlay ? 'auto' : 'none'))}
          playsInline
          autoPlay={props.shouldPlay}
          loop={props.isLooping}
          muted={props.isMuted}
          controls={props.useNativeControls}
          disablePictureInPicture
          controlsList="nodownload noplaybackrate noremoteplayback"
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onDurationChange={() => emitStatusUpdate(false)}
          onSeeked={() => emitStatusUpdate(false)}
          onLoadedData={handleCanPlay}
          onCanPlay={handleCanPlay}
          onCanPlayThrough={() => emitStatusUpdate(false)}
          onPlaying={() => {
            applyPlaybackRate();
            captureLastFrame();
            if (!fixingInfinityDurRef.current) {
              props.onReadyForDisplay?.();
            }
            emitStatusUpdate(false);
          }}
          onPlay={() => {
            applyPlaybackRate();
            emitStatusUpdate(false);
          }}
          onPause={() => {
            captureLastFrame();
            emitStatusUpdate(false);
          }}
          onWaiting={() => {
            captureLastFrame();
            emitStatusUpdate(true);
          }}
          onStalled={() => {
            captureLastFrame();
            emitStatusUpdate(true);
          }}
          onError={(e) => {
            captureLastFrame();
            isBufferingRef.current = false;
            if (unmountedRef.current || !uri) return;
            const el = videoElRef.current;
            if (!el || !el.getAttribute('src')) return;
            if (el.error && el.error.code === 1) return;
            props.onError?.(e);
          }}
          onLoadStart={() => {
            isBufferingRef.current = true;
            props.onLoadStart?.();
          }}
          onEnded={handleEnded}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            height: '100%',
            objectFit,
            display: 'block',
            backgroundColor: 'transparent',
          }}
        />
      ) : null}
      {props.children}
    </View>
  );
});

export class LegacyAudioSound {
  audio: HTMLAudioElement | null = null;
  onUpdate: ((status: any) => void) | null = null;
  pendingSeekSec: number | null = null;
  pendingPlayOnInteraction = false;
  targetMuted = false;
  targetVolume = 1;
  userInteractionCleanup: (() => void) | null = null;

  constructor(uri?: string) {
    if (uri && typeof window !== 'undefined') {
      const cachedAudioUri = getCachedMediaUrlSync(uri);
      const initialUri = cachedAudioUri || uri;
      if (!cachedAudioUri && !uri.startsWith('blob:')) {
        enqueueMediaCacheDownload({ url: uri, kind: 'audio', priority: 1 });
      }
      const el = new window.Audio(initialUri);
      el.preload = initialUri.startsWith('blob:') ? 'auto' : 'metadata';
      this.audio = el;
      let fellBackToRemote = false;
      el.addEventListener('error', () => {
        if (!fellBackToRemote && el.src.startsWith('blob:') && uri && !uri.startsWith('blob:')) {
          fellBackToRemote = true;
          el.src = uri;
          el.load();
        }
      });

      const emitStatus = (didJustFinish = false) => {
        if (!this.onUpdate || !this.audio) return;
        const dur = Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0;
        const pos = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime * 1000 : 0;
        this.onUpdate({
          isLoaded: true,
          isPlaying: !this.audio.paused,
          durationMillis: dur,
          positionMillis: pos,
          isLooping: this.audio.loop,
          isMuted: this.audio.muted,
          ...(didJustFinish ? { didJustFinish: true } : {}),
        });
      };

      const applyPendingSeek = (clearAfter = false) => {
        if (!this.audio || this.pendingSeekSec === null) return;
        const target = this.pendingSeekSec;
        try {
          const maxSec = Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : target;
          const clamped = Math.max(0, Math.min(target, maxSec));
          if (Math.abs(this.audio.currentTime - clamped) > 0.35) this.audio.currentTime = clamped;
          if (clearAfter && Math.abs(this.audio.currentTime - clamped) <= 0.6) this.pendingSeekSec = null;
        } catch {}
      };

      el.addEventListener('loadedmetadata', () => {
        applyPendingSeek(false);
        emitStatus(false);
      });
      el.addEventListener('canplay', () => applyPendingSeek(false));
      el.addEventListener('seeked', () => {
        if (this.pendingSeekSec !== null && Math.abs(el.currentTime - this.pendingSeekSec) <= 0.6) {
          this.pendingSeekSec = null;
        }
        emitStatus(false);
      });
      el.addEventListener('playing', () => {
        applyPendingSeek(true);
        emitStatus(false);
      });
      el.addEventListener('timeupdate', () => emitStatus(false));
      el.addEventListener('ended', () => emitStatus(true));

      const onInteraction = () => {
        if (this.pendingPlayOnInteraction && this.audio && this.audio.paused) {
          this.pendingPlayOnInteraction = false;
          this.playAsync().catch(() => {});
        }
      };
      window.addEventListener('click', onInteraction, { capture: true, passive: true });
      window.addEventListener('touchstart', onInteraction, { capture: true, passive: true });
      window.addEventListener('pointerdown', onInteraction, { capture: true, passive: true });
      this.userInteractionCleanup = () => {
        window.removeEventListener('click', onInteraction, { capture: true });
        window.removeEventListener('touchstart', onInteraction, { capture: true });
        window.removeEventListener('pointerdown', onInteraction, { capture: true });
      };
    }
  }

  async playAsync() {
    if (!this.audio) return;
    this.audio.muted = this.targetMuted;
    this.audio.volume = this.targetVolume;
    if (this.pendingSeekSec !== null && this.audio.readyState >= 1) {
      const target = this.pendingSeekSec;
      try {
        const maxSec = Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : target;
        this.audio.currentTime = Math.max(0, Math.min(target, maxSec));
      } catch {}
    }
    try {
      await this.audio.play();
      this.pendingPlayOnInteraction = false;
    } catch {
      this.pendingPlayOnInteraction = true;
    }
  }

  async pauseAsync() {
    this.pendingPlayOnInteraction = false;
    this.audio?.pause();
  }

  async stopAsync() {
    this.pendingPlayOnInteraction = false;
    if (this.audio) {
      this.audio.pause();
      this.pendingSeekSec = null;
      try {
        this.audio.currentTime = 0;
      } catch {}
    }
  }

  async unloadAsync() {
    this.pendingPlayOnInteraction = false;
    if (this.userInteractionCleanup) {
      this.userInteractionCleanup();
      this.userInteractionCleanup = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
      this.pendingSeekSec = null;
      this.onUpdate = null;
    }
  }

  async setPositionAsync(millis: number) {
    if (!this.audio) return;
    const sec = Math.max(0, (Number(millis) || 0) / 1000);
    this.pendingSeekSec = sec;
    if (this.audio.readyState < 1) return;
    try {
      const maxSec = Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : sec;
      const clamped = Math.min(sec, maxSec);
      this.audio.currentTime = clamped;
      if (this.audio.readyState >= 2 && Math.abs(this.audio.currentTime - clamped) <= 0.6) {
        this.pendingSeekSec = null;
      }
    } catch {}
  }

  async setIsMutedAsync(muted: boolean) {
    if (this.audio) this.audio.muted = !!muted;
  }

  async setVolumeAsync(vol: number) {
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, Number(vol) || 0));
  }

  async setIsLoopingAsync(loop: boolean) {
    if (this.audio) this.audio.loop = !!loop;
  }

  async setRateAsync(rate: number, _shouldCorrectPitch?: boolean) {
    if (this.audio && Number.isFinite(rate) && rate > 0) {
      const clamped = Math.max(0.25, Math.min(4, rate));
      this.audio.defaultPlaybackRate = clamped;
      this.audio.playbackRate = clamped;
    }
  }

  async getStatusAsync() {
    if (!this.audio) return { isLoaded: false, isPlaying: false };
    const dur = Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0;
    const pos = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime * 1000 : 0;
    return {
      isLoaded: true,
      isPlaying: !this.audio.paused,
      durationMillis: dur,
      positionMillis: pos,
      isLooping: this.audio.loop,
      isMuted: this.audio.muted,
    };
  }

  setOnPlaybackStatusUpdate(callback: (status: any) => void) {
    this.onUpdate = callback;
  }
}

export const Audio = {
  Sound: {
    createAsync: async (source: { uri: string }, initialStatus?: any, onPlaybackStatusUpdate?: any) => {
      const sound = new LegacyAudioSound(source.uri);
      if (onPlaybackStatusUpdate) sound.setOnPlaybackStatusUpdate(onPlaybackStatusUpdate);
      if (typeof initialStatus?.volume === 'number') await sound.setVolumeAsync(initialStatus.volume);
      if (typeof initialStatus?.isLooping === 'boolean') await sound.setIsLoopingAsync(initialStatus.isLooping);
      if (typeof initialStatus?.isMuted === 'boolean') await sound.setIsMutedAsync(initialStatus.isMuted);
      if (typeof initialStatus?.positionMillis === 'number') await sound.setPositionAsync(initialStatus.positionMillis);
      if (initialStatus?.shouldPlay !== false) {
        try {
          await sound.playAsync();
        } catch {}
      }
      return { sound, status: await sound.getStatusAsync() };
    },
  },
  setAudioModeAsync: async () => {},
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#000',
  },
});
