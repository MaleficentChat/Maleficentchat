'use strict';

// Dependency-free guard for the active consolidated CSS files.
const fs = require('node:fs');
const path = require('node:path');

const files = ['public/mc-theme.css', 'public/mc-theme-system.css'];
const importantBudgets = { 'public/mc-theme.css': 16697, 'public/mc-theme-system.css': 444 };

function stripComments(input, file) {
  let output = '';
  let quote = '';
  let escaped = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      output += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      output += ch;
    } else if (ch === '/' && input[i + 1] === '*') {
      const end = input.indexOf('*/', i + 2);
      if (end < 0) throw new Error(file + ': unterminated comment');
      output += ' '.repeat(end + 2 - i);
      i = end + 1;
    } else {
      output += ch;
    }
  }
  if (quote) throw new Error(file + ': unterminated string');
  return output;
}

function declarations(body) {
  const result = [];
  let start = 0;
  let quote = '';
  let escaped = false;
  let depth = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ';' && depth === 0) {
      result.push(body.slice(start, i));
      start = i + 1;
    }
  }
  result.push(body.slice(start));
  return result;
}

function validate(source, file) {
  const css = stripComments(source, file);
  const stack = [];
  let quote = '';
  let escaped = false;
  let parens = 0;
  let segmentStart = 0;
  let line = 1;
  const rules = [];

  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '\n') line += 1;
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') parens += 1;
    else if (ch === ')') {
      parens -= 1;
      if (parens < 0) throw new Error(file + ':' + line + ': unmatched )');
    } else if (parens === 0 && ch === '{') {
      stack.push({ open: i, header: css.slice(segmentStart, i).trim(), line });
      segmentStart = i + 1;
    } else if (parens === 0 && ch === '}') {
      const block = stack.pop();
      if (!block) throw new Error(file + ':' + line + ': unmatched }');
      if (!block.header.startsWith('@')) {
        rules.push({ header: block.header, body: css.slice(block.open + 1, i), line: block.line });
      }
      segmentStart = i + 1;
    }
  }

  if (quote) throw new Error(file + ': unterminated string');
  if (parens !== 0) throw new Error(file + ': unbalanced parentheses');
  if (stack.length) throw new Error(file + ':' + stack[stack.length - 1].line + ': unclosed block');

  for (const rule of rules) {
    const seen = new Set();
    for (const declaration of declarations(rule.body)) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const rawValue = declaration.slice(colon + 1).trim();
      const important = /!important\s*$/i.test(rawValue);
      const value = rawValue.replace(/\s*!important\s*$/i, '').trim();
      if (!property || !value) continue;
      const key = property + '\0' + value + '\0' + important;
      if (seen.has(key)) {
        throw new Error(file + ':' + rule.line + ': exact duplicate ' + property + ' declaration in ' + rule.header);
      }
      seen.add(key);
    }
  }
}

for (const relative of files) {
  const source = fs.readFileSync(path.resolve(process.cwd(), relative), 'utf8');
  validate(source, relative);
  const importantCount = (source.match(/!important\b/gi) || []).length;
  if (importantCount > importantBudgets[relative]) {
    throw new Error(relative + ': !important count increased to ' + importantCount
      + ' (budget ' + importantBudgets[relative] + ')');
  }
  process.stdout.write(relative + ': ' + importantCount + '/' + importantBudgets[relative] + ' !important; structure valid.\n');
}
process.stdout.write('CSS structure and cascade-budget checks passed for ' + files.length + ' active stylesheets.\n');
