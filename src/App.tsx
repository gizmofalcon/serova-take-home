import { useEffect, useState } from 'react';
import { ErrorBoundary, LoadFailed } from './components/ErrorBoundary';
import { Shell } from './components/Shell';
import { CaseProvider } from './data/CaseContext';
import { CASE, preloadProfile } from './data/load';
import { useRoute, type PageId, type Route } from './lib/route';
import { CareTeam } from './pages/CareTeam';
import { LEAVE_MS, Login } from './pages/Login';
import { Profile } from './pages/Profile';
import { RequestPage } from './pages/request/RequestPage';
import { Results } from './pages/Results';
import { Scans } from './pages/Scans';
import { Today } from './pages/Today';
import { restoreDraftFile, usePortal } from './state/portal';

/* Serova's patient portal. The case is part of the app, so the first frame is the real page; the profile's larger
   data loads in the background once that page has drawn. Signed out, it's the sign-in screen (Login.tsx); on signing
   in, the portal draws underneath and the sign-in screen fades out over it. A link into the portal survives signing
   in: the page asked for is the page that opens. */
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
  const signedIn = usePortal((s) => s.signedIn);
  // just signed in: the sign-in screen stays on top a moment longer, then fades out over the portal and goes when its
  // fade ends (or, should that never be heard, a little after it should have)
  const [leaving, setLeaving] = useState(false);
  const [was, setWas] = useState(signedIn);
  if (was !== signedIn) {
    setWas(signedIn);
    setLeaving(signedIn);
  }

  useEffect(() => {
    if (!leaving) return;
    const done = setTimeout(() => setLeaving(false), LEAVE_MS + 1500);
    return () => clearTimeout(done);
  }, [leaving]);

  useEffect(() => {
    void restoreDraftFile();
    preloadProfile();
  }, []);

  useEffect(() => {
    document.title = signedIn ? `${TITLES[route.page]} · Serova` : 'Sign in · Serova';
  }, [route.page, signedIn]);

  return (
    <ErrorBoundary fallback={(_, retry) => <LoadFailed what="this page" retry={retry} />}>
      <CaseProvider value={CASE}>
        {signedIn && (
          <Shell route={route}>
            <Page route={route} />
          </Shell>
        )}
        {(!signedIn || leaving) && <Login leaving={leaving} onLeft={() => setLeaving(false)} />}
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
