const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const database = new DatabaseSync(':memory:');
database.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, career TEXT, semester INTEGER,
  role TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`);
function prepare(sql) {
  let values = [];
  return { bind(...args) { values = args; return this; },
    async first() { return database.prepare(sql).get(...values) ?? null; },
    async all() { return { results: database.prepare(sql).all(...values) }; },
    async run() { const result = database.prepare(sql).run(...values); return { meta: { changes: result.changes, last_row_id: Number(result.lastInsertRowid) } }; }
  };
}
const DB = { prepare, async batch(statements) {
  database.exec('BEGIN');
  try { const result = []; for (const statement of statements) result.push(await statement.run()); database.exec('COMMIT'); return result; }
  catch (error) { database.exec('ROLLBACK'); throw error; }
} };
const modules = {};
function load(name) {
  if (modules[name]) return modules[name];
  const exports = {}; modules[name] = exports;
  const source = ts.transpileModule(readFileSync(`lib/${name}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(source, { exports, require(path) {
    if (path === 'server-only') return {};
    if (path === 'cloudflare:workers') return { env: { DB } };
    if (path.startsWith('./')) return load(path.slice(2));
    throw new Error(path);
  }, crypto: globalThis.crypto, TextEncoder, URL });
  return exports;
}
(async()=>{
 const users=load('users-db'),listings=load('listings-db'),catalog=load('catalog-db'),loans=load('loans-db'),messages=load('messages-db'),notifications=load('notifications-db'),donations=load('public-donations-db'),reports=load('reports-db');
 const a=await users.login('prueba123@itesa.edu.mx','Prueba123!'),b=await users.login('prueba456@itesa.edu.mx','Prueba456!'),c=await users.login('prueba789@itesa.edu.mx','Prueba789!'),admin=await users.login('admin123@itesa.edu.mx','Admin123!');
 await loans.getLoans(a);const entries=await catalog.getCatalog();
 const image='data:image/png;base64,iVBORw0KGgo=';
 const draft={title:'Recurso compartido',description:'Prueba de publicación',condition:'Bueno',category:entries.find(e=>e.kind==='category').name,career:entries.find(e=>e.kind==='career'&&e.enabled).name,semester:2,mode:'Préstamo',returnDays:7,image};
 for(const days of [-6,0,1.5,366,'7',NaN])await assert.rejects(listings.createListing(a,{...draft,returnDays:days}),e=>e.status===400);
 await assert.rejects(listings.createListing(a,{...draft,image:'javascript:alert(1)'}),e=>e.status===400);
 await listings.createListing(a,draft);const item=(await listings.getListings(b))[0];assert.ok(item.id>1000);assert.equal(item.image,image);assert.equal(item.ownerId,a.id);assert.equal(item.mine,false);
 await assert.rejects(listings.changeListing(b,{id:item.id,action:'status',status:'Cerrado'}),e=>e.status===409);
 // Multi-photo edits preserve state and enforce owner, mode and loan restrictions.
 await assert.rejects(listings.changeListing(b,{...draft,id:item.id,action:'edit',images:[image,image]}),e=>e.status===409);
 await assert.rejects(listings.createListing(a,{...draft,images:Array(7).fill(image)}),e=>e.status===400);
 await assert.rejects(listings.createListing(a,{...draft,images:['javascript:bad']}),e=>e.status===400);
 await listings.changeListing(a,{...draft,id:item.id,action:'edit',title:'Editado',images:[image,image]});
 let edited=(await listings.getListings(a)).find(i=>i.id===item.id);assert.equal(edited.title,'Editado');assert.equal(edited.images.length,2);assert.equal(edited.image,image);
 await listings.changeListing(a,{id:item.id,action:'status',status:'Cerrado'});
 await listings.changeListing(a,{...draft,id:item.id,action:'edit',images:[]});
 edited=(await listings.getListings(a)).find(i=>i.id===item.id);assert.equal(edited.status,'Cerrado');assert.equal(edited.images.length,0);
 await listings.changeListing(a,{id:item.id,action:'status',status:'Disponible'});

 await listings.changeListing(b,{id:item.id,action:'request'});await listings.changeListing(c,{id:item.id,action:'request'});
 assert.equal((await listings.getListings(a))[0].applicants.length,2);assert.equal((await listings.getListings(b))[0].applicants.length,0);
 await assert.rejects(listings.changeListing(b,{id:item.id,action:'request'}),e=>e.status===409);
 const notice=(await notifications.getNotifications(a)).find(n=>n.section==='publicaciones');assert.equal(notice.count,2);
 await notifications.markSectionRead(a,'publicaciones',notice.lastId);assert.equal((await notifications.getNotifications(a)).find(n=>n.section==='publicaciones').count,0);
 await listings.changeListing(a,{id:item.id,action:'lend',recipientId:b.id});
 await assert.rejects(listings.changeListing(a,{id:item.id,action:'lend',recipientId:c.id}),e=>e.status===409);
 assert.equal((await listings.getListings(c))[0].status,'Prestado');
 await assert.rejects(listings.changeListing(a,{...draft,id:item.id,action:'edit'}),e=>e.status===409);
 await assert.rejects(listings.changeListing(c,{id:item.id,action:'request'}),e=>e.status===409);
 const loan=(await loans.getLoans(b)).loans.find(l=>l.listingId===item.id);await assert.rejects(loans.confirmReturn(a,loan.id),e=>e.status===409);
 await loans.confirmReturn(b,loan.id);assert.equal((await listings.getListings(c))[0].status,'Prestado');await loans.confirmReturn(a,loan.id);assert.equal((await listings.getListings(c))[0].status,'Disponible');
 await listings.changeListing(a,{id:item.id,action:'status',status:'Cerrado'});assert.equal((await listings.getListings(b))[0].status,'Cerrado');
 const chat=await messages.startConversation(a,b.id);await messages.sendChatMessage(a,chat,'Uno');const received=(await messages.getConversations(b))[0];assert.equal(received.unread,1);
 await messages.sendChatMessage(a,chat,'Dos');await messages.markConversationRead(b,chat,received.messages[0].id);assert.equal((await messages.getConversations(b))[0].unread,1);
 await assert.rejects(messages.markConversationRead(c,chat,999),e=>e.status===403);
 await messages.markConversationRead(b,chat,(await messages.getConversations(b))[0].messages.at(-1).id);assert.equal((await messages.getConversations(b))[0].unread,0);
 await donations.publishDonation(a,{...draft,title:'Donación con imagen'});const offer=(await donations.getPublicDonations(b)).find(o=>o.title==='Donación con imagen');assert.equal(offer.image,image);
 await donations.actOnPublicDonation(b,{id:offer.id,action:'request'});assert.ok((await notifications.getNotifications(a)).find(n=>n.section==='donaciones').count>0);
 assert.equal(await reports.reportListing(b,item.id),true);assert.equal((await reports.getReports(c)).length,0);assert.equal((await reports.getReports(admin)).length,1);
 await reports.resolveReport(admin,(await reports.getReports(admin))[0].id,'hide');assert.equal((await listings.getListings(b)).some(i=>i.id===item.id),false);
 await assert.rejects(listings.deleteListing(b,item.id),e=>e.status===404);
 await listings.deleteListing(a,item.id);
 assert.equal(database.prepare('SELECT COUNT(*) AS n FROM listings WHERE id=?').get(item.id).n,0);
 assert.equal(database.prepare('SELECT COUNT(*) AS n FROM listing_reports WHERE listing_id=?').get(item.id).n,0);
 assert.ok((await loans.getLoans(b)).loans.some(l=>l.id===loan.id));
 await listings.createListing(a,{...draft,mode:'Venta',price:50});const sale=(await listings.getListings(a))[0];await listings.deleteListing(a,sale.id);assert.ok(!(await listings.getListings(b)).some(i=>i.id===sale.id));
 await listings.createListing(a,draft);const active=(await listings.getListings(a))[0];await listings.changeListing(b,{id:active.id,action:'request'});await listings.changeListing(a,{id:active.id,action:'lend',recipientId:b.id});const activeLoan=(await loans.getLoans(b)).loans.find(l=>l.listingId===active.id);await listings.deleteListing(a,active.id);await loans.confirmReturn(b,activeLoan.id);await loans.confirmReturn(a,activeLoan.id);
 await assert.rejects(donations.deletePublicDonation(b,offer.id),e=>e.status===404);
 await donations.deletePublicDonation(a,offer.id);
 assert.equal(database.prepare('SELECT COUNT(*) AS n FROM donation_images WHERE offer_id=?').get(offer.id).n,0);
 assert.equal(database.prepare('SELECT COUNT(*) AS n FROM donation_requests WHERE offer_id=?').get(offer.id).n,0);
 assert.ok(!(await donations.getPublicDonations(b)).some(o=>o.id===offer.id));
 const demo=(await donations.getPublicDonations(a)).find(o=>o.demo&&o.donorId===a.id);await donations.deletePublicDonation(a,demo.id);assert.ok(!(await donations.getPublicDonations(a)).some(o=>o.title===demo.title));
 const sessions=load('session'),token=await sessions.createSession(a.id);const req=()=>new Request('https://campus.test/api/session',{headers:{cookie:'campus_session='+token}});
 assert.equal((await sessions.requireSession(req())).id,a.id);assert.equal((await sessions.requireSession(req())).id,a.id);await sessions.deleteSession(req());await assert.rejects(sessions.requireSession(req()),e=>e.status===401);

 // History deletion is private and must not alter an article or another user's events.
 const activity=load('activity-db');const before=(await activity.getActivity(a.id));assert.ok(before.length);
 await assert.rejects(activity.deleteActivity(b.id,before[0].id),e=>e.status===404);
 await activity.deleteActivity(a.id,before[0].id);assert.ok(!(await activity.getActivity(a.id)).some(e=>e.id===before[0].id));
 await assert.rejects(activity.deleteActivity(a.id,'server-1 OR 1=1'),e=>e.status===400);
 // Hide, resolve without blocking, reopen and restore remain usable after resolution.
 for(const mode of ['Venta','Préstamo']){
   await listings.createListing(a,{...draft,mode,price:50,title:'Moderación '+mode});
   const target=(await listings.getListings(a)).find(l=>l.title==='Moderación '+mode);
   await reports.reportListing(b,target.id);const report=(await reports.getReports(admin)).find(r=>r.target===target.title);
   await assert.rejects(reports.resolveReport(b,report.id,'delete'),e=>e.status===403);
   await reports.resolveReport(admin,report.id,'hide');assert.ok(!(await listings.getListings(b)).some(l=>l.id===target.id));
   await reports.resolveReport(admin,report.id,'dismiss');assert.ok((await listings.getListings(b)).some(l=>l.id===target.id));
   await reports.resolveReport(admin,report.id,'reopen');assert.equal((await reports.getReports(admin)).find(r=>r.id===report.id).resolved,false);
   await reports.resolveReport(admin,report.id,'hide');await reports.resolveReport(admin,report.id,'restore');
   if(mode==='Préstamo'){await listings.changeListing(b,{id:target.id,action:'request'});await listings.changeListing(a,{id:target.id,action:'lend',recipientId:b.id});}
   await reports.resolveReport(admin,report.id,'delete');assert.ok(!(await listings.getListings(a)).some(l=>l.id===target.id));
   if(mode==='Préstamo'){const retained=(await loans.getLoans(b)).loans.find(l=>l.listingId===target.id);assert.ok(retained);await loans.confirmReturn(b,retained.id);await loans.confirmReturn(a,retained.id);}
 }
 await donations.publishDonation(a,{...draft,title:'Donación reportada'});
 const targetOffer=(await donations.getPublicDonations(b)).find(o=>o.title==='Donación reportada');
 assert.equal(await reports.reportListing(b,targetOffer.id,'donation'),true);assert.equal(await reports.reportListing(b,targetOffer.id,'donation'),false);
 const donationReport=(await reports.getReports(admin)).find(r=>r.target===targetOffer.title);assert.ok(donationReport.id<0);assert.equal(donationReport.mode,'Donación');
 await reports.resolveReport(admin,donationReport.id,'hide');assert.ok(!(await donations.getPublicDonations(b)).some(o=>o.id===targetOffer.id));
 await assert.rejects(donations.actOnPublicDonation(b,{id:targetOffer.id,action:'request'}),e=>e.status===409);
 await reports.resolveReport(admin,donationReport.id,'restore');await donations.actOnPublicDonation(b,{id:targetOffer.id,action:'request'});
 await reports.resolveReport(admin,donationReport.id,'hide');
 await assert.rejects(donations.actOnPublicDonation(a,{id:targetOffer.id,action:'select',recipientId:b.id}),e=>e.status===409);
 await reports.resolveReport(admin,donationReport.id,'dismiss');await donations.actOnPublicDonation(a,{id:targetOffer.id,action:'select',recipientId:b.id});
 const agreement=database.prepare('SELECT donation_id FROM public_donations WHERE id=?').get(targetOffer.id).donation_id;
 await reports.resolveReport(admin,donationReport.id,'delete');assert.ok(!(await donations.getPublicDonations(a)).some(o=>o.id===targetOffer.id));
 assert.ok(database.prepare('SELECT id FROM donations WHERE id=?').get(agreement));
 assert.equal(database.prepare('SELECT COUNT(*) AS n FROM donation_reports WHERE offer_id=?').get(targetOffer.id).n,0);
 const expiredToken=await sessions.createSession(c.id);const expiredReq=()=>new Request('https://campus.test/api/session',{headers:{cookie:'campus_session='+expiredToken}});
 await users.updateUser(admin.id,c.id,{status:'Suspendido'});await assert.rejects(sessions.requireSession(expiredReq()),e=>e.status===401);
 await users.updateUser(admin.id,c.id,{status:'Activo'});await users.deleteUser(admin.id,c.id);await assert.rejects(sessions.requireSession(expiredReq()),e=>e.status===401);
 console.log('PASS: private history deletion, moderation restore/reopen/delete across all modes, retained agreements, revoked suspended/deleted sessions.');
 console.log('PASS: deletion ownership, permanent removal, image/request/report cleanup, demo deletion persistence, retained loan tracking, session recovery and logout.');
 console.log('PASS: shared listings and images, invalid periods, ownership, requests, exclusive lending, two-party returns, persistent unread counts, privacy, public donation photos and shared moderation.');database.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
