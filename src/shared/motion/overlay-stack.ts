/**
 * 상세 창 위에 다른 창(시트·확인 창 등)이 떠 있는지. 떠 있으면 Escape는 그 창이 먼저
 * 처리해야 하므로, 아래 창의 Escape 처리기는 아무것도 하지 않는다.
 */
export function hasOverlayAbove(base: Element | null): boolean {
  if (typeof document === 'undefined') return false;
  return [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [data-overlay-layer]')]
    .some((el) => !base || (!base.contains(el) && !el.contains(base)));
}
