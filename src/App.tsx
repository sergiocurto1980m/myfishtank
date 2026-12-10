import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppStoreProvider } from './store/AppStore';
import { DriveSyncProvider } from './store/DriveSync';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { AquariumsPage } from './pages/AquariumsPage';
import { AquariumDetailPage } from './pages/AquariumDetailPage';
import { ReadingFormPage } from './pages/ReadingFormPage';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <AppStoreProvider>
      <DriveSyncProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="/acuarios" element={<AquariumsPage />} />
              <Route path="/acuarios/:id" element={<AquariumDetailPage />} />
              <Route
                path="/acuarios/:id/lecturas/nueva"
                element={<ReadingFormPage />}
              />
              <Route
                path="/acuarios/:id/lecturas/:readingId/editar"
                element={<ReadingFormPage />}
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </DriveSyncProvider>
    </AppStoreProvider>
  );
}
