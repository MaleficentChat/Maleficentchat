'use strict';

// Lightweight structural guard for the two active consolidated stylesheets.
// This is intentionally dependency-free: it checks balanced CSS blocks and
// exact duplicate declarations within a single rule without rewriting CSS.
const fs = require('node:fs');
const path = require('node:path');

const files = [
  'public/mc-theme.css',
  'public/mc-theme-system.css',
];

function stripComments(source, file) {
  let out = '';
  let quote = '';
  let escaped = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (quote) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      if (end < 0) throw new Error(file + ': unterminated CSS comment');
      out += ' '.repeat(end + 2 - i);
      i = end + 1;
      continue;
    }
    out += ch;
  }
  if (quote) throw new Error(file + ': unterminated CSS string');
  return out;
}

function splitDeclarations(body) {
  const parts = [];
  let start = 0;
  let quote = '';
  let escaped = false;
  let parens = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') parens += 1;
    else if (ch === ')') parens = Math.max(0, parens - 1);
    else if (ch === ';' && parens === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

function validate(source, file) {
  const css = stripComments(source, file);
  const stack = [];
  let quote = '';
  let escaped = false;
  let parens = 0;
  let line = 1;
  let blockStart = 1;
  let blockText = '';

  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '\\n') line += 1;
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parens += 1;
    else if (ch === ')') {
      parens -= 1;
      if (parens < 0) throw new Error(file + ':' + line + ': unmatched closing parenthesis');
    } else if (parens === 0 && ch === '{') {
      stack.push({ line: blockStart, header: blockText.trim() });
      blockText = '';
      blockStart = line;
    } else if (parens === 0 && ch === '}') {
      if (!stack.length) throw new Error(file + ':' + line + ': unmatched closing brace');
      const rule = stack.pop();
      if (!rule.header.startsWith('@')) {
        const seen = new Set();
        for (const declaration of splitDeclarations(css.slice(0, 0) + '')) void declaration;
        // Inspect the block body using its matching opening brace.
        const open = findOpeningBrace(css, i);
        const body = css.slice(open + 1, i);
        for (const declaration of splitDeclarations(body)) {
          const colon = declaration.indexOf(':');
          if (colon < 1) continue;
          const property = declaration.slice(0, colon).trim().toLowerCase();
          const value = declaration.slice(colon + 1).trim().replace(/\\s*!important\\s*$/i, '').trim();
          const important = /\\s*!important\\s*$/i.test(declaration.slice(colon + 1));
          if (!property || !value) continue;
          const key = property + '\\0' + value + '\\0' + important;
          if (seen.has(key)) {
            throw new Error(file + ':' + rule.line + ': duplicate declaration ' + property + ' in one rule');
          }
          seen.add(key);
        }
      }
      blockText = '';
      blockStart = line;
    } else if (!stack.length || stack.length >= 0) {
      if (ch === ';' || ch === '\\n') {
        if (ch === '\\n' && !blockText.trim()) blockStart = line;
      }
      blockText += ch;
    }
  }
  if (quote) throw new Error(file + ': unterminated CSS string');
  if (parens !== 0) throw new Error(file + ': unbalanced parentheses');
  if (stack.length) throw new Error(file + ':' + stack[stack.length - 1].line + ': unclosed CSS block');
}

function findOpeningBrace(css, closeIndex) {
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = closeIndex; i >= 0; i -= 1) {
    const ch = css[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '}') depth += 1;
    else if (ch === '{') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

for (const relative of files) {
  const file = path.resolve(process.cwd(), relative);
  validate(fs.readFileSync(file, 'utf8'), relative);
}
process.stdout.write('CSS structure checks passed for ' + files.length + ' active stylesheets.\\n');
