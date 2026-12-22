// File: tools/check-free-names.mjs
// main.js から切り出したファイルが、main.js の変数を宣言せずに使っていないか確かめる（2026-12-04）
//   node tools/check-free-names.mjs src/ui/gameAudio.js …
//   ファイルを渡さなければ、src/ の全 .js（main.js 自身を除く）を対象にする（2026-12-22。npm run test:logic の前段からもこの形で呼ばれる）
//   切り出した各ファイルで「使っている名前」−「そのファイルで宣言した名前」のうち、main.js のトップレベルで宣言されている名前があれば、渡し忘れ
import fs from 'node:fs';
import { parseSync } from 'rolldown/experimental';

function walk(node, fn, parent = null) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const n of node) walk(n, fn, parent); return; }
  if (typeof node.type === 'string') fn(node, parent);
  for (const k of Object.keys(node)) if (k !== 'parent') walk(node[k], fn, typeof node.type === 'string' ? node : parent);
}
/** 名前として使っている（obj.prop の prop・{ key: … } の key・ラベル・import/export の元の名前は除く） */
const isRef = (n, p) => !(p && ((p.type === 'MemberExpression' || p.type === 'StaticMemberExpression') && p.property === n && !p.computed)
  && true) && !(p && (p.type === 'Property' || p.type === 'MethodDefinition' || p.type === 'PropertyDefinition') && p.key === n && !p.computed && !p.shorthand)
  && !(p && (p.type === 'LabeledStatement' || p.type === 'BreakStatement' || p.type === 'ContinueStatement'))
  && !(p && p.type === 'ImportSpecifier' && p.imported === n)
  && !(p && p.type === 'ExportSpecifier' && p.exported === n);
function names(file) {
  const ast = parseSync(file, fs.readFileSync(file, 'utf8'), { sourceType: 'module' }).program;
  const declared = new Set();
  const used = new Set();
  const addPattern = (p) => walk(p, (n) => { if (n.type === 'Identifier' || n.type === 'BindingIdentifier') declared.add(n.name); });
  walk(ast, (n) => {
    if (n.type === 'VariableDeclarator') addPattern(n.id);
    else if ((n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') ) { if (n.id) declared.add(n.id.name); for (const p of n.params?.items ?? n.params ?? []) addPattern(p); if (n.params?.rest) addPattern(n.params.rest); }
    else if (n.type === 'ClassDeclaration' && n.id) declared.add(n.id.name);
    else if (n.type === 'ImportSpecifier' || n.type === 'ImportDefaultSpecifier' || n.type === 'ImportNamespaceSpecifier') declared.add(n.local.name);
    else if (n.type === 'CatchClause' && n.param) addPattern(n.param);
    else if (n.type === 'IdentifierReference') used.add(n.name);
  });
  // oxc の古い形（Identifier のみ）にも対応：参照っぽい Identifier を拾う
  walk(ast, (n, p) => { if (n.type === 'Identifier' && isRef(n, p)) used.add(n.name); });
  return { ast, declared, used };
}
function topLevel(file) {
  const { ast } = names(file);
  const top = new Set();
  for (const st of ast.body) {
    const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (!d) continue;
    if (d.type === 'VariableDeclaration') for (const x of d.declarations) walk(x.id, (n) => { if (n.type === 'Identifier' || n.type === 'BindingIdentifier') top.add(n.name); });
    else if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id) top.add(d.id.name);
    else if (d.type === 'ImportDeclaration') for (const s of d.specifiers ?? []) top.add(s.local.name);
  }
  return top;
}
const mainTop = topLevel('src/main.js');
const targets = process.argv.slice(2);
if (!targets.length) {
  const collect = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? collect(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []));
  targets.push(...collect('src').filter((f) => f !== 'src/main.js').sort());
}
const verbose = process.argv.length > 2;
let bad = 0;
for (const f of targets) {
  const { declared, used } = names(f);
  const miss = [...used].filter((n) => !declared.has(n) && mainTop.has(n));
  if (miss.length) { bad += 1; console.log(`${f}：main.js の名前を、宣言せずに使っている → ${miss.join(', ')}`); }
  else if (verbose) console.log(`${f}：ok`);
}
if (!verbose) console.log(`check-free-names：${targets.length} ファイルを確認、違反 ${bad} 件`);
process.exit(bad ? 1 : 0);
