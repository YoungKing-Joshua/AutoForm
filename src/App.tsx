import { useEffect, useState } from 'react';
import { CalibratePage } from './features/calibrate/CalibratePage';
import { ClientPage } from './features/client/ClientPage';
import { HomePage } from './features/home/HomePage';
import { ImportPage } from './features/import/ImportPage';
import { PastePage } from './features/paste/PastePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { BackLink } from './features/ui';
import { go, parseRoute } from './lib/route';

function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseRoute(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Home → client → print, with Settings (backup, spreadsheet import, calibration) one tap away. */
export function App() {
  const route = useRoute();
  return (
    <div className={`wrap ${route.page === 'calibrate' ? 'wide' : ''}`}>
      {route.page === 'paste' ? (
        <PastePage />
      ) : route.page === 'client' ? (
        <ClientPage id={route.id} onBack={() => go({ page: 'home' })} />
      ) : route.page === 'settings' ? (
        <SettingsPage />
      ) : route.page === 'import' ? (
        <>
          <BackLink to={{ page: 'settings' }} label="Settings" />
          <ImportPage onDone={() => go({ page: 'home' })} />
        </>
      ) : route.page === 'calibrate' ? (
        <>
          <BackLink to={{ page: 'settings' }} label="Settings" />
          <CalibratePage />
        </>
      ) : (
        <HomePage />
      )}
    </div>
  );
}
