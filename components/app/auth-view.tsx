"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Gift, Loader2, Repeat2, X } from "lucide-react";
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
    <header className="loop-welcome-header"><a href="/" aria-label="Campus Loop, inicio"><img src="/itesa-logo.png" alt="ITESA" /><span>Campus Loop<small>COMUNIDAD ITESA</small></span></a></header>
    <div className={`loop-welcome-layout ${screen !== 'welcome' ? 'loop-with-form' : ''}`}>
      <section className="loop-intro" aria-label="Bienvenida">
        <h1>Comparte.<br /><em>Conecta.</em></h1>
        <p>Compra, presta y dona materiales en ITESA.</p>
        {screen === 'welcome' && <div className="loop-hero-actions"><Button onClick={() => navigate('register')}>Crear cuenta</Button><Button variant="outline" onClick={() => navigate('login')}>Iniciar sesión</Button></div>}
      </section>
      {screen === 'welcome' ? <section className="loop-materials" aria-hidden="true">
        <div className="loop-materials-heading"><span>DE MANO EN MANO</span><ArrowUpRight /></div>
        <div className="loop-study-scene">
          <div className="loop-scene-shadow" />
          <div className="loop-study-book loop-study-book-bottom"><span>Ideas que se comparten.</span><i /></div>
          <div className="loop-study-book loop-study-book-top"><span>Un nuevo capítulo.</span><i /></div>
          <div className="loop-notebook"><div className="loop-notebook-binding" /><span className="loop-notebook-label">CAMPUS<br /><strong>Ideas en<br />movimiento.</strong><span className="loop-notebook-rule" /><small>APRENDE · COMPARTE · CONECTA</small></span><Repeat2 className="loop-notebook-mark" /></div>
          <div className="loop-pencil" />
          <div className="loop-material-tag"><Gift /><span>Otra vida.<br /><strong>Más posibilidades.</strong></span></div>
          <span className="loop-scene-spark loop-scene-spark-one">✳</span><span className="loop-scene-spark loop-scene-spark-two">+</span>
        </div>
        <div className="loop-materials-caption"><span>Lo que compartes<br /><strong>puede ser el siguiente comienzo.</strong></span><span className="loop-caption-arrow"><ArrowUpRight /></span></div>
      </section>
      : <section className="loop-auth-card" aria-labelledby="loop-auth-title"><button className="loop-close" type="button" aria-label="Volver a bienvenida" disabled={busy} onClick={() => navigate('welcome')}><X /></button>
        <h2 id="loop-auth-title" ref={title} tabIndex={-1}>{screen === 'register' ? 'Crea tu cuenta.' : 'Entra a Campus Loop.'}</h2>
        <p>Usa tu correo institucional @itesa.edu.mx.</p>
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
  </main>;
}
