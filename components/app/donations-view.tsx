"use client";
import { useEffect, useRef, useState } from "react";
import { readApiResponse } from "@/lib/api-response";
import { DeleteConfirmation } from "./delete-confirmation";
import { PublicDonations } from "./public-donations";
import { Button } from "@/components/ui/button";
import { PublishDialog, type PublicationInput } from "./publish-dialog";
import { PhotoGallery } from "./photo-gallery";
import { PublicationBadge } from "./publication-badge";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Donation, DonationAction } from "@/lib/donation-types";
type Person = { id: number; name: string; email: string };
async function api<T>(body?: object, publicOffer = false): Promise<T> {
  const response = await fetch(publicOffer ? "/api/donations/public" : "/api/donations", body ? { method: "action" in body ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const data = await readApiResponse<T & { error?: string }>(response);
  if (!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}
export function DonationsView({ userId, onSearch, onContact, onCreate }: { onCreate:(listing:PublicationInput)=>Promise<void>; userId: number; onSearch: (q: string) => Promise<Person[]>; onContact: (id: number) => Promise<void> }) {
  const [items, setItems] = useState<Donation[]>([]), [tab, setTab] = useState<"explore" | "sent" | "received">("explore");
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [revision,setRevision]=useState(0);
  const [finished,setFinished]=useState(false);
  const [deleteTarget,setDeleteTarget]=useState<Donation>();
  const [confirmation, setConfirmation] = useState<{ item: Donation; action: DonationAction; label: string }>();

  const lock = useRef(false), generation = useRef(0), loaded = useRef(false);
  const [syncError,setSyncError]=useState("");
  useEffect(() => {
    let active=true,failures=0;
    let timer:ReturnType<typeof setTimeout>;
    async function refresh(){
      if(!active)return;
      if(!lock.current){
        const version=generation.current;
        try{
          const result=await api<{donations:Donation[]}>();
          if(!Array.isArray(result.donations))throw Error('Respuesta inválida');
          if(active&&version===generation.current){setItems(result.donations);loaded.current=true;failures=0;setSyncError('');}
        }catch{if(active&&version===generation.current){failures++;if(!loaded.current||failures>=3)setSyncError('No se pudo actualizar. Volveremos a intentarlo automáticamente.');}}
        finally{if(active)setLoading(false);}
      }
      if(active)timer=setTimeout(refresh,8000);
    }
    void refresh();return()=>{active=false;clearTimeout(timer);};
  }, []);
  async function change(body: object) {
    if (lock.current) return;
    lock.current = true; generation.current++; setBusy(true); setError("");
    try {
      await api(body); setRevision(v=>v+1);
      setConfirmation(undefined);
      try { setItems((await api<{ donations: Donation[] }>()).donations); }
      catch { setError("Se guardó el cambio, pero no se pudo actualizar la lista. Se volverá a intentar."); }
    } catch (e) { const message = e instanceof Error ? e.message : "No se pudo guardar."; setError(message); }
    finally { lock.current = false; setBusy(false); }
  }
  async function create(listing:PublicationInput) {
    await onCreate(listing);
    setRevision(v=>v+1);setTab('sent');setFinished(false);
    if(listing.mode==='Donación')try{setItems((await api<{donations:Donation[]}>()).donations);}catch{setError('Publicación guardada. La lista se actualizará en unos segundos.');}
  }
  const related = items.filter(d => tab === "sent" ? d.donorId === userId : d.recipientId === userId);
  const completed = (d:Donation) => ["Entregada","Rechazada","Cancelada"].includes(d.status);
  const visible = related.filter(d=>completed(d)===finished);
  async function dismiss(item:Donation) {
    lock.current=true; generation.current++;
    try { await api({id:item.id,action:"dismiss"}); setItems(previous=>previous.filter(d=>d.id!==item.id)); }
    finally { lock.current=false; }
  }
  return <section className="view-section"><div className="section-heading"><div><h1>Donaciones</h1><p>Comparte lo que ya no necesitas o encuentra algo que te sirva.</p></div><PublishDialog defaultMode="Donación" onSearch={onSearch} onCreate={create}/></div>
    <div className="loan-navigation" aria-label="Secciones de donaciones"><Button variant={tab === "explore" ? "default" : "outline"} onClick={() => setTab("explore")}>Explorar</Button><Button variant={tab === "sent" ? "default" : "outline"} onClick={() => {setTab("sent");setFinished(false);}}>Quiero donar</Button><Button variant={tab === "received" ? "default" : "outline"} onClick={() => {setTab("received");setFinished(false);}}>Quiero recibir</Button></div>
    {tab!=="explore"&&<div className="donation-purpose"><strong>{tab==="sent"?"Lo que tú ofreces":"Lo que quieres recibir"}</strong><p>{tab==="sent"?"Administra tus artículos, elige a quién donar y confirma tus entregas.":"Revisa lo que solicitaste, acepta propuestas y confirma cuando recibas un artículo."}</p></div>}
    <PublicDonations onContact={onContact} userId={userId} mode={tab === "explore" ? "explore" : tab === "sent" ? "mine" : "requests"} revision={revision} />
    {tab !== "explore" && <><div className="donation-deliveries-heading"><div><h2>{tab==="sent"?"Entregas que hago":"Donaciones para mí"}</h2><p>{tab==="sent"?"Confirma cuando hayas entregado el artículo.":"Acepta o rechaza la propuesta. Confirma la recepción después de recibir el artículo."}</p></div><div className="donation-status-tabs" aria-label="Filtrar entregas"><Button variant={!finished?"default":"outline"} aria-pressed={!finished} onClick={()=>setFinished(false)}>En curso ({related.filter(d=>!completed(d)).length})</Button><Button variant={finished?"default":"outline"} aria-pressed={finished} onClick={()=>setFinished(true)}>Finalizadas ({related.filter(completed).length})</Button></div></div>
    {error && <p role="alert">{error}</p>}{syncError&&<p role="status">{syncError}</p>}{loading ? <p role="status">Cargando donaciones…</p> : loaded.current && !visible.length ? <div className="empty-state"><p>{finished?"No tienes donaciones finalizadas.":tab==="sent"?"Cuando envíes una propuesta o elijas a alguien, la entrega aparecerá aquí.":"Cuando alguien te elija o te ofrezca un artículo, lo verás aquí."}</p></div> : null}
    <div className="loan-grid">{visible.map(d => {
      const donor = d.donorId === userId;
      const actions: {action: DonationAction; label: string}[] = donor
        ? [...(d.status === "Aceptada" ? [{action: "deliver" as const, label: "Informar entrega"}] : []), ...(["Pendiente", "Aceptada"].includes(d.status) ? [{action: "cancel" as const, label: "Cancelar donación"}] : [])]
        : d.status === "Pendiente" ? [{action: "accept", label: "Aceptar"}, {action: "reject", label: "Rechazar"}] : d.status === "Entrega informada" ? [{action: "receive", label: "Confirmar recepción"}] : [];
      return <article className="loan-card donation-card" key={d.id}><div className="publication-labels"><PublicationBadge label="Donación"/><PublicationBadge label={d.status}/></div><PhotoGallery images={d.images??[]} title={d.title}/><h2>{d.title}</h2><p>{donor ? "Para" : "De"}: {donor ? d.recipientName : d.donorName}</p><p style={{whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{d.description}</p><p>Estado físico: {d.condition}</p><small>Actualizada: {new Date(d.updatedAt).toLocaleString("es-MX")}</small>
        {d.status === "Entrega informada" && <p>El donante informó la entrega. Falta confirmar la recepción.</p>}
        <div className="dialog-actions" style={{flexWrap: "wrap"}}>{completed(d)&&<Button variant="outline" onClick={()=>setDeleteTarget(d)}>Quitar de mi lista</Button>}{actions.map(a => <Button key={a.action} disabled={busy} onClick={() => { setError(""); setConfirmation({item: d, ...a}); }}>{a.label}</Button>)}<Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await onContact(donor ? d.recipientId : d.donorId); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo abrir el chat."); } finally { setBusy(false); } }}>Enviar mensaje</Button></div></article>;
    })}</div>
    </>}
    {deleteTarget&&<DeleteConfirmation title="¿Quitar esta donación de tu lista?" itemName={deleteTarget.title} description="Se quitará solo de tu vista. El historial y el registro de la otra persona se conservarán." onCancel={()=>setDeleteTarget(undefined)} onConfirm={()=>dismiss(deleteTarget)}/>}
    <Dialog open={!!confirmation} onOpenChange={value => { if (!value && !busy) setConfirmation(undefined); }}><DialogContent className="donation-dialog"><DialogHeader><DialogTitle>{confirmation?.label}</DialogTitle><DialogDescription>{confirmation?.action === "receive" ? "Confirma únicamente si ya recibiste el artículo. La donación quedará completada." : confirmation?.action === "deliver" ? "Confirma únicamente si ya entregaste el artículo. El destinatario deberá confirmar que lo recibió." : `Se actualizará la propuesta de donación de «${confirmation?.item.title ?? ""}».`}</DialogDescription></DialogHeader>{error && <p role="alert">{error}</p>}<div className="dialog-actions"><Button variant="outline" disabled={busy} onClick={() => setConfirmation(undefined)}>Volver</Button><Button disabled={busy} onClick={() => { if (confirmation) void change({id: confirmation.item.id, action: confirmation.action}); }}>Confirmar</Button></div></DialogContent></Dialog>
  </section>;
}
