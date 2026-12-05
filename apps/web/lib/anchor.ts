// Text-quote anchoring (the W3C Web Annotation "TextQuoteSelector", as Hypothesis and Google
// Docs-style tools use it). A selection is saved as its exact words plus a little text either
// side, so it can be found again in a later Version even if the text around it moved.
import type { CommentAnchor } from '@nineacre/db';

const CONTEXT = 32;

interface TextMap { text: string; nodes: { node: Text; start: number }[] }

/** All visible text under `root`, with where each text node starts in it. */
export function textMap(root: Node): TextMap {
  const nodes: TextMap['nodes'] = [];
  let text = '';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('[data-comment-ignore],script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n as Text, start: text.length });
    text += (n as Text).data;
  }
  return { text, nodes };
}

function offsetOf(map: TextMap, node: Node, offset: number): number | null {
  if (node.nodeType !== Node.TEXT_NODE) {
    // An element boundary (triple-click selections end on one): the first text node at or after it.
    const r = document.createRange();
    r.setStart(node, offset);
    const next = map.nodes.find((x) => r.comparePoint(x.node, 0) >= 0);
    return next ? next.start : map.text.length;
  }
  const hit = map.nodes.find((x) => x.node === node);
  return hit ? hit.start + offset : null;
}

function rangeAt(map: TextMap, start: number, end: number): Range | null {
  const locate = (pos: number, atEnd: boolean) => {
    for (const x of map.nodes) {
      const len = x.node.data.length;
      if (pos < x.start + len || (atEnd && pos === x.start + len)) return { node: x.node, offset: pos - x.start };
    }
    return null;
  };
  const a = locate(start, false), b = locate(end, true);
  if (!a || !b) return null;
  const r = document.createRange();
  r.setStart(a.node, a.offset);
  r.setEnd(b.node, b.offset);
  return r;
}

/** Describe a selection inside one block as a text anchor. */
export function describeSelection(block: Element, blockId: string, range: Range): Extract<CommentAnchor, { kind: 'text' }> | null {
  const map = textMap(block);
  const s = offsetOf(map, range.startContainer, range.startOffset);
  const e = offsetOf(map, range.endContainer, range.endOffset);
  if (s === null || e === null || e <= s) return null;
  const exact = map.text.slice(s, e);
  if (!exact.trim()) return null;
  // Trim whitespace the selection picked up at either end, then snap to whole words (a drag
  // rarely starts exactly on a word boundary), so the highlight hugs what was meant.
  const lead = exact.length - exact.trimStart().length, trail = exact.length - exact.trimEnd().length;
  let start = s + lead, end = e - trail;
  const word = /[\p{L}\p{N}’'-]/u;
  while (start > 0 && word.test(map.text[start - 1]!) && word.test(map.text[start]!)) start--;
  while (end < map.text.length && word.test(map.text[end]!) && word.test(map.text[end - 1]!)) end++;
  return {
    blockId, kind: 'text', start,
    quote: { exact: map.text.slice(start, end), prefix: map.text.slice(Math.max(0, start - CONTEXT), start), suffix: map.text.slice(end, end + CONTEXT) },
  };
}

/** Find a text anchor again: every place the words occur, scored by matching context and nearness to where they were. */
export function findQuote(block: Element, a: Extract<CommentAnchor, { kind: 'text' }>): Range | null {
  const map = textMap(block);
  const { exact, prefix, suffix } = a.quote;
  let best: { at: number; score: number } | null = null;
  for (let at = map.text.indexOf(exact); at !== -1; at = map.text.indexOf(exact, at + 1)) {
    const pre = map.text.slice(Math.max(0, at - prefix.length), at), suf = map.text.slice(at + exact.length, at + exact.length + suffix.length);
    let score = 0;
    for (let i = 1; i <= Math.min(pre.length, prefix.length) && pre.at(-i) === prefix.at(-i); i++) score++;
    for (let i = 0; i < Math.min(suf.length, suffix.length) && suf[i] === suffix[i]; i++) score++;
    if (a.start !== undefined) score -= Math.min(Math.abs(at - a.start) / 1000, 8);
    if (!best || score > best.score) best = { at, score };
  }
  return best ? rangeAt(map, best.at, best.at + exact.length) : null;
}
