import Link from "next/link";

// Links viejos o mal escritos (p. ej. una chica que ya no está en la galería)
export default function NotFound() {
  return (
    <main className="nf">
      <div className="nf-heart">💔</div>
      <h1>Esta página ya no está</h1>
      <p>Puede que el link sea viejo o que esta chica ya no esté en la galería. Hay muchas más por conocer.</p>
      <div className="gate-actions">
        <Link href="/" className="btn-primary">Ver la galería</Link>
        <Link href="/descubre" className="btn-ghost">🎲 Sorpréndeme</Link>
      </div>
    </main>
  );
}
