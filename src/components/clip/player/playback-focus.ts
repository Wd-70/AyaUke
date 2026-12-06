
const activePlayers = new Map<() => void, boolean>();

/** Song detail shares playback with the global player and other clip surfaces. */
export function claimClipPlayback(pause: () => void, songbook: boolean) {
  activePlayers.set(pause, songbook);
  for (const [otherPause, otherSongbook] of activePlayers) {
    if (otherPause !== pause && (songbook || otherSongbook)) {
      activePlayers.delete(otherPause);
      otherPause();
    }
  }
}

export function releaseClipPlayback(pause: () => void) {
  activePlayers.delete(pause);
}
