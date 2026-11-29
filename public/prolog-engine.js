// Universal Scryer Prolog WebAssembly Symbolic Engine (Browser + Node 24+).
// Lazy-initializes and caches the compiled WebAssembly.Module and warm Machine instance.

export const SCRYER_ENGINE_NAME = 'Scryer Prolog (WASM)';

const MANDATORY_PREDICATES = [
  'integrity_conflict/2',
  'explains_anomaly/2',
  'explained_phenomenon/2',
  'testable_prediction/5',
  'empirically_verified/2',
  'observed_anomaly/4',
];

const ISO_BUILTINS = new Set([
  'true/0',
  'false/0',
  'fail/0',
  'repeat/0',
  '!/0',
  'nl/0',
  'halt/0',
  'halt/1',
  'call/1',
  'call/2',
  'call/3',
  'call/4',
  'call/5',
  'call/6',
  'call/7',
  'call/8',
  'catch/3',
  'throw/1',
  'once/1',
  'ignore/1',
  'not/1',
  '\\+/1',
  'findall/3',
  'findall/4',
  'bagof/3',
  'setof/3',
  'var/1',
  'nonvar/1',
  'atom/1',
  'integer/1',
  'float/1',
  'number/1',
  'atomic/1',
  'compound/1',
  'callable/1',
  'ground/1',
  'acyclic_term/1',
  'functor/3',
  'arg/3',
  'copy_term/2',
  'term_variables/2',
  'subsumes_term/2',
  'unify_with_occurs_check/2',
  'compare/3',
  'atom_length/2',
  'atom_concat/3',
  'sub_atom/5',
  'atom_chars/2',
  'atom_codes/2',
  'char_code/2',
  'number_chars/2',
  'number_codes/2',
  'asserta/1',
  'assertz/1',
  'retract/1',
  'retractall/1',
  'abolish/1',
  'current_predicate/1',
  'current_op/3',
  'op/3',
  'set_prolog_flag/2',
  'current_prolog_flag/2',
  'member/2',
  'memberchk/2',
  'append/2',
  'append/3',
  'length/2',
  'reverse/2',
  'sum_list/2',
  'same_length/2',
  'list_min/2',
  'list_max/2',
  'sort/2',
  'msort/2',
  'keysort/2',
  'select/3',
  'nth0/3',
  'nth1/3',
  'maplist/2',
  'maplist/3',
  'maplist/4',
  'maplist/5',
  'between/3',
  'succ/2',
  'plus/3',
  'write/1',
  'writeq/1',
  'write_canonical/1',
  'writeln/1',
  'portray_clause/1',
  'read/1',
  'use_module/1',
  'use_module/2',
  'call_with_inference_limit/3',
]);

let cachedWasmModule = null;
let cachedRuntimePromise = null;
let executionQueue = Promise.resolve();

// The WASM machine does not preload these predicates. In particular, membership and
// bounded integer enumeration in model-generated hypotheses require their Scryer modules.
const ENGINE_IMPORTS = [
  ':- use_module(library(iso_ext)).',
  ':- use_module(library(lists), [member/2, memberchk/2, append/2, append/3, length/2, reverse/2, select/3, nth0/3, nth1/3, maplist/2, maplist/3, maplist/4, sum_list/2, same_length/2, list_min/2, list_max/2]).',
  ':- use_module(library(between), [between/3]).',
].join('\n');

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function isNodeRuntime() {
  return typeof process !== 'undefined' && Boolean(process.versions?.node);
}

/**
 * Strips `%` line comments and `/* ... *\/` block comments safely outside single/double quotes,
 * while normalizing non-ISO digit-leading symbolic tokens (e.g. `1690_1905`, `2.4_to_4.1`) into quoted atoms.
 */
function stripCommentsAndNormalize(source) {
  const text = String(source || '');
  let out = '';
  let plainChunk = '';
  let i = 0;

  const flushPlain = () => {
    if (!plainChunk) return;
    out += plainChunk.replace(
      /(?<![A-Za-z0-9_'])\d+(?:\.\d+)?(?:_[A-Za-z0-9_.]+|[A-Za-z][A-Za-z0-9_.]*)/g,
      (tok) => {
        if (/^(?:0[xobXOB][0-9a-fA-F]+|\d+(?:\.\d+)?[eE][+-]?\d+)$/.test(tok)) return tok;
        return `'${tok}'`;
      },
    );
    plainChunk = '';
  };

  while (i < text.length) {
    const ch = text[i];

    // ISO Prolog character code literal 0'x
    if (ch === '0' && text[i + 1] === "'" && (i === 0 || !/[A-Za-z0-9_]/.test(text[i - 1]))) {
      flushPlain();
      if (text[i + 2] === '\\' && i + 3 < text.length) {
        out += text.slice(i, i + 4);
        i += 4;
      } else {
        out += text.slice(i, Math.min(text.length, i + 3));
        i += 3;
      }
      continue;
    }

    // Single-quoted atom
    if (ch === "'") {
      flushPlain();
      let atom = "'";
      i++;
      while (i < text.length) {
        const c = text[i];
        if (c === '\\' && i + 1 < text.length) {
          atom += c + text[i + 1];
          i += 2;
          continue;
        }
        if (c === "'" && text[i + 1] === "'") {
          atom += "''";
          i += 2;
          continue;
        }
        atom += c;
        i++;
        if (c === "'") break;
      }
      out += atom;
      continue;
    }

    // Double-quoted string
    if (ch === '"') {
      flushPlain();
      let str = '"';
      i++;
      while (i < text.length) {
        const c = text[i];
        if (c === '\\' && i + 1 < text.length) {
          str += c + text[i + 1];
          i += 2;
          continue;
        }
        str += c;
        i++;
        if (c === '"') break;
      }
      out += str;
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && text[i + 1] === '*') {
      flushPlain();
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') out += '\n';
        i++;
      }
      if (i < text.length) i += 2;
      plainChunk += ' ';
      continue;
    }

    // Line comment % ...
    if (ch === '%') {
      flushPlain();
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }

    plainChunk += ch;
    i++;
  }

  flushPlain();
  return out;
}

/**
 * Splits cleaned Prolog text into individual top-level clauses terminated by `.`.
 */
function splitPrologStatements(cleaned) {
  const statements = [];
  let buf = '';
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];

    if (ch === "'" || ch === '"') {
      const quote = ch;
      buf += ch;
      i++;
      while (i < cleaned.length) {
        const c = cleaned[i];
        if (c === '\\' && i + 1 < cleaned.length) {
          buf += c + cleaned[i + 1];
          i += 2;
          continue;
        }
        if (quote === "'" && c === "'" && cleaned[i + 1] === "'") {
          buf += "''";
          i += 2;
          continue;
        }
        buf += c;
        i++;
        if (c === quote) break;
      }
      continue;
    }

    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace > 0) brace--;

    if (ch === '.' && paren === 0 && bracket === 0 && brace === 0) {
      const prev = i > 0 ? cleaned[i - 1] : '';
      const next = i + 1 < cleaned.length ? cleaned[i + 1] : '';
      const isFloatDot = /\d/.test(prev) && /\d/.test(next);
      const isGraphicDot = /[.=+\-*/\\^<>~:?@#$&]/.test(prev) || /[.=+\-*/\\^<>~:?@#$&]/.test(next);
      if (!isFloatDot && !isGraphicDot) {
        const trimmed = buf.trim();
        if (trimmed) statements.push(trimmed + '.');
        buf = '';
        i++;
        continue;
      }
    }

    buf += ch;
    i++;
  }

  const trailing = buf.trim();
  if (trailing) statements.push(trailing.endsWith('.') ? trailing : trailing + '.');
  return statements;
}

function skipQuoted(text, start) {
  const quote = text[start];
  let i = start + 1;
  while (i < text.length) {
    const c = text[i];
    if (c === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (quote === "'" && c === "'" && text[i + 1] === "'") {
      i += 2;
      continue;
    }
    i++;
    if (c === quote) break;
  }
  return i;
}

function splitTopLevelOperator(text, op) {
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(text, i) - 1;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace > 0) brace--;
    else if (
      paren === 0 &&
      bracket === 0 &&
      brace === 0 &&
      text.slice(i, i + op.length) === op
    ) {
      return [text.slice(0, i), text.slice(i + op.length)];
    }
  }
  return null;
}

function splitTopLevelDelimiters(text, retainOperators = false) {
  const parts = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(text, i) - 1;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace > 0) brace--;
    else if (paren === 0 && bracket === 0 && brace === 0) {
      if (ch === ',' || ch === ';') {
        parts.push(text.slice(start, i));
        if (retainOperators) parts.push(ch);
        start = i + 1;
      } else if (ch === '-' && text[i + 1] === '>') {
        parts.push(text.slice(start, i));
        if (retainOperators) parts.push('->');
        start = i + 2;
        i++;
      }
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function countTopLevelArgs(inner) {
  const trimmed = inner.trim();
  if (!trimmed) return 0;
  let count = 1;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(trimmed, i) - 1;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace > 0) brace--;
    else if (ch === ',' && paren === 0 && bracket === 0 && brace === 0) {
      count++;
    }
  }
  return count;
}

function hasMatchingOuterParens(text) {
  if (!text.startsWith('(') || !text.endsWith(')')) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(text, i) - 1;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0 && i < text.length - 1) return false;
    }
  }
  return depth === 0;
}

function hasTopLevelInfixComparison(text) {
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(text, i) - 1;
      continue;
    }
    if (ch === '(') paren++;
    else if (ch === ')' && paren > 0) paren--;
    else if (ch === '[') bracket++;
    else if (ch === ']' && bracket > 0) bracket--;
    else if (ch === '{') brace++;
    else if (ch === '}' && brace > 0) brace--;
    else if (paren === 0 && bracket === 0 && brace === 0) {
      if ('=<>'.includes(ch)) return true;
      if (
        text.slice(i, i + 4) === ' is ' ||
        text.slice(i, i + 4) === '\tis ' ||
        text.slice(i, i + 4) === ' is\n'
      ) {
        return true;
      }
    }
  }
  return false;
}

function parseGoalIndicator(rawGoal) {
  let g = rawGoal.trim();
  while (g) {
    if (hasMatchingOuterParens(g)) {
      g = g.slice(1, -1).trim();
      continue;
    }
    if (g.startsWith('\\+')) {
      g = g.slice(2).trim();
      continue;
    }
    const notMatch = g.match(/^(?:not|once|ignore)\s*\(([\s\S]*)\)$/);
    if (notMatch && hasMatchingOuterParens(g.slice(g.indexOf('(')))) {
      g = notMatch[1].trim();
      continue;
    }
    break;
  }

  if (!g || g === '!' || /^[A-Z_]/.test(g) || hasTopLevelInfixComparison(g)) {
    return null;
  }

  // Handle module-qualified goals like user:foo(X)
  const modSplit = splitTopLevelOperator(g, ':');
  if (modSplit) {
    const modName = modSplit[0].trim();
    if (modName !== 'user') return null;
    g = modSplit[1].trim();
  }

  let functor = null;
  let rest = '';
  const plainMatch = g.match(/^([a-z][A-Za-z0-9_]*)([\s\S]*)$/);
  if (plainMatch) {
    functor = plainMatch[1];
    rest = plainMatch[2].trim();
  } else {
    const quotedMatch = g.match(/^('(?:''|\\.|[^'\\])*')([\s\S]*)$/);
    if (quotedMatch) {
      functor = quotedMatch[1];
      rest = quotedMatch[2].trim();
    }
  }

  if (!functor) return null;
  if (!rest) {
    const ind = `${functor}/0`;
    return ISO_BUILTINS.has(ind) ? null : ind;
  }
  if (hasMatchingOuterParens(rest)) {
    const arity = countTopLevelArgs(rest.slice(1, -1));
    const ind = `${functor}/${arity}`;
    return ISO_BUILTINS.has(ind) ? null : ind;
  }
  return null;
}

function collectBodyIndicators(bodyText, outSet) {
  for (const part of splitTopLevelDelimiters(bodyText)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (hasMatchingOuterParens(trimmed)) {
      collectBodyIndicators(trimmed.slice(1, -1), outSet);
      continue;
    }
    if (trimmed.startsWith('\\+')) {
      collectBodyIndicators(trimmed.slice(2), outSet);
      continue;
    }
    const ind = parseGoalIndicator(trimmed);
    if (ind) outSet.add(ind);
  }
}

// Scryer can trap while compiling a constant arithmetic expression with an unknown
// functor. Calling the same is/2 predicate at runtime lets catch/3 report a precise
// ISO type_error(evaluable, Functor/Arity). Keep the stored clause text intact.
function deferArithmeticGoals(body) {
  if (!/\bis\b/.test(body)) return body;
  return splitTopLevelDelimiters(body, true).map(part => {
    const goal = part.trim();
    if (hasMatchingOuterParens(goal)) return '(' + deferArithmeticGoals(goal.slice(1, -1)) + ')';
    const term = /^([A-Z_]\w*|-?\d+(?:\.\d+)?)\s+is\b\s*([\s\S]+)$/.exec(goal);
    return term ? `call(is, ${term[1]}, (${term[2]}))` : part;
  }).join('');
}

function normalizeClauseInputs(clauses) {
  if (!clauses) return [];
  if (typeof clauses === 'string') return [clauses];
  if (!Array.isArray(clauses)) return [clauses];
  const chunks = [];
  for (const item of clauses) {
    if (!item) continue;
    if (typeof item === 'string') {
      chunks.push(item);
    } else if (typeof item === 'object') {
      const code = item.code ?? item.predicate ?? item.prologRule ?? item.formula ?? '';
      if (typeof code === 'string' && code.trim()) chunks.push(code);
    }
  }
  return chunks;
}

// Compatibility for older discovery snapshots. Keep the saved source available for inspection.
function restoreStoredDiscoverySyntax(statement) {
  if (statement.startsWith('order_of_magnitude_gap(')) {
    return statement.replace(
      /\bratio\((?:'?(\d+)'{1,2}(\.\d+[eE][+-]?\d+)')\)(?=\s*\)\s*\.$)/,
      'ratio($1$2)',
    );
  }
  if (statement.startsWith('model_estimate(external_giant_perturbation,')) {
    return statement.replace(
      /max_uranus_lon_offset_arcsec\((\d+)'(\.\d+)_to_(\d+(?:\.\d+)?)'\)/,
      'max_uranus_lon_offset_arcsec($1$2, $3)',
    );
  }
  if (statement.startsWith('tolerance_available(inverse_square_verified,')) {
    return statement.replace(/, not (?=tolerance_arcsec\()/, ', \\+ ');
  }
  return statement;
}

function analyzeClauses(clauses, extraQueryText = '') {
  const chunks = normalizeClauseInputs(clauses);
  const predicates = new Set(MANDATORY_PREDICATES);
  const definedPredicates = new Set();
  const userDirectives = [];
  const userClauses = [];

  for (const chunk of chunks) {
    const cleaned = stripCommentsAndNormalize(chunk);
    const statements = splitPrologStatements(cleaned);
    for (const statement of statements) {
      const stmt = restoreStoredDiscoverySyntax(statement);
      const bodyWithoutDot = stmt.slice(0, -1).trim();
      if (!bodyWithoutDot) continue;
      if (bodyWithoutDot.startsWith(':-')) {
        const dirBody = bodyWithoutDot.slice(2).trim();
        if (!/^(?:dynamic|discontiguous)\b/.test(dirBody)) {
          userDirectives.push(stmt);
        }
        continue;
      }
      const ruleSplit = splitTopLevelOperator(bodyWithoutDot, ':-');
      if (ruleSplit) {
        const headInd = parseGoalIndicator(ruleSplit[0]);
        if (headInd) {
          predicates.add(headInd);
          definedPredicates.add(headInd);
        }
        collectBodyIndicators(ruleSplit[1], predicates);
      } else {
        const factInd = parseGoalIndicator(bodyWithoutDot);
        if (factInd) {
          predicates.add(factInd);
          definedPredicates.add(factInd);
        }
      }
      userClauses.push(ruleSplit ? ruleSplit[0] + ':-' + deferArithmeticGoals(ruleSplit[1]) + '.' : stmt);
    }
  }

  if (extraQueryText) {
    const cleanedQ = stripCommentsAndNormalize(extraQueryText)
      .replace(/^\s*\?-\s*/, '')
      .trim()
      .replace(/\.\s*$/, '');
    if (cleanedQ) collectBodyIndicators(cleanedQ, predicates);
  }

  const orderedPreds = [...predicates];
  const headerLines = [];
  for (const ind of orderedPreds) {
    headerLines.push(`:- discontiguous(${ind}).`);
    headerLines.push(`:- dynamic(${ind}).`);
  }

  const program = [...headerLines, ...userDirectives, ...userClauses].join('\n');
  return {
    program,
    predicates: orderedPreds,
    definedPredicates,
    clauseCount: userClauses.length,
  };
}

/**
 * Compiles an array of `{id, code, kind}` clause objects or raw Prolog strings into a valid
 * ISO Prolog module text with automatic `:- discontiguous(...)` and `:- dynamic(...)` declarations.
 */
export function compilePrologProgram(clauses) {
  return analyzeClauses(clauses).program;
}

/**
 * Formats a Scryer Prolog term binding into a clean, readable ISO Prolog string.
 */
export function formatPrologTerm(term) {
  if (term === null || term === undefined) return '';
  if (typeof term === 'number' || typeof term === 'bigint') return String(term);
  if (typeof term === 'boolean') return String(term);
  if (typeof term === 'string') return term;
  if (Array.isArray(term)) {
    return '[' + term.map(formatPrologTerm).join(', ') + ']';
  }
  if (typeof term === 'object') {
    if ('functor' in term && Array.isArray(term.args)) {
      if (term.args.length === 0) return String(term.functor);
      if (term.args.length === 2 && (term.functor === '/' || term.functor === ':')) {
        return `${formatPrologTerm(term.args[0])}${term.functor}${formatPrologTerm(term.args[1])}`;
      }
      return `${term.functor}(${term.args.map(formatPrologTerm).join(', ')})`;
    }
    if ('value' in term && (typeof term.value === 'string' || typeof term.value === 'number')) {
      return String(term.value);
    }
    if ('var' in term && typeof term.var === 'string') {
      return term.var;
    }
    if ('numerator' in term && 'denominator' in term) {
      return `${term.numerator}/${term.denominator}`;
    }
    if ('term' in term) {
      return formatPrologTerm(term.term);
    }
    if (typeof term.toProlog === 'function') {
      return term.toProlog();
    }
  }
  return String(term);
}

async function loadScryerRuntime() {
  if (isNodeRuntime()) {
    const fsSpec = 'node:fs/promises';
    const {readFile} = await import(fsSpec);
    const scryerPath = new URL('../node_modules/scryer/dist/scryer.js', import.meta.url);
    const raw = await readFile(scryerPath, 'utf8');
    const match = raw.match(/var scryer_prolog_bg_default = __toBinary\("([A-Za-z0-9+/=]+)"\);/);
    if (!match) {
      const fallbackSpec = 'scryer';
      const mod = await import(fallbackSpec);
      await mod.init();
      return mod;
    }
    if (!cachedWasmModule) {
      const wasmBytes = Buffer.from(match[1], 'base64');
      cachedWasmModule = await WebAssembly.compile(wasmBytes);
    }
    let js = raw.replace(
      /var scryer_prolog_bg_default = __toBinary\("[A-Za-z0-9+/=]+"\);/,
      'var scryer_prolog_bg_default = null;',
    );
    js = js.replace(
      /var initOnce =[\s\S]*?__name\(init2, "init"\);/,
      'var initOnce = null;\nasync function init2(mod) { if (!initOnce) initOnce = scryer_prolog_default({ module_or_path: mod }); return initOnce; }\n__name(init2, "init");',
    );
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(js, 'utf8').toString('base64');
    const mod = await import(dataUrl);
    await mod.init(cachedWasmModule);
    return mod;
  }

  const vendorUrl = new URL('/scryer.js', import.meta.url).href;
  const mod = await import(vendorUrl);
  const compiled = await mod.init(cachedWasmModule || undefined);
  if (compiled instanceof WebAssembly.Module) {
    cachedWasmModule = compiled;
  }
  return mod;
}

/**
 * Lazy-initializes Scryer Prolog WASM and maintains a warm reusable Machine instance.
 */
export async function initPrologEngine() {
  if (!cachedRuntimePromise) {
    cachedRuntimePromise = (async () => {
      const scryer = await loadScryerRuntime();
      const createMachine = () => {
        const pl = new scryer.Prolog({concurrency: 'interrupt'});
        pl.consultText(ENGINE_IMPORTS, 'user');
        return pl;
      };
      return {
        scryer,
        pl: createMachine(),
        createMachine,
        activePredicates: new Set(),
      };
    })().catch((err) => {
      cachedRuntimePromise = null;
      throw err;
    });
  }
  return cachedRuntimePromise;
}

function buildRetractAllGoal(predicates) {
  const goals = [];
  for (const ind of predicates) {
    const slashIdx = ind.lastIndexOf('/');
    if (slashIdx <= 0) continue;
    const functor = ind.slice(0, slashIdx);
    const arity = Number(ind.slice(slashIdx + 1));
    if (!Number.isInteger(arity) || arity < 0) continue;
    const head =
      arity === 0 ? functor : `${functor}(${Array.from({length: arity}, () => '_').join(', ')})`;
    goals.push(`catch(retractall(${head}), _, true)`);
  }
  return goals;
}

function consultCleanly(runtime, program, predicates) {
  if (runtime.activePredicates.size > 0) {
    const cleanupGoals = buildRetractAllGoal(runtime.activePredicates);
    for (let i = 0; i < cleanupGoals.length; i += 24) {
      const batch = cleanupGoals.slice(i, i + 24).join(', ') + '.';
      runtime.pl.queryOnce(batch);
    }
    runtime.activePredicates.clear();
  }
  runtime.pl.consultText(program, 'user');
  for (const ind of predicates) {
    runtime.activePredicates.add(ind);
  }
}

function withEngineLock(task) {
  const run = executionQueue.then(task, task);
  executionQueue = run.catch(() => {});
  return run;
}

function runBoundedGoal(pl, goalBody, maxSolutions = 20, inferenceLimit = 12000) {
  let prefix = '__Xiangli';
  while (goalBody.includes(prefix)) prefix += '_';
  const limitVar = prefix + 'LimitStatus';
  const errorVar = prefix + 'Exception';
  // Catch ISO exceptions inside Prolog. Passing an uncaught exception across the
  // WASM iterator boundary may mask it with a Rust borrow error on the next query.
  const wrappedGoal = `catch(call_with_inference_limit((${deferArithmeticGoals(goalBody)}), ${inferenceLimit}, ${limitVar}), ${errorVar}, true).`;
  const solutions = [];
  let deterministic = false;
  let limitExceeded = false;
  let queryIter = null;

  try {
    queryIter = pl.query(wrappedGoal);
    while (solutions.length < maxSolutions) {
      const step = queryIter.next();
      if (step.done) {
        if (solutions.length <= 1) deterministic = true;
        break;
      }
      const rawBindings = step.value?.bindings || {};
      if (Object.hasOwn(rawBindings, errorVar)) throw Error(formatPrologTerm(rawBindings[errorVar]));
      const statusTerm = rawBindings[limitVar];
      const statusStr = formatPrologTerm(statusTerm);
      if (statusStr === 'inference_limit_exceeded') {
        limitExceeded = true;
        break;
      }
      if (statusStr === '!') {
        deterministic = true;
      }
      const cleanRecord = {};
      for (const [k, v] of Object.entries(rawBindings)) {
        if (k === limitVar || k === errorVar) continue;
        cleanRecord[k] = formatPrologTerm(v);
      }
      solutions.push(cleanRecord);
      if (statusStr === '!') break;
    }
  } finally {
    // After a wasm trap the borrowed machine cannot be dropped; never let that mask the real error.
    try {
      queryIter?.return();
    } catch {}
  }

  return {solutions, deterministic, limitExceeded};
}

function dedupeRecords(records) {
  const seen = new Set();
  const out = [];
  for (const rec of records) {
    const key = JSON.stringify(rec);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(rec);
    }
  }
  return out;
}

/**
 * Verifies a symbolic state's clauses in genuine Scryer Prolog WASM.
 */
export async function localVerifySymbolicState(clauses) {
  return withEngineLock(async () => {
    const t0 = nowMs();
    const {program, predicates, definedPredicates, clauseCount} = analyzeClauses(clauses);
    let runtime;
    try {
      runtime = await initPrologEngine();
    } catch (err) {
      return {
        ok: false,
        engine: SCRYER_ENGINE_NAME,
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
        clauseCount,
        conflicts: [],
        explanations: [],
        predictions: [],
        verified: [],
        error: err?.message || String(err),
      };
    }

    let stage = '加载符号子句';
    function check(goal, limit = 30) {
      stage = goal;
      const result = runBoundedGoal(runtime.pl, goal, limit);
      if (result.limitExceeded) throw Error('推理步数超出安全上限。');
      return result;
    }
    try {
      consultCleanly(runtime, program, predicates);

      const conflictRes = check('integrity_conflict(ConflictType, Detail)');
      const conflicts = dedupeRecords(
        conflictRes.solutions.map((b) => ({
          conflictType: b.ConflictType ?? '',
          detail: b.Detail ?? '',
        })),
      );

      const openExplainRes = check('explains_anomaly(Target, By)');
      const closedPhenomRes = check('explained_phenomenon(Phenomenon, By)');

      const explainedPhenomena = dedupeRecords(
        closedPhenomRes.solutions.map((b) => ({
          phenomenon: b.Phenomenon ?? '',
          by: b.By ?? '',
        })),
      );

      const explanations = dedupeRecords([
        ...openExplainRes.solutions.map((b) => ({
          target: b.Target ?? '',
          by: b.By ?? '',
        })),
        ...explainedPhenomena.map((p) => ({
          target: p.phenomenon,
          by: p.by,
        })),
      ]);

      const predRes = check('testable_prediction(Body, Lon, Tol, Mag, Disk)');
      const predictions = dedupeRecords(
        predRes.solutions.map((b) => ({
          body: b.Body ?? '',
          lon: b.Lon ?? '',
          tol: b.Tol ?? '',
          mag: b.Mag ?? '',
          disk: b.Disk ?? '',
        })),
      );

      const verRes = check('empirically_verified(Body, Match)');
      const verified = dedupeRecords(
        verRes.solutions.map((b) => ({
          body: b.Body ?? '',
          match: b.Match ?? '',
        })),
      );

      const anomRes = check('observed_anomaly(Target, Dev, Epoch, Why)', 20);
      const anomalies = dedupeRecords(
        anomRes.solutions.map((b) => ({
          target: b.Target ?? '',
          deviation: b.Dev ?? '',
          epoch: b.Epoch ?? '',
          reason: b.Why ?? '',
        })),
      );
      const ruledOut = definedPredicates.has('case_rules_out/1')
        ? [...new Set(check('case_rules_out(Cause)').solutions.map(row => row.Cause).filter(Boolean))]
        : undefined;

      return {
        ok: true,
        engine: SCRYER_ENGINE_NAME,
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
        clauseCount,
        conflicts,
        explanations,
        predictions,
        verified,
        explainedPhenomena,
        anomalies,
        ...(ruledOut ? {ruledOut} : {}),
      };
    } catch (err) {
      if (stage === '加载符号子句' || isEngineTrap(err)) {
        try {
          runtime.pl = runtime.createMachine();
          runtime.activePredicates.clear();
        } catch {}
      }
      return {
        ok: false,
        engine: SCRYER_ENGINE_NAME,
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
        clauseCount,
        conflicts: [],
        explanations: [],
        predictions: [],
        verified: [],
        failedQuery: stage === '加载符号子句' ? undefined : stage,
        ...(isEngineTrap(err) ? {engineTrap: true} : {}),
        error: `${stage}：${describeEngineError(err)}`,
      };
    }
  });
}

/**
 * Executes an arbitrary ISO Prolog query string against `clauses` in Scryer Prolog WASM
 * with inference and solution limits.
 */
export async function localRunPrologQuery(clauses, queryText, options = {}) {
  return withEngineLock(async () => {
    const t0 = nowMs();
    const maxSolutions = Number.isInteger(options.maxSolutions) ? options.maxSolutions : 20;
    const inferenceLimit = Number.isInteger(options.inferenceLimit)
      ? options.inferenceLimit
      : 15000;

    const cleanedQuery = stripCommentsAndNormalize(String(queryText || ''))
      .replace(/^\s*\?-\s*/, '')
      .trim()
      .replace(/\.\s*$/, '')
      .trim();

    if (!cleanedQuery) {
      return {
        ok: false,
        engine: SCRYER_ENGINE_NAME,
        solutions: [],
        elapsedMs: 0,
        error: '请输入非空的 ISO Prolog 查询目标。',
      };
    }

    const {program, predicates} = analyzeClauses(clauses, cleanedQuery);
    let runtime;
    try {
      runtime = await initPrologEngine();
    } catch (err) {
      return {
        ok: false,
        engine: SCRYER_ENGINE_NAME,
        solutions: [],
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
        error: err?.message || String(err),
      };
    }

    let consulted = false;
    try {
      consultCleanly(runtime, program, predicates);
      consulted = true;
      const {solutions, deterministic, limitExceeded} = runBoundedGoal(
        runtime.pl,
        cleanedQuery,
        maxSolutions,
        inferenceLimit,
      );
      if (limitExceeded) {
        return {
          ok: false,
          engine: SCRYER_ENGINE_NAME,
          solutions,
          deterministic: false,
          elapsedMs: Number((nowMs() - t0).toFixed(2)),
          error: `推理步数超出安全上限 (${inferenceLimit} inferences)`,
        };
      }
      return {
        ok: true,
        engine: SCRYER_ENGINE_NAME,
        solutions,
        deterministic,
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
      };
    } catch (err) {
      if (!consulted || isEngineTrap(err)) {
        try {
          runtime.pl = runtime.createMachine();
          runtime.activePredicates.clear();
        } catch {}
      }
      return {
        ok: false,
        engine: SCRYER_ENGINE_NAME,
        solutions: [],
        elapsedMs: Number((nowMs() - t0).toFixed(2)),
        ...(isEngineTrap(err) ? {engineTrap: true} : {}),
        error: describeEngineError(err),
      };
    }
  });
}

const TRAP_PATTERN =
  /recursive use of an object|unsafe aliasing|^unreachable$|RuntimeError|memory access out of bounds|out of memory|call stack|unreachable/i;
const TRAP_MESSAGE =
  'Scryer 推理核执行异常，已尝试重置推理核。请检查当前子句和查询。';

export function isEngineTrap(err) {
  const msg = String(err?.message ?? err ?? '');
  return err?.name === 'RuntimeError' || (!/^error\(/.test(msg) && TRAP_PATTERN.test(msg));
}

function describeEngineError(err) {
  return isEngineTrap(err)
    ? TRAP_MESSAGE + ' (' + String(err?.message || err).slice(0, 180) + ')'
    : formatPrologTerm(err?.term ?? err?.message ?? err);
}

/** Cheap structural check so malformed goals never reach (and panic) the wasm parser. */
export function checkGoalSyntax(goal) {
  const stack = [];
  const pairs = {')': '(', ']': '[', '}': '{'};
  let quote = null;
  for (let i = 0; i < goal.length; i++) {
    const ch = goal[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) {
        if (goal[i + 1] === quote) i++;
        else quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if ('([{'.includes(ch)) stack.push(ch);
    else if (pairs[ch]) {
      if (stack.pop() !== pairs[ch]) return `括号不匹配：多余的 “${ch}”。`;
    }
  }
  if (quote) return `引号未闭合：缺少 ${quote}。`;
  if (stack.length) return `括号未闭合：缺少与 “${stack.at(-1)}” 对应的右括号。`;
  return '';
}

// ---- Browser: run Scryer in a dedicated Worker so a hang or wasm trap never freezes the UI ----
const WORKER_TIMEOUT_MS = 10000;
let worker = null;
let workerBroken = false;
let workerSeq = 0;
const workerPending = new Map();

const useWorker = () =>
  !workerBroken && typeof document !== 'undefined' && typeof Worker !== 'undefined';

function failureResult(op, message, ms = 0) {
  const base = {ok: false, engine: SCRYER_ENGINE_NAME, elapsedMs: ms, error: message};
  return op === 'verify'
    ? {...base, clauseCount: 0, conflicts: [], explanations: [], predictions: [], verified: []}
    : {...base, solutions: []};
}

function spawnWorker() {
  const w = new Worker(new URL('./prolog-worker.js', import.meta.url), {type: 'module'});
  w.onmessage = ({data}) => {
    if (worker !== w) return;
    const entry = workerPending.get(data.id);
    if (!entry) return;
    workerPending.delete(data.id);
    clearTimeout(entry.timer);
    entry.resolve(data.error ? failureResult(entry.op, data.error) : data.res);
    if (data.engineTrap || data.res?.engineTrap) restartWorker();
  };
  w.onerror = (event) => {
    event.preventDefault?.();
    if (worker === w) {
      // Worker failed to start at all (e.g. module workers unsupported): fall back to in-page engine.
      workerBroken = true;
      killWorker();
      for (const [id, entry] of [...workerPending]) {
        workerPending.delete(id);
        clearTimeout(entry.timer);
        runLocal(entry.op, entry.args).then(entry.resolve);
      }
    }
  };
  return w;
}

function killWorker() {
  worker?.terminate();
  worker = null;
}

// A trapped wasm instance can poison the next request even when a fresh Machine
// is created in that instance. Other pending calls must move to the new worker.
function restartWorker() {
  killWorker();
  for (const [id, entry] of workerPending) {
    clearTimeout(entry.timer);
    post(id, entry);
  }
}

function runLocal(op, args) {
  return op === 'verify' ? localVerifySymbolicState(...args) : localRunPrologQuery(...args);
}

function post(id, entry) {
  entry.timer = setTimeout(() => {
    if (!workerPending.delete(id)) return;
    restartWorker();
    entry.resolve(
      failureResult(entry.op, `推理超过 ${WORKER_TIMEOUT_MS / 1000} 秒未返回，已终止并重置推理核。请缩小查询范围。`),
    );
  }, WORKER_TIMEOUT_MS);
  worker ??= spawnWorker();
  worker.postMessage({id, op: entry.op, args: entry.args});
}

function callEngine(op, args) {
  if (!useWorker()) return runLocal(op, args);
  return new Promise((resolve) => {
    const id = ++workerSeq;
    const entry = {op, args: JSON.parse(JSON.stringify(args)), resolve};
    workerPending.set(id, entry);
    try {
      post(id, entry);
    } catch {
      workerPending.delete(id);
      clearTimeout(entry.timer);
      workerBroken = true;
      killWorker();
      resolve(runLocal(op, args));
    }
  });
}

export function verifySymbolicState(clauses) {
  return callEngine('verify', [clauses]);
}

export function runPrologQuery(clauses, queryText, options = {}) {
  const goal = String(queryText || '')
    .replace(/^\s*\?-\s*/, '')
    .replace(/\.\s*$/, '');
  const syntax = goal.trim() ? checkGoalSyntax(goal) : '';
  if (syntax) return Promise.resolve(failureResult('query', '语法错误：' + syntax));
  return callEngine('query', [clauses, queryText, options]);
}
