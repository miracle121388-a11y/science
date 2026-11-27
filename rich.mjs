import {marked} from 'marked';
import DOMPurify from 'dompurify';
import katex from 'katex';
export {unzipSync, strFromU8, zipSync} from 'fflate';
export function renderText(target, source) {
  const formulas = [];
  const key = crypto.randomUUID().replaceAll('-', '');
  const body = String(source || '').replace(
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([^\n]+?)\\\)|\$([^$\n]+?)\$/g,
    (m, a, b, c, d) => {
      formulas.push({tex: a || b || c || d, display: !!(a || b)});
      return 'XMATH' + key + 'N' + (formulas.length - 1) + 'X';
    },
  );
  const fragment = DOMPurify.sanitize(marked.parse(body, {breaks: true}), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'p',
      'strong',
      'em',
      'ul',
      'ol',
      'li',
      'code',
      'pre',
      'br',
      'h1',
      'h2',
      'h3',
      'h4',
      'table',
      'thead',
      'tbody',
      'tr',
      'td',
      'th',
      'blockquote',
      'a',
      'hr',
      'del',
      'sub',
      'sup',
    ],
    ALLOWED_ATTR: ['href'],
  });
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const pattern = new RegExp('XMATH' + key + 'N(\\d+)X', 'g');
  for (const n of nodes) {
    const text = n.textContent;
    const parts = [...text.matchAll(pattern)];
    if (!parts.length) continue;
    let start = 0;
    const list = [];
    for (const m of parts) {
      list.push(text.slice(start, m.index));
      const f = formulas[Number(m[1])],
        span = document.createElement(f.display ? 'div' : 'span');
      span.className = 'formula';
      katex.render(f.tex, span, {
        output: 'mathml',
        displayMode: f.display,
        throwOnError: false,
        trust: false,
        maxExpand: 200,
      });
      list.push(span);
      start = m.index + m[0].length;
    }
    n.replaceWith(...list, text.slice(start));
  }
  for (const a of fragment.querySelectorAll('a')) {
    if (!/^https?:\/\//i.test(a.getAttribute('href') || '')) a.removeAttribute('href');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  target.append(fragment);
}
