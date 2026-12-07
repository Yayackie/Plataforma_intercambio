import "server-only";
import { db } from "./users-db";
import { prepareListings, deleteListing } from "./listings-db";
import { preparePublicDonations, deletePublicDonation } from "./public-donations-db";
import { AccessError } from "./session";
import type { Report,UserAccount } from "./marketplace-types";
async function prepare(){
  await prepareListings();await preparePublicDonations();
  await db().prepare(`CREATE TABLE IF NOT EXISTS listing_reports(id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id INTEGER NOT NULL, reporter_id INTEGER NOT NULL, resolved INTEGER NOT NULL DEFAULT 0, UNIQUE(listing_id,reporter_id))`).run();
}
export async function getReports(actor:UserAccount):Promise<Report[]>{
  await prepare();
  // Negative public-donation report IDs keep the existing listing report IDs stable.
  const rows=await db().prepare(`SELECT r.id,l.title,l.mode,l.hidden,r.resolved,u.name FROM listing_reports r JOIN listings l ON l.id=r.listing_id LEFT JOIN users u ON u.id=r.reporter_id WHERE ?='Administrador' OR r.reporter_id=?
    UNION ALL SELECT -r.id,p.title,'Donación',COALESCE(m.hidden,0),r.resolved,u.name FROM donation_reports r JOIN public_donations p ON p.id=r.offer_id LEFT JOIN donation_moderation m ON m.offer_id=p.id LEFT JOIN users u ON u.id=r.reporter_id WHERE ?='Administrador' OR r.reporter_id=?`).bind(actor.role,actor.id,actor.role,actor.id).all();
  return rows.results.map(r=>({id:Number(r.id),target:String(r.title),type:'Publicación',mode:String(r.mode),hidden:!!r.hidden,reason:'Contenido o condiciones potencialmente inapropiadas.',reporter:String(r.name??'Cuenta eliminada'),resolved:!!r.resolved}));
}
export async function reportListing(actor:UserAccount,id:unknown,kind:unknown='listing'){
  await prepare();if(!Number.isSafeInteger(id)||Number(id)<=0||!['listing','donation'].includes(String(kind)))throw new AccessError('Publicación inválida.',400);
  const result=kind==='donation'
    ? await db().prepare(`INSERT INTO donation_reports(offer_id,reporter_id) SELECT id,? FROM public_donations WHERE id=? AND donor_id!=? AND NOT EXISTS(SELECT 1 FROM donation_moderation WHERE offer_id=public_donations.id AND hidden=1) ON CONFLICT(offer_id,reporter_id) DO NOTHING`).bind(actor.id,id,actor.id).run()
    : await db().prepare(`INSERT INTO listing_reports(listing_id,reporter_id) SELECT id,? FROM listings WHERE id=? AND owner_id!=? AND hidden=0 ON CONFLICT(listing_id,reporter_id) DO NOTHING`).bind(actor.id,id,actor.id).run();
  return !!result.meta.changes;
}
export async function resolveReport(actor:UserAccount,id:unknown,action:unknown){
  if(actor.role!=='Administrador')throw new AccessError('Solo administración puede resolver reportes.',403);
  if(!Number.isSafeInteger(id)||id===0||!['hide','dismiss','restore','delete','reopen'].includes(String(action)))throw new AccessError('Acción inválida.',400);
  await prepare();const donation=Number(id)<0;
  const report=await db().prepare(donation?'SELECT offer_id AS target_id FROM donation_reports WHERE id=?':'SELECT listing_id AS target_id FROM listing_reports WHERE id=?').bind(Math.abs(Number(id))).first<{target_id:number}>();
  if(!report)throw new AccessError('Reporte no encontrado.',404);
  if(action==='delete'){
    if(donation)await deletePublicDonation(actor,report.target_id,true);else await deleteListing(actor,report.target_id,true);
    return;
  }
  const statements=[];
  // Resolving without a sanction also releases any previous moderation block.
  if(action!=='reopen'){
    const hidden=action==='hide'?1:0;
    statements.push(donation
      ?db().prepare('INSERT INTO donation_moderation(offer_id,hidden) VALUES(?,?) ON CONFLICT(offer_id) DO UPDATE SET hidden=excluded.hidden').bind(report.target_id,hidden)
      :db().prepare('UPDATE listings SET hidden=? WHERE id=?').bind(hidden,report.target_id));
  }
  statements.push(db().prepare(donation?'UPDATE donation_reports SET resolved=? WHERE id=?':'UPDATE listing_reports SET resolved=? WHERE id=?').bind(action==='reopen'?0:1,Math.abs(Number(id))));
  await db().batch(statements);
}
