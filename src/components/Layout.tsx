import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppData } from '../store/AppStore';
import { useDriveSync } from '../store/DriveSync';
import { DriveIndicator } from './DriveIndicator';

function FishLogo() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 64 64"
      role="img"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38e0c8" />
          <stop offset="1" stopColor="#22a8d6" />
        </linearGradient>
      </defs>
      <path
        d="M11 32c8-10 21-13 30-7l7-6v26l-7-6c-9 6-22 3-30-7Z"
        fill="url(#brand-gradient)"
      />
      <circle cx="20" cy="29" r="2.4" fill="#07131d" />
      <path d="M41 22v20" stroke="#07131d" strokeWidth="2" opacity=".35" />
    </svg>
  );
}

export function Layout() {
  const { storageWarning, saveError } = useAppData();
  const { isConnected, configured, error: driveError } = useDriveSync();
  const location = useLocation();
  const showDriveBanner =
    Boolean(driveError) && location.pathname !== '/acuarios';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="MyFishTank, ir al inicio">
            <FishLogo />
            <span className="brand-name">
              My<span>Fish</span>Tank
            </span>
          </Link>

          <div className="header-nav-group">
            <nav className="site-nav" aria-label="Navegación principal">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `nav-link${isActive ? ' active' : ''}`
                }
              >
                Inicio
              </NavLink>
              <NavLink
                to="/acuarios"
                className={({ isActive }) =>
                  `nav-link${isActive ? ' active' : ''}`
                }
              >
                Acuarios
              </NavLink>
            </nav>
            <DriveIndicator />
          </div>
        </div>
      </header>

      <main className="page">
        <div className="container">
          {storageWarning && (
            <div className="banner banner-warning" role="alert">
              {storageWarning}
            </div>
          )}
          {saveError && (
            <div className="banner banner-error" role="alert">
              {saveError}
            </div>
          )}
          {showDriveBanner && (
            <div className="banner banner-error" role="alert">
              {driveError}
            </div>
          )}
          <Outlet />
        </div>
      </main>

      <footer className="site-footer">
        <div className="container">
          <p>
            Tus datos se guardan en este navegador
            {isConnected
              ? ' y se sincronizan con tu Google Drive.'
              : configured
                ? '. Conecta Google Drive desde Acuarios para tener una copia en la nube.'
                : '. Exporta una copia de vez en cuando.'}
          </p>
        </div>
      </footer>
    </div>
  );
}
