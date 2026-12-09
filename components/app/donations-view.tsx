"use client";
import { useEffect, useRef, useState } from "react";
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
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}
export function DonationsView({ userId, onSearch, onContact, onCreate }: { onCreate:(listing:PublicationInput)=>Promise<void>; userId: number; onSearch: (q: string) => Promise<Person[]>; onContact: (id: number) => Promise<void> }) {
  const [items, setItems] = useState<Donation[]>([]), [tab, setTab] = useState<"explore" | "sent" | "received">("explore");
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [revision,setRevision]=useState(0);
  const [confirmation, setConfirmation] = useState<{ item: Donation; action: DonationAction; label: string }>();

  const lock = useRef(false), generation = useRef(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (lock.current) return;
      const version = generation.current;
      try { const result = await api<{ donations: Donation[] }>(); if (active && version === generation.current) { setItems(result.donations); setError(""); } }
      catch (e) { if (active) setError(e instanceof Error ? e.message : "No se pudieron cargar las donaciones."); }
      finally { if (active) setLoading(false); }
    }
    void refresh(); const timer = setInterval(refresh, 2000);
    return () => { active = false; clearInterval(timer); };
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
    setRevision(v=>v+1);setTab('sent');
    if(listing.mode==='Donación')try{setItems((await api<{donations:Donation[]}>()).donations);}catch{setError('Publicación guardada. La lista se actualizará en unos segundos.');}
  }
  const visible = items.filter(d => tab === "sent" ? d.donorId === userId : d.recipientId === userId);
  return <section className="view-section"><div className="section-heading"><div><h1>Donaciones</h1><p>Dona a la comunidad o a una persona. Explora artículos gratuitos y confirma tus entregas.</p></div><PublishDialog defaultMode="Donación" onSearch={onSearch} onCreate={create}/></div>
    <div className="loan-navigation" aria-label="Secciones de donaciones"><Button variant={tab === "explore" ? "default" : "outline"} onClick={() => setTab("explore")}>Explorar</Button><Button variant={tab === "sent" ? "default" : "outline"} onClick={() => setTab("sent")}>Mis donaciones</Button><Button variant={tab === "received" ? "default" : "outline"} onClick={() => setTab("received")}>Solicitudes y recibidas</Button></div>
    <PublicDonations onContact={onContact} userId={userId} mode={tab === "explore" ? "explore" : tab === "sent" ? "mine" : "requests"} revision={revision} />
    {tab !== "explore" && <><h2>Acuerdos de entrega</h2><p className="section-help">Aquí aparecen las donaciones dirigidas a una persona, ya sea que la hayas elegido entre los solicitantes o le hayas enviado una propuesta directamente. Solo los dos participantes pueden ver y confirmar la entrega.</p>
    {error && <p role="alert">{error}</p>}{loading ? <p role="status">Cargando donaciones…</p> : !error && !visible.length ? <div className="empty-state"><p>No tienes acuerdos de donación {tab === "sent" ? "enviadas" : "recibidas"}.</p></div> : null}
    <div className="loan-grid">{visible.map(d => {
      const donor = d.donorId === userId;
      const actions: {action: DonationAction; label: string}[] = donor
        ? [...(d.status === "Aceptada" ? [{action: "deliver" as const, label: "Informar entrega"}] : []), ...(["Pendiente", "Aceptada"].includes(d.status) ? [{action: "cancel" as const, label: "Cancelar donación"}] : [])]
        : d.status === "Pendiente" ? [{action: "accept", label: "Aceptar"}, {action: "reject", label: "Rechazar"}] : d.status === "Entrega informada" ? [{action: "receive", label: "Confirmar recepción"}] : [];
      return <article className="loan-card donation-card" key={d.id}><div className="publication-labels"><PublicationBadge label="Donación"/><PublicationBadge label={d.status}/></div><PhotoGallery images={d.images??[]} title={d.title}/><h2>{d.title}</h2><p>{donor ? "Para" : "De"}: {donor ? d.recipientName : d.donorName}</p><p style={{whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{d.description}</p><p>Estado físico: {d.condition}</p><small>Actualizada: {new Date(d.updatedAt).toLocaleString("es-MX")}</small>
        {d.status === "Entrega informada" && <p>El donante informó la entrega. Falta confirmar la recepción.</p>}
        <div className="dialog-actions" style={{flexWrap: "wrap"}}>{actions.map(a => <Button key={a.action} disabled={busy} onClick={() => { setError(""); setConfirmation({item: d, ...a}); }}>{a.label}</Button>)}<Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await onContact(donor ? d.recipientId : d.donorId); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo abrir el chat."); } finally { setBusy(false); } }}>Enviar mensaje</Button></div></article>;
    })}</div>
    </>}
    <Dialog open={!!confirmation} onOpenChange={value => { if (!value && !busy) setConfirmation(undefined); }}><DialogContent className="donation-dialog"><DialogHeader><DialogTitle>{confirmation?.label}</DialogTitle><DialogDescription>{confirmation?.action === "receive" ? "Confirma únicamente si ya recibiste el artículo. La donación quedará completada." : confirmation?.action === "deliver" ? "Confirma únicamente si ya entregaste el artículo. El destinatario deberá confirmar que lo recibió." : `Se actualizará la propuesta de donación de «${confirmation?.item.title ?? ""}».`}</DialogDescription></DialogHeader>{error && <p role="alert">{error}</p>}<div className="dialog-actions"><Button variant="outline" disabled={busy} onClick={() => setConfirmation(undefined)}>Volver</Button><Button disabled={busy} onClick={() => { if (confirmation) void change({id: confirmation.item.id, action: confirmation.action}); }}>Confirmar</Button></div></DialogContent></Dialog>
  </section>;
}
