const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const database = new DatabaseSync(':memory:');
database.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, career TEXT, semester INTEGER, role TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`);
const DB = { prepare(sql) { let values = []; return {
  bind(...args) { values = args; return this; },
  async first() { return database.prepare(sql).get(...values) ?? null; },
  async all() { return { results: database.prepare(sql).all(...values) }; },
  async run() { const r = database.prepare(sql).run(...values); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; }
}; }, async batch(statements) { database.exec('BEGIN'); try { const results=[]; for(const s of statements) results.push(await s.run()); database.exec('COMMIT'); return results; } catch(e) { database.exec('ROLLBACK'); throw e; } } };
const modules = {};
function load(name) {
  if (modules[name]) return modules[name];
  const exports = {}; modules[name] = exports;
  const source = ts.transpileModule(readFileSync(name === 'route' ? 'app/api/register/route.ts' : `lib/${name}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(source, { exports, require(path) {
    if(path === 'server-only') return {};
    if(path === 'cloudflare:workers') return { env: { DB } };
    if(path === 'next/server') return { NextResponse: { json: (data, init) => new Response(JSON.stringify(data),init) } };
    if(path.startsWith('./')) return load(path.slice(2));
    if(path.startsWith('@/lib/')) return load(path.slice(6));
    throw Error(path);
  }, crypto: globalThis.crypto, TextEncoder, URL });
  return exports;
}
(async () => {
  const route = load('route'), users = load('users-db');
  const catalog = await (await route.GET()).json();
  assert.ok(catalog.careers.length);
  const valid = {name:'Estudiante Registro QA',email:'registro.qa@itesa.edu.mx',password:'RegistroQA123!',career:catalog.careers[0],semester:3};
  const send = (body, origin='http://localhost') => route.POST(new Request('http://localhost/api/register',{ method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body) }));
  for(const email of ['alumno@gmail.com','alumno@itesa.edu.mx.evil.test','a@sub.itesa.edu.mx','a@@itesa.edu.mx','@itesa.edu.mx','.a@itesa.edu.mx','a..b@itesa.edu.mx','a b@itesa.edu.mx']) assert.equal((await send({...valid,email})).status,400,email);
  for(const change of [{name:' '},{name:123},{semester:99},{semester:1.5},{semester:'3'},{career:'No existe'},{password:'corta'}, {password:123}]) assert.equal((await send({...valid,...change})).status,400);
  assert.equal((await send(null)).status,400);
  assert.equal((await send(valid,'https://otro.test')).status,403);
  assert.equal((await route.POST(new Request('http://localhost/api/register',{method:'POST',body:'{'}))).status,400);
  const disabled = await load('catalog-db').getCatalog();
  await load('catalog-db').saveCatalog({id:disabled.find(e=>e.name===valid.career).id,enabled:false});
  assert.equal((await send(valid)).status,400);
  assert.ok(!(await (await route.GET()).json()).careers.includes(valid.career));
  await load('catalog-db').saveCatalog({id:disabled.find(e=>e.name===valid.career).id,enabled:true});
  const created = await send({...valid,email:'  REGISTRO.QA@ITESA.EDU.MX  ',role:'Administrador',status:'Suspendido'});
  assert.equal(created.status,201); assert.deepEqual(await created.json(),{ok:true});
  const user=await users.login(valid.email,valid.password);
  assert.equal(user.role,'Estudiante');assert.equal(user.status,'Activo');assert.equal(user.email,valid.email);
  assert.equal(user.password_hash,undefined);assert.equal(user.password,undefined);
  assert.equal(await users.login(valid.email,'Incorrecta123!'),null);
  assert.equal((await send({...valid,password:'OtraClave123!'})).status,409);
  assert.ok(await users.login(valid.email,valid.password));
  const results=await Promise.all([send({...valid,email:'concurrente@itesa.edu.mx'}),send({...valid,email:'concurrente@itesa.edu.mx'})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  assert.ok(await users.login('admin123@itesa.edu.mx','Admin123!'));
  console.log('PASS registration: institutional domain, input validation, enabled careers, fixed student role, duplicates and concurrency, login compatibility, malformed JSON and origin.');
  database.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
