import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";

export interface HlsQualityLevel {
  index: number;
  label: string;
  height: number;
  bitrate: number;
}

interface UseHlsPlayerOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  streamUrl?: string | null;
  enabled?: boolean;
}

export const useHlsPlayer = ({ videoRef, streamUrl, enabled = true }: UseHlsPlayerOptions) => {
  const hlsRef = useRef<Hls | null>(null);
  const networkRetryRef = useRef(0);
  const mediaRetryRef = useRef(0);
  const manifestRetryRef = useRef(0);

  const [levels, setLevels] = useState<HlsQualityLevel[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [activeLevelHeight, setActiveLevelHeight] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isLiveContent, setIsLiveContent] = useState(true);
  const [behindLiveSeconds, setBehindLiveSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const destroyPlayer = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    setLevels([]);
    setCurrentLevel(-1);
    setActiveLevelHeight(null);
    setIsPlaying(false);
    setIsLiveContent(true);
    setBehindLiveSeconds(0);
  }, []);

  useEffect(() => {
    manifestRetryRef.current = 0;
  }, [streamUrl, enabled]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !enabled || !streamUrl) {
      destroyPlayer();
      return;
    }

    let cancelled = false;
    let manifestRetryTimer: number | undefined;

    setError(null);
    setIsBuffering(true);
    networkRetryRef.current = 0;
    mediaRetryRef.current = 0;

    video.muted = true;
    setIsMuted(true);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 10,
        backBufferLength: 30,
      });

      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const mapped: HlsQualityLevel[] = data.levels
          .map((lvl, index) => ({
            index,
            height: lvl.height || 0,
            bitrate: lvl.bitrate || 0,
            label: lvl.height ? `${lvl.height}p` : `${Math.round((lvl.bitrate || 0) / 1000)} kbps`,
          }))
          .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);

        setLevels(mapped);
        setCurrentLevel(-1);
        setIsBuffering(false);
        manifestRetryRef.current = 0;

        video.play().catch(() => {
          // Browser prevented even muted autoplay; user can click play manually
          setIsPlaying(false);
        });
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        const level = hls.levels[data.level];
        setActiveLevelHeight(level?.height || null);
      });

      hls.on(Hls.Events.LEVEL_LOADED, (_event, data) => {
        setIsLiveContent(Boolean(data.details?.live));
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal || cancelled) return;

        const isManifestError =
          data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR ||
          data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT;

        if (isManifestError && manifestRetryRef.current < 8) {
          manifestRetryRef.current += 1;
          setIsBuffering(true);
          hls.destroy();
          hlsRef.current = null;
          manifestRetryTimer = window.setTimeout(() => {
            if (!cancelled) {
              setReloadNonce((n) => n + 1);
            }
          }, 1500);
          return;
        }

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetryRef.current < 3) {
          networkRetryRef.current += 1;
          setIsBuffering(true);
          window.setTimeout(() => {
            if (!cancelled) hls.startLoad();
          }, 1000);
          return;
        }

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetryRef.current < 2) {
          mediaRetryRef.current += 1;
          hls.recoverMediaError();
          return;
        }

        setIsBuffering(false);
        setError(
          isManifestError
            ? "Unable to load stream manifest. Source may be offline or still warming up."
            : `Stream playback interrupted (${data.details}).`
        );
        hls.destroy();
        hlsRef.current = null;
      });

      hls.loadSource(streamUrl);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = streamUrl;
      video.addEventListener(
        "loadedmetadata",
        () => {
          setIsBuffering(false);
          video.play().catch(() => setIsPlaying(false));
        },
        { once: true }
      );
    } else {
      setIsBuffering(false);
      setError("Your browser does not support HLS playback (Media Source Extensions unavailable).");
    }

    return () => {
      cancelled = true;
      if (manifestRetryTimer !== undefined) {
        window.clearTimeout(manifestRetryTimer);
      }
      destroyPlayer();
    };
  }, [videoRef, streamUrl, enabled, reloadNonce, destroyPlayer]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onVolumeChange = () => setIsMuted(video.muted || video.volume === 0);

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("volumechange", onVolumeChange);

    const latencyTimer = window.setInterval(() => {
      const hls = hlsRef.current;
      if (hls && typeof hls.liveSyncPosition === "number" && Number.isFinite(hls.liveSyncPosition)) {
        const diff = Math.max(0, Math.round(hls.liveSyncPosition - video.currentTime));
        setBehindLiveSeconds(diff);
      }
    }, 1000);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("volumechange", onVolumeChange);
      window.clearInterval(latencyTimer);
    };
  }, [videoRef, streamUrl, enabled]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [videoRef]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) {
      video.volume = 0.8;
    }
    setIsMuted(video.muted);
  }, [videoRef]);

  const unmute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    if (video.volume === 0) {
      video.volume = 0.85;
    }
    setIsMuted(false);
    if (video.paused) {
      video.play().catch(() => {});
    }
  }, [videoRef]);

  const setQualityLevel = useCallback((levelIndex: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.currentLevel = levelIndex;
    setCurrentLevel(levelIndex);
  }, []);

  const jumpToLiveEdge = useCallback(() => {
    const video = videoRef.current;
    const hls = hlsRef.current;
    if (!video || !hls) return;
    if (typeof hls.liveSyncPosition === "number" && Number.isFinite(hls.liveSyncPosition)) {
      video.currentTime = hls.liveSyncPosition;
      setBehindLiveSeconds(0);
    }
    if (video.paused) {
      video.play().catch(() => {});
    }
  }, [videoRef]);

  const retryLoad = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    levels,
    currentLevel,
    activeLevelHeight,
    isPlaying,
    isMuted,
    isBuffering,
    isLiveContent,
    behindLiveSeconds,
    error,
    togglePlay,
    toggleMute,
    unmute,
    setQualityLevel,
    jumpToLiveEdge,
    retryLoad,
  };
};
