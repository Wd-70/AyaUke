
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';
import { readClipViewerPreference, writeClipViewerPreference } from './clip-viewer-utils';

const viewKey = 'songbookClipView';

export function useClipViewerMode(hasVideos: boolean, onLargeViewChange?: (close: (() => void) | null) => void) {
  const [prefersLarge, setPrefersLarge] = useState(false);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const update = () => setWide(media.matches);
    update();
    // 상세 창이 먼저 히스토리에 올라간 뒤 저장된 보기를 복원한다.
    setPrefersLarge(readClipViewerPreference(viewKey) === 'large');
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const setLarge = useCallback((large: boolean) => {
    setPrefersLarge(large);
    writeClipViewerPreference(viewKey, large ? 'large' : 'list');
  }, []);
  const large = wide && prefersLarge && hasVideos;
  const close = useCallback(() => setLarge(false), [setLarge]);
  useOverlayHistory(large, close);

  useLayoutEffect(() => {
    if (!large) return;
    onLargeViewChange?.(close);
    return () => onLargeViewChange?.(null);
  }, [large, close, onLargeViewChange]);

  return { large, setLarge };
}
