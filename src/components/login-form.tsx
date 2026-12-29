'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoIcon } from './icons';
import { Landscape } from './landscape';

export function LoginForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
        }),
      });
      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null);
        setError(
          result &&
            typeof result === 'object' &&
            'message' in result &&
            typeof result.message === 'string'
            ? result.message
            : 'No se pudo iniciar sesión.',
        );
        return;
      }
      router.refresh();
    } catch {
      setError('No se pudo conectar con la web local.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="entrada">
      <Landscape panel="resumen" />
      <div className="lema">
        <LogoIcon />
        <h1>
          Starboard
          <wbr />
          Silver
        </h1>
        <p>Ventas, compras y salón de tus locales, día por día.</p>
      </div>
      <section>
        <h2>Entra a tus paneles</h2>
        {notice && (
          <p role="status" className="aviso">
            {notice}
          </p>
        )}
        {/* method="post": si se envía antes de cargar el JavaScript, la contraseña no acaba en la dirección. */}
        <form method="post" onSubmit={handleSubmit}>
          <label>
            Correo
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p role="alert" className="aviso fallo">
              {error}
            </p>
          )}
          <button disabled={pending}>
            {pending ? 'Validando…' : 'Entrar'}
          </button>
        </form>
        <p className="nota">
          Entorno local de demostración. Usa un usuario de prueba: las métricas
          no representan ventas reales.
        </p>
      </section>
    </main>
  );
}
