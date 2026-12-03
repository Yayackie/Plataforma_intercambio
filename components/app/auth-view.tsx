"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { BookOpen, Gift, Loader2, Repeat2, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./welcome.css";

export function AuthView({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [screen, setScreen] = useState<"welcome" | "login" | "register">("welcome");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState("");
  const [career, setCareer] = useState("");
  const [semester, setSemester] = useState("");
  const [careers, setCareers] = useState<string[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (screen !== "welcome") title.current?.focus(); }, [screen]);
  useEffect(() => {
    if (screen !== "register") return;
    const controller = new AbortController();
    setCatalogError(false);
    fetch('/api/register', { signal: controller.signal, cache: 'no-store' })
      .then(async response => { if (!response.ok) throw Error(); const data = await response.json() as { careers: string[] }; setCareers(data.careers); })
      .catch(() => { if (!controller.signal.aborted) setCatalogError(true); });
    return () => controller.abort();
  }, [screen, reload]);
  function navigate(next: typeof screen) { setScreen(next); setError(""); setSuccess(""); setPassword(""); setConfirm(""); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!/^[^\s@]+@itesa\.edu\.mx$/i.test(email.trim())) return setError("Usa tu correo institucional @itesa.edu.mx.");
    if (screen === "register" && password !== confirm) return setError("Las contraseñas no coinciden.");
    setBusy(true); setError(""); setSuccess("");
    try {
      if (screen === "register") {
        const response = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, career, semester: Number(semester) }) });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "No se pudo crear la cuenta.");
        setScreen("login"); setPassword(""); setConfirm(""); setSuccess("Tu cuenta está lista. Inicia sesión para entrar a Campus Loop.");
      } else await onLogin(email.trim().toLowerCase(), password);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No fue posible conectar. Intenta de nuevo."); }
    finally { setBusy(false); }
  }
  return <main className="loop-welcome">
    <header className="loop-welcome-header"><a href="/" aria-label="Campus Loop, inicio"><img src="/itesa-logo.png" alt="ITESA" /><span>Campus Loop<small>COMUNIDAD ITESA</small></span></a><span className="loop-header-note">Lo que compartes, conecta.</span></header>
    <div className={`loop-welcome-layout ${screen !== 'welcome' ? 'loop-with-form' : ''}`}>
      <section className="loop-intro" aria-label="Bienvenida">
        <span className="loop-kicker">UN NUEVO CICLO PARA TUS RECURSOS</span>
        <h1>Lo que ya tienes.<br /><em>Lo que alguien<br />necesita.</em></h1>
        <p>Compra, presta y dona materiales con tu comunidad. Tu próximo proyecto puede empezar con algo que alguien más comparte.</p>
        {screen === 'welcome' && <div className="loop-hero-actions"><Button onClick={() => navigate('register')}>Crear cuenta</Button><Button variant="outline" onClick={() => navigate('login')}>Iniciar sesión</Button></div>}
        <span className="loop-institution">Un espacio para correos @itesa.edu.mx</span>
        {screen === 'welcome' && <div className="loop-features"><span><ShoppingBag /> Compra y vende</span><span><Repeat2 /> Pide prestado</span><span><Gift /> Dale otra vida</span></div>}
      </section>
      {screen === 'welcome' ? <section className="loop-art" aria-label="Compartir da otra vida a tus materiales"><div className="loop-orbit loop-orbit-one" /><div className="loop-orbit loop-orbit-two" /><div className="loop-center"><Repeat2 /><span>Todo vuelve<br />a conectar.</span></div><div className="loop-float loop-float-book"><BookOpen /><span>Un libro.<small>Muchas ideas.</small></span></div><div className="loop-float loop-float-gift"><Gift /><span>Una nueva historia.<small>En otras manos.</small></span></div><span className="loop-art-caption">MENOS GUARDADO. MÁS COMPARTIDO.</span></section>
      : <section className="loop-auth-card" aria-labelledby="loop-auth-title"><button className="loop-close" type="button" aria-label="Volver a bienvenida" disabled={busy} onClick={() => navigate('welcome')}><X /></button>
        <span className="loop-kicker">{screen === 'register' ? 'TU COMUNIDAD TE ESPERA' : 'QUÉ BUENO VERTE DE NUEVO'}</span>
        <h2 id="loop-auth-title" ref={title} tabIndex={-1}>{screen === 'register' ? 'Crea tu cuenta.' : 'Entra a Campus Loop.'}</h2>
        <p>{screen === 'register' ? 'Regístrate con tu correo institucional.' : 'Encuentra lo que necesitas. Comparte lo que tienes.'}</p>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {screen === 'register' && <label>Nombre completo<Input autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>}
            <label>Correo institucional<Input type="email" autoComplete="username" placeholder="usuario@itesa.edu.mx" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
            {screen === 'register' && <><div className="loop-form-row"><label>Carrera<select required value={career} onChange={e => setCareer(e.target.value)}><option value="">{careers.length ? 'Selecciona tu carrera' : 'Cargando carreras…'}</option>{careers.map(value => <option key={value}>{value}</option>)}</select></label><label>Semestre<select required value={semester} onChange={e => setSemester(e.target.value)}><option value="">Elige</option>{Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>{i + 1}°</option>)}</select></label></div>{catalogError && <p role="alert" className="loop-error">No se pudieron cargar las carreras. <button type="button" onClick={() => setReload(value => value + 1)}>Reintentar</button></p>}</>}
            <label>Contraseña<Input type="password" autoComplete={screen === 'register' ? 'new-password' : 'current-password'} required minLength={screen === 'register' ? 8 : undefined} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} />{screen === 'register' && <small>Al menos 8 caracteres.</small>}</label>
            {screen === 'register' && <label>Confirmar contraseña<Input type="password" autoComplete="new-password" required maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
          </fieldset>
          {error && <p className="loop-error" role="alert">{error}</p>}{success && <p className="loop-success" role="status">{success}</p>}
          <Button className="loop-submit" type="submit" disabled={busy || (screen === 'register' && (!careers.length || catalogError))}>{busy ? <><Loader2 className="animate-spin" /> {screen === 'register' ? 'Creando cuenta…' : 'Entrando…'}</> : screen === 'register' ? 'Crear mi cuenta' : 'Iniciar sesión'}</Button>
        </form>
        <p className="loop-switch">{screen === 'register' ? '¿Ya tienes cuenta?' : '¿Es tu primera vez?'} <button type="button" disabled={busy} onClick={() => navigate(screen === 'register' ? 'login' : 'register')}>{screen === 'register' ? 'Inicia sesión' : 'Crea tu cuenta'}</button></p>
      </section>}
    </div>
    <footer className="loop-welcome-footer">Campus Loop <span>Hecho para compartir entre estudiantes.</span></footer>
  </main>;
}
