
import { afterEach, describe, expect, it, vi } from 'vitest';
import { claimClipPlayback, releaseClipPlayback } from './playback-focus';

describe('song detail playback focus', () => {
  const pauseSongbook = vi.fn();
  const pauseMini = vi.fn();
  const pauseOther = vi.fn();

  afterEach(() => {
    for (const pause of [pauseSongbook, pauseMini, pauseOther]) {
      releaseClipPlayback(pause);
      pause.mockClear();
    }
  });

  it('pauses existing clips when song detail starts, and pauses detail when another clip starts', () => {
    claimClipPlayback(pauseMini, false);
    claimClipPlayback(pauseOther, false);
    expect(pauseMini).not.toHaveBeenCalled();

    claimClipPlayback(pauseSongbook, true);
    expect(pauseMini).toHaveBeenCalledOnce();
    expect(pauseOther).toHaveBeenCalledOnce();
    expect(pauseSongbook).not.toHaveBeenCalled();

    claimClipPlayback(pauseMini, false);
    expect(pauseSongbook).toHaveBeenCalledOnce();
    expect(pauseOther).toHaveBeenCalledOnce();
  });

  it('does not pause an unmounted or already stopped player', () => {
    claimClipPlayback(pauseSongbook, true);
    releaseClipPlayback(pauseSongbook);
    claimClipPlayback(pauseOther, false);
    expect(pauseSongbook).not.toHaveBeenCalled();
  });
});
