// File: tools/code/scope.mjs
// ソースの名前調べ（2026-12-27）：1 つのファイルの、取り込み・書き出し・宣言・使われ方・宣言の無い名前を返す
//   node tools/check-free-names.mjs と、作り直しのときの確かめに使う
import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'rolldown/experimental';

/** dir の下の .js・.mjs・.cjs */
export const sourceFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.posix.join(dir, e.name);
  if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'out' ? [] : sourceFiles(p);
  return /\.(js|mjs|cjs)$/.test(e.name) ? [p] : [];
});

export const lineOf = (src, at) => src.slice(0, at).split('\n').length;

/** 同じ所で、2 回は宣言できない種類 */
const ONCE = new Set(['import', 'const', 'let', 'class']);
let TWICE = [];   // いま調べているファイルの、2 回の宣言

class Scope {
  constructor(up, isFunction) { this.up = up; this.isFunction = isFunction; this.names = new Map(); }
  add(name, info) {
    const old = this.names.get(name);
    if (!old) { this.names.set(name, { name, refs: 0, writes: [], ...info }); return this.names.get(name); }
    if (ONCE.has(old.kind) || ONCE.has(info.kind)) TWICE.push({ name, at: info.at });   // 同じ所で、2 回宣言（読みこむと必ず落ちる）
    return old;
  }
  find(name) { for (let s = this; s; s = s.up) if (s.names.has(name)) return s.names.get(name); return null; }
  functionScope() { let s = this; while (!s.isFunction) s = s.up; return s; }
}

/** 分割代入の形から、宣言される名前（Identifier）を順に */
function patternNames(p, fn) {
  if (!p) return;
  if (p.type === 'Identifier') fn(p);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) patternNames(q.type === 'RestElement' ? q.argument : q.value, fn);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) patternNames(q, fn);
  else if (p.type === 'AssignmentPattern') patternNames(p.left, fn);
  else if (p.type === 'RestElement') patternNames(p.argument, fn);
}

/**
 * @returns {{ top: Map<string, object>, imports: object[], exports: { name: string, from: ?string }[], free: Map<string, number[]>, constWrites: object[], twice: object[] }}
 *   free：どこにも宣言の無い名前 → 使った位置。constWrites：const・取り込んだ名前への代入（動かすと必ず落ちる）。twice：同じ所での 2 回の宣言（読みこむと必ず落ちる）
 */
export function analyze(file, src = fs.readFileSync(file, 'utf8')) {
  const res = parseSync(file, src, { sourceType: 'module' });
  if (res.errors?.length) throw new Error(`${file}：${res.errors[0].message}`);
  TWICE = [];
  const top = new Scope(null, true);
  const imports = [];
  const exports = [];
  const uses = [];
  const declare = (scope, id, kind) => scope.add(id.name, { kind, at: id.start });

  /** 分割代入の中の、式（初めの値・計算した鍵）だけを調べる */
  const visitDefaults = (p, s) => {
    if (!p) return;
    if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.computed) visit(q.key, s, q, 'key'); visitDefaults(q.type === 'RestElement' ? q.argument : q.value, s); }
    else if (p.type === 'ArrayPattern') for (const q of p.elements) visitDefaults(q, s);
    else if (p.type === 'AssignmentPattern') { visitDefaults(p.left, s); visit(p.right, s, p, 'right'); }
  };
  const visitFunction = (n, s) => {
    const f = new Scope(s, true);
    if (n.type === 'FunctionExpression' && n.id) declare(f, n.id, 'function');
    if (n.type !== 'ArrowFunctionExpression') f.add('arguments', { kind: 'hidden' });
    for (const q of n.params) { patternNames(q, (id) => declare(f, id, 'param')); visitDefaults(q, f); }
    visit(n.body, f, n, 'body');
  };
  const visit = (n, s, parent, key) => {
    if (!n) return;
    if (Array.isArray(n)) { for (const q of n) visit(q, s, parent, key); return; }
    if (typeof n.type !== 'string') return;
    switch (n.type) {
      case 'ImportDeclaration':
        if (!n.specifiers.length) imports.push({ from: n.source.value, imported: null, local: null, at: n.start });
        for (const q of n.specifiers) {
          const imported = q.type === 'ImportSpecifier' ? (q.imported.name ?? q.imported.value) : q.type === 'ImportDefaultSpecifier' ? 'default' : '*';
          imports.push({ from: n.source.value, imported, local: declare(top, q.local, 'import'), at: q.start });
        }
        return;
      case 'ExportNamedDeclaration':
        if (n.declaration) {
          const d = n.declaration;
          visit(d, s, n, 'declaration');
          if (d.type === 'VariableDeclaration') for (const v of d.declarations) patternNames(v.id, (id) => exports.push({ name: id.name, from: null }));
          else exports.push({ name: d.id.name, from: null });
        }
        for (const q of n.specifiers) {
          exports.push({ name: q.exported.name ?? q.exported.value, from: n.source?.value ?? null, imported: q.local.name ?? q.local.value });
          if (!n.source) uses.push([q.local, s, q, 'local']);
        }
        return;
      case 'ExportAllDeclaration': exports.push({ name: '*', from: n.source.value }); return;
      case 'ExportDefaultDeclaration': visit(n.declaration, s, n, 'declaration'); exports.push({ name: 'default', from: null }); return;
      case 'FunctionDeclaration': if (n.id) declare(s, n.id, 'function'); visitFunction(n, s); return;
      case 'FunctionExpression': case 'ArrowFunctionExpression': visitFunction(n, s); return;
      case 'ClassDeclaration': if (n.id) declare(s, n.id, 'class'); visit(n.superClass, s, n, 'superClass'); visit(n.body, s, n, 'body'); return;
      case 'ClassExpression': visit(n.superClass, s, n, 'superClass'); visit(n.body, s, n, 'body'); return;
      case 'VariableDeclaration': {
        const target = n.kind === 'var' ? s.functionScope() : s;
        for (const v of n.declarations) { patternNames(v.id, (id) => declare(target, id, n.kind)); visitDefaults(v.id, s); visit(v.init, s, v, 'init'); }
        return;
      }
      case 'BlockStatement': case 'StaticBlock': case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': case 'SwitchStatement': {
        const b = new Scope(s, false);
        for (const k of Object.keys(n)) if (k !== 'type') visit(n[k], b, n, k);
        return;
      }
      case 'CatchClause': { const b = new Scope(s, false); patternNames(n.param, (id) => declare(b, id, 'catch')); visit(n.body, b, n, 'body'); return; }
      case 'LabeledStatement': visit(n.body, s, n, 'body'); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;   // MetaProperty：import.meta
      case 'MemberExpression': visit(n.object, s, n, 'object'); if (n.computed) visit(n.property, s, n, 'property'); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) visit(n.key, s, n, 'key'); visit(n.value, s, n, 'value'); return;
      case 'Identifier': uses.push([n, s, parent, key]); return;
      default: for (const k of Object.keys(n)) if (k !== 'type' && n[k] && typeof n[k] === 'object') visit(n[k], s, n, k);
    }
  };
  visit(res.program.body, top, res.program, 'body');

  const free = new Map();
  const constWrites = [];
  for (const [n, s, parent, key] of uses) {
    const e = s.find(n.name);
    const write = (parent?.type === 'AssignmentExpression' && key === 'left') || parent?.type === 'UpdateExpression';
    if (!e) { if (!free.has(n.name)) free.set(n.name, []); free.get(n.name).push(n.start); continue; }
    if (write) e.writes.push(n.start);
    if (!write || parent.operator !== '=') e.refs += 1;
    if (write && (e.kind === 'const' || e.kind === 'import')) constWrites.push({ name: n.name, kind: e.kind, at: n.start });
  }
  return { file, src, top: top.names, imports, exports, free, constWrites, twice: TWICE };
}
