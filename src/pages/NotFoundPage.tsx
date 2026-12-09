import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="card empty-state">
      <span className="empty-icon" aria-hidden="true">
        🧭
      </span>
      <h1>Página no encontrada</h1>
      <p>El enlace que has abierto no existe dentro de la aplicación.</p>
      <Link to="/" className="btn btn-primary">
        Volver al inicio
      </Link>
    </section>
  );
}
