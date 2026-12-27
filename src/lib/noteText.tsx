import React from 'react';

/**
 * Cleans legacy mid-word/mid-bracket 900-char Wiktionary truncations, splits dense
 * multi-sentence blocks into scannable paragraphs, and highlights quoted glosses
 * and reconstructed Proto-* roots inline.
 */
export function splitNote(raw: string): string[] {
  let text = raw
    // Clean Cuneiform/Egyptian Hieroglyphs/Phoenician glyphs that render as tofu boxes, keeping transliteration
    .replace(/[\u{12000}-\u{1467F}\u{10800}-\u{109FF}]+\s*\(([^,)]+),\s*([^)]+)\)/gu, '$1 ($2)')
    .replace(/[\u{12000}-\u{1467F}\u{10800}-\u{109FF}]+/gu, '')
    .normalize('NFD')
    .replace(/\u0306/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/\bCognates\s+Cognate with\b/gi, 'Cognate with')
    .replace(/\bfurther possible etymology and cognates\s+/gi, '\n')
    .replace(/\s+\*\s+(?=[A-Z])/g, '; ')
    .trim();

  // Detect abrupt truncation (missing terminal punctuation or unclosed bracket/paren/quote)
  const hasUnclosedBracket = (text.match(/\[/g) || []).length > (text.match(/\]/g) || []).length;
  const hasUnclosedParen = (text.match(/\(/g) || []).length > (text.match(/\)/g) || []).length;
  const hasUnclosedQuote = (text.match(/“/g) || []).length > (text.match(/”/g) || []).length;
  const endsCleanly = /[.!?”\])]$/.test(text);

  if (!endsCleanly || hasUnclosedBracket || hasUnclosedParen || hasUnclosedQuote) {
    // Snap back to the last complete sentence ending outside parentheses
    let depth = 0;
    let lastSentenceEnd = -1;
    let lastClauseEnd = -1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if ((ch === '.' || ch === '!' || ch === '?') && (i === text.length - 1 || text[i + 1] === ' ')) {
          // Avoid splitting after "c." (circa)
          const before = text.slice(Math.max(0, i - 3), i + 1);
          if (!/\bc\.$|\be\.g\.$|\bi\.e\.$/i.test(before)) {
            lastSentenceEnd = i;
          }
        } else if ((ch === ';' || ch === ',') && text[i + 1] === ' ') {
          lastClauseEnd = i;
        }
      }
    }

    if (lastSentenceEnd >= Math.floor(text.length * 0.35)) {
      text = text.slice(0, lastSentenceEnd + 1).trim();
    } else if (lastClauseEnd >= Math.floor(text.length * 0.35)) {
      text = `${text.slice(0, lastClauseEnd).trim()}…`;
    } else {
      text = text.replace(/\s+\[[^\]]*$/, '').replace(/\s+\S*$/, '').trim();
      if (text && !/[.!?…]$/.test(text)) text += '…';
    }
  }

  // Split into clean sentences (preserving parens and "c. 1562")
  const rawChunks = text.split('\n').flatMap((chunk) => {
    const sentences: string[] = [];
    let start = 0;
    let depth = 0;
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0 && (ch === '.' || ch === '!' || ch === '?') && chunk[i + 1] === ' ') {
        const before = chunk.slice(Math.max(0, i - 4), i + 1);
        const after = chunk.slice(i + 2, i + 6);
        if (!/\bc\.$|\bed\.$|\bvol\.$|\bno\.$/i.test(before) && /^[A-Z]/.test(after)) {
          sentences.push(chunk.slice(start, i + 1).trim());
          start = i + 2;
        }
      }
    }
    const tail = chunk.slice(start).trim();
    if (tail) sentences.push(tail);
    return sentences;
  });

  // Group into breathable paragraphs: break before new topics or whenever a paragraph is already substantial
  const paragraphs: string[] = [];
  let current = '';
  const TOPIC_STARTERS = /^(?:The noun|The verb|The adjective|Spelling|Cognate|Doublet|Compare|Equivalent|By surface|Previous|First appears|Coined|In the|Later|Originally)/i;

  for (const s of rawChunks) {
    if (!current) {
      current = s;
    } else if (current.length > 220 || s.length > 220 || TOPIC_STARTERS.test(s)) {
      paragraphs.push(current);
      current = s;
    } else {
      current = `${current} ${s}`;
    }
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}

export function renderNoteText(paragraph: string): React.ReactNode {
  // Highlight reconstructed Proto-* roots (*dwóh₁, *gʰeh₁bʰ-) and quoted glosses (“...”)
  const tokenRx = /(\*[a-zA-Z\u00C0-\u024F\u02B0-\u02FF\u1D00-\u1EFF\u2080-\u2089-]+|“[^”]{1,120}”)/g;
  const parts = paragraph.split(tokenRx);
  return parts.map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith('*') && seg.length >= 2) {
      return (
        <span
          key={i}
          className="word-specimen"
          style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--root-accent)' }}
        >
          {seg}
        </span>
      );
    }
    if (seg.startsWith('“') && seg.endsWith('”')) {
      return (
        <span
          key={i}
          className="word-specimen"
          style={{ fontStyle: 'italic', color: 'var(--ink-secondary)' }}
        >
          {seg}
        </span>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}
