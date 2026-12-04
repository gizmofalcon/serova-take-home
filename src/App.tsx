import { useEffect } from 'react';
import { ErrorBoundary, LoadFailed } from './components/ErrorBoundary';
import { Shell } from './components/Shell';
import { CaseProvider } from './data/CaseContext';
import { CASE, preloadProfile } from './data/load';
import { useRoute, type PageId, type Route } from './lib/route';
import { CareTeam } from './pages/CareTeam';
import { Profile } from './pages/Profile';
import { RequestPage } from './pages/request/RequestPage';
import { Results } from './pages/Results';
import { Scans } from './pages/Scans';
import { Today } from './pages/Today';
import { restoreDraftFile } from './state/portal';

/* Serova's patient portal. The case is part of the app, so the first frame is the real page; the profile's larger
   data loads in the background once that page has drawn. */
const TITLES: Record<PageId, string> = {
  today: 'Today',
  results: 'Your results',
  profile: 'Your profile',
  request: 'Your scan report',
  scans: 'Scans',
  'care-team': 'Care team',
};

export function App() {
  const route = useRoute();

  useEffect(() => {
    void restoreDraftFile();
    preloadProfile();
  }, []);

  useEffect(() => {
    document.title = `${TITLES[route.page]} · Serova`;
  }, [route.page]);

  return (
    <ErrorBoundary fallback={(_, retry) => <LoadFailed what="this page" retry={retry} />}>
      <CaseProvider value={CASE}>
        <Shell route={route}>
          <Page route={route} />
        </Shell>
      </CaseProvider>
    </ErrorBoundary>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'results':
      return <Results />;
    case 'profile':
      return <Profile />;
    case 'request':
      return <RequestPage step={route.step} />;
    case 'scans':
      return <Scans />;
    case 'care-team':
      return <CareTeam />;
    default:
      return <Today />;
  }
}
