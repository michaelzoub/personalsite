import tracks from "./resort.json";

const root = (
  process.env.NEXT_PUBLIC_PLAYER_MEDIA_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://pub-ce94f9ca6db9475cbe4c383be3c6c258.r2.dev"
    : "/player-audio")
).replace(/\/$/, "");
const duration = tracks.reduce((sum, track) => sum + track.duration, 0);
export const starts = tracks.map((_, i) =>
  tracks.slice(0, i).reduce((sum, track) => sum + track.duration, 0),
);
export const radiusAt = (seconds: number) => 1.49 - (0.87 * seconds) / duration;
export const timeAt = (radius: number) =>
  Math.max(0, Math.min(duration - 0.5, ((1.49 - radius) * duration) / 0.87));

export function createAlbum(audio: HTMLAudioElement, update: () => void) {
  let index = 0;
  let preview: number | null = null;
  let resume = false;
  function play() {
    audio.play().catch((error) => {
      if (error.name !== "AbortError") update();
    });
  }
  function cue(next: number, offset = 0) {
    if (index !== next || !audio.hasAttribute("src") || audio.error) {
      index = next;
      audio.src = root + "/" + tracks[next].file;
    }
    audio.currentTime = offset;
    play();
    update();
  }
  function transport(delta = 0) {
    if (preview !== null) return;
    if (delta) cue((index + delta + tracks.length) % tracks.length);
    else if (!audio.paused) audio.pause();
    else if (audio.ended || !audio.hasAttribute("src") || audio.error) cue(0);
    else play();
  }
  function ended() {
    if (index + 1 < tracks.length) cue(index + 1);
    else update();
  }
  const events = ["playing", "play", "pause", "seeked", "error"];
  events.forEach((event) => audio.addEventListener(event, update));
  audio.addEventListener("ended", ended);
  return {
    transport,
    get time() {
      return preview ?? starts[index] + audio.currentTime;
    },
    get dragging() {
      return preview !== null;
    },
    scrub(seconds: number) {
      if (preview === null) {
        resume = !audio.paused;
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
      const next = starts.findLastIndex((start) => start <= seconds);
      cue(next, seconds - starts[next]);
    },
    dispose() {
      events.forEach((event) => audio.removeEventListener(event, update));
      audio.removeEventListener("ended", ended);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
}
