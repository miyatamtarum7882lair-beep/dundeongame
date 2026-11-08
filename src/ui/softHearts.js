// File: src/ui/softHearts.js
// ⑤ 柔らかさの印：ハートの数（ふつう ♡・やわらか ♡♡・とろける ♡♡♡）。とろける段階は、ハートが溶けて垂れた形になる
const SVG_NS = 'http://www.w3.org/2000/svg';
const HEART = 'M12 21s-7.5-4.6-9.6-9.2C.8 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.8 3.8 4.2 7.3C19.5 16.4 12 21 12 21z';
// 溶けたハート：下の縁がとろけて、しずくが垂れる
const MELT = 'M12 19.5c-1.2.9-1.6 2.2-1.6 3.1 0 1 .7 1.6 1.6 1.6s1.6-.6 1.6-1.6c0-.9-.4-2.2-1.6-3.1zM6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.8 3.8 4.2 7.3-.6 1.3-1.5 2.5-2.6 3.6.2 1.4-.3 2.3-1.1 2.3-.7 0-1.1-.6-1.2-1.3-.9.7-1.8 1.4-2.7 2-.3 1.6-1 2.3-1.9 1.4-.9-.6-1.9-1.3-2.9-2-.1.8-.6 1.4-1.3 1.4-.9 0-1.3-1-1-2.4C4 14.1 3 12.9 2.4 11.8.8 8.3 3 4.5 6.6 4.5z';

/** n: 0〜3、melting: とろける段階 */
export function softHeartsEl(n, melting, color = '#ff6fb5') {
  const wrap = document.createElement('span');
  Object.assign(wrap.style, { display: 'inline-flex', gap: '1px', verticalAlign: 'middle', marginRight: '4px' });
  for (let i = 0; i < 3; i++) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 26');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '15');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', melting ? MELT : HEART);
    const on = i < n;
    path.setAttribute('fill', on ? color : 'none');
    path.setAttribute('stroke', on ? color : 'rgba(255,190,225,.35)');
    path.setAttribute('stroke-width', on ? '0' : '1.6');
    svg.append(path);
    wrap.append(svg);
  }
  wrap.title = ['しっかり', 'ふつう', 'やわらか', 'とろける'][melting ? 3 : n] ?? '';
  return wrap;
}
