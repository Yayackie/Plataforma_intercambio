"use client";

import { useRef, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Props = {
  title: string;
  itemName: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
};

export function DeleteConfirmation({ title, itemName, description, onCancel, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);

  async function confirm() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      onCancel();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar. Intenta de nuevo.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return <AlertDialog open onOpenChange={open => { if (!open && !locked.current) onCancel(); }}>
    <AlertDialogContent className="delete-confirmation" onEscapeKeyDown={event => { if (locked.current) event.preventDefault(); }} aria-busy={busy}>
      <div className="delete-confirmation-icon" aria-hidden="true"><Trash2 /></div>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <div className="delete-confirmation-item">{itemName}</div>
      <AlertDialogDescription>{description}</AlertDialogDescription>
      {error && <p className="delete-confirmation-error" role="alert">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
        <Button className="delete-confirmation-submit" disabled={busy} onClick={() => void confirm()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
          {busy ? "Eliminando…" : "Eliminar"}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
