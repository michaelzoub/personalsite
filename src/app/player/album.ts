import compro from "./compro.json";
import tracks from "./resort.json";

export const mediaRoot = (
  process.env.NEXT_PUBLIC_PLAYER_MEDIA_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://pub-ce94f9ca6db9475cbe4c383be3c6c258.r2.dev"
    : "/player-audio")
).replace(/\/$/, "");
export function supportsAudioMeters() {
  const sameOrigin = new URL(mediaRoot, document.baseURI).origin === location.origin;
  const productionSite = ["https://www.zoubkoff.xyz", "https://zoubkoff.xyz"].includes(location.origin);
  const cors = process.env.NEXT_PUBLIC_PLAYER_MEDIA_CORS;
  return sameOrigin || cors === "true" ||
    (cors === undefined && productionSite && !process.env.NEXT_PUBLIC_PLAYER_MEDIA_URL);
}

const root = mediaRoot;
export const trackUrlAt = (seconds: number) => {
  const idx = Math.max(0, starts.findLastIndex((start) => start <= seconds));
  return root + "/" + tracks[idx].file;
};
function timeline(list: typeof tracks) {
  let duration = 0;
  const starts = list.map(track => {
    const start = duration;
    duration += track.duration;
    return start;
  });
  return {
    tracks: list, starts, duration,
    radiusAt: (seconds: number) => 1.49 - (0.87 * seconds) / duration,
    timeAt: (radius: number) =>
      Math.max(0, Math.min(duration - 0.5, ((1.49 - radius) * duration) / 0.87)),
  };
}

export const records = { resort: timeline(tracks), compro: timeline(compro) };
export const { starts, radiusAt, timeAt } = records.resort;

export type AlbumOptions = {
  /** Initial album timestamp in seconds (e.g. 1183 = 19:43, start of Waldmeister). */
  record?: keyof typeof records;
  initialTime?: number;
  /** Start in playing state immediately on mount. */
  autoplay?: boolean;
};

export function createAlbum(
  audio: HTMLAudioElement,
  update: () => void,
  options?: AlbumOptions,
) {
  const { tracks, starts, duration } = records[options?.record ?? "resort"];
  const initialTime = Math.max(
    0,
    Math.min(duration - 0.5, options?.initialTime ?? 0),
  );
  const initialIndex = Math.max(
    0,
    starts.findLastIndex((start) => start <= initialTime),
  );
  const initialOffset = Math.max(0, initialTime - starts[initialIndex]);

  let index = initialIndex;
  let preview: number | null = null;
  let resume = false;
  let wantPlaying = Boolean(options?.autoplay);
  let blockedAutoplay = false;
  let pendingSeek: number | null = initialOffset > 0 ? initialOffset : null;

  function applyPendingSeek() {
    if (pendingSeek === null || audio.readyState < 1) return;
    try {
      audio.currentTime = pendingSeek;
      if (Math.abs(audio.currentTime - pendingSeek) < 0.25) {
        pendingSeek = null;
      }
    } catch {
      // Wait for loadedmetadata/canplay if media isn't seekable yet.
    }
  }

  function unlockOnGesture() {
    if (!blockedAutoplay || !wantPlaying) return;
    blockedAutoplay = false;
    removeGestureListeners();
    play();
  }

  // Let transport controls handle the gesture first, so Play cannot toggle twice.
  function addGestureListeners() {
    window.addEventListener("click", unlockOnGesture);
    window.addEventListener("keydown", unlockOnGesture);
  }

  function removeGestureListeners() {
    window.removeEventListener("click", unlockOnGesture);
    window.removeEventListener("keydown", unlockOnGesture);
  }

  function play() {
    wantPlaying = true;
    const promise = audio.play();
    if (!promise) return;
    promise
      .then(() => {
        applyPendingSeek();
        blockedAutoplay = false;
        removeGestureListeners();
        update();
      })
      .catch((error) => {
        if (error.name === "NotAllowedError" && wantPlaying) {
          blockedAutoplay = true;
          addGestureListeners();
          update();
          return;
        }
        if (error.name !== "AbortError") {
          wantPlaying = false;
          update();
        }
      });
  }

  function cue(next: number, offset = 0) {
    blockedAutoplay = false;
    removeGestureListeners();
    if (index !== next || !audio.hasAttribute("src") || audio.error) {
      index = next;
      audio.src = root + "/" + tracks[next].file;
    }
    if (offset > 0) {
      pendingSeek = offset;
      applyPendingSeek();
    } else {
      pendingSeek = null;
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if not yet loaded
      }
    }
    play();
    update();
  }

  function transport(delta = 0) {
    if (preview !== null) return;
    if (delta) {
      cue((index + delta + tracks.length) % tracks.length);
    } else if (blockedAutoplay) {
      unlockOnGesture();
    } else if (!audio.paused) {
      wantPlaying = false;
      audio.pause();
    } else if (audio.ended || !audio.hasAttribute("src") || audio.error) {
      cue(index, 0);
    } else {
      play();
    }
  }

  function ended() {
    if (index + 1 < tracks.length) cue(index + 1);
    else {
      wantPlaying = false;
      update();
    }
  }

  const events = ["playing", "play", "pause", "seeked", "error"];
  events.forEach((event) => audio.addEventListener(event, update));
  audio.addEventListener("loadedmetadata", applyPendingSeek);
  audio.addEventListener("canplay", applyPendingSeek);
  audio.addEventListener("ended", ended);

  // Pre-configure source at initialTime (caller invokes album.start() once scene is fully initialized).
  if (initialTime > 0 || options?.autoplay) {
    audio.src = root + "/" + tracks[initialIndex].file;
    if (initialOffset > 0) {
      pendingSeek = initialOffset;
      applyPendingSeek();
    }
  }

  return {
    transport,
    start() {
      cue(initialIndex, initialOffset);
    },
    get playing() {
      return !audio.paused && !audio.ended && !audio.error;
    },
    get time() {
      if (preview !== null) return preview;
      const offset =
        pendingSeek !== null && audio.currentTime === 0
          ? pendingSeek
          : audio.currentTime;
      return starts[index] + offset;
    },
    get dragging() {
      return preview !== null;
    },
    scrub(seconds: number) {
      if (preview === null) {
        resume = !audio.paused || blockedAutoplay;
        blockedAutoplay = false;
        removeGestureListeners();
        audio.pause();
      }
      preview = seconds;
      update();
    },
    release(cancel = false) {
      if (preview === null) return;
      const seconds = preview;
      preview = null;
      if (cancel) {
        if (resume) play();
        update();
        return;
      }
      const next = Math.max(0, starts.findLastIndex((start) => start <= seconds));
      cue(next, seconds - starts[next]);
    },
    dispose() {
      wantPlaying = false;
      removeGestureListeners();
      events.forEach((event) => audio.removeEventListener(event, update));
      audio.removeEventListener("loadedmetadata", applyPendingSeek);
      audio.removeEventListener("canplay", applyPendingSeek);
      audio.removeEventListener("ended", ended);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
}
