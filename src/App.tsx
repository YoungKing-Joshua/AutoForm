import { useEffect, useState } from 'react';
import { CalibratePage } from './features/calibrate/CalibratePage';
import { ClientPage } from './features/client/ClientPage';
import { ClientsPage } from './features/clients/ClientsPage';
import { GuidePage } from './features/guide/GuidePage';
import { HomePage } from './features/home/HomePage';
import { ImportPage } from './features/import/ImportPage';
import { PastePage } from './features/paste/PastePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { Layout } from './features/site/Layout';
import { TemplatesPage } from './features/templates/TemplatesPage';
import { BackLink } from './features/ui';
import { go, parseRoute, type Route } from './lib/route';

const TITLES: Partial<Record<Route['page'], string>> = {
  home: 'BizReg Filler: Ghana registration forms in minutes',
  paste: 'Paste details · BizReg Filler',
  templates: 'Details templates · BizReg Filler',
  clients: 'Your work · BizReg Filler',
  guide: 'Guides · BizReg Filler',
  client: 'Client · BizReg Filler',
  settings: 'Settings · BizReg Filler',
};

function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseRoute(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { document.title = TITLES[route.page] ?? 'BizReg Filler'; }, [route.page]);
  return route;
}

/** A small site: home hub, fill forms, templates, your work, guides; settings one tap away. */
export function App() {
  const route = useRoute();
  return (
    <Layout route={route} wide={route.page === 'calibrate'}>
      {route.page === 'paste' ? (
        <PastePage />
      ) : route.page === 'templates' ? (
        <TemplatesPage />
      ) : route.page === 'clients' ? (
        <ClientsPage />
      ) : route.page === 'guide' ? (
        <GuidePage topic={route.topic} />
      ) : route.page === 'client' ? (
        <ClientPage id={route.id} openPrint={!!route.print} onBack={() => go({ page: 'clients' })} />
      ) : route.page === 'settings' ? (
        <SettingsPage />
      ) : route.page === 'import' ? (
        <>
          <BackLink to={{ page: 'settings' }} label="Settings" />
          <ImportPage onDone={() => go({ page: 'clients' })} />
        </>
      ) : route.page === 'calibrate' ? (
        <>
          <BackLink to={{ page: 'settings' }} label="Settings" />
          <CalibratePage />
        </>
      ) : (
        <HomePage />
      )}
    </Layout>
  );
}
