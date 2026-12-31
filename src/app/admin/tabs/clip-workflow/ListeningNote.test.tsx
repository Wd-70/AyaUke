import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ListeningNote from './ListeningNote';

describe('ListeningNote', () => {
  it('leaves no placeholder when the item has no review', () => {
    expect(renderToStaticMarkup(<ListeningNote />)).toBe('');
    expect(renderToStaticMarkup(<ListeningNote note=" " />)).toBe('');
  });
  it('renders a plain-text listening note without indicating timing verification', () => {
    const result = renderToStaticMarkup(<ListeningNote note="제외 · 1절 뒤 반주가 끝남 <재확인>" />);
    expect(result).toContain('AI 청취 메모');
    expect(result).toContain('제외 · 1절 뒤 반주가 끝남 &lt;재확인&gt;');
    expect(result).not.toContain('검증');
  });
});
