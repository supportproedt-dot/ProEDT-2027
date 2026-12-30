import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './contexts/AppContext';
import { AuthModal } from './components/AuthModal';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { FeaturesPage } from './pages/FeaturesPage';
import { OrganisationPage } from './pages/OrganisationPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { DownloadPage } from './pages/DownloadPage';
import { SupportPage } from './pages/SupportPage';
import { ConsolePage } from './pages/ConsolePage';
import { EstablishmentPortalPage } from './pages/EstablishmentPortalPage';

function AppRouter() {
  const { route } = useApp();

  if (route === '/' || route === '') return <HomePage />;
  if (route === '/fonctionnalites') return <FeaturesPage />;
  if (route === '/organisation') return <OrganisationPage />;
  if (route === '/annuaire') return <DirectoryPage />;
  if (route === '/documentation') return <DocumentationPage />;
  if (route === '/telechargement') return <DownloadPage />;
  if (route === '/support') return <SupportPage />;
  if (route === '/console') return <ConsolePage />;

  // Single-segment slug -> Establishment portal (e.g. /college-jean-moulin)
  const slug = route.replace(/^\/+/, '').split('/')[0];
  if (slug && /^[a-z0-9_-]+$/i.test(slug)) {
    return <EstablishmentPortalPage slug={slug.toLowerCase()} />;
  }

  return <HomePage />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
        <AuthModal />
        <ToastContainer />
      </AppProvider>
    </ErrorBoundary>
  );
}
