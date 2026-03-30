import { useMemo } from 'react';
import { ConfigProvider, App as AntApp } from 'antd';
import antdEnUS from 'antd/locale/en_US';
import antdEsES from 'antd/locale/es_ES';
import antdPtBR from 'antd/locale/pt_BR';
import { useTranslation } from 'react-i18next';

import 'diplomat/presentation/i18n';
import { ThemeProvider, useTheme } from 'diplomat/presentation/context/ThemeContext';
import { buildTheme } from 'diplomat/presentation/theme/nuds';
import ErrorBoundary from 'diplomat/presentation/components/ErrorBoundary';
import AppLayout from 'diplomat/presentation/components/Layout';
import WelcomePage from 'diplomat/presentation/components/WelcomePage';

import SystemProvider from './system';
import { createServerClient } from 'infra/httpServerClient';

import 'diplomat/presentation/styles/Style.css';

const antdLocales: Record<string, typeof antdEnUS> = {
  en: antdEnUS,
  es: antdEsES,
  'pt-BR': antdPtBR,
};

function ThemedApp() {
  const { isDark } = useTheme();
  const { i18n } = useTranslation();
  const antdLocale = antdLocales[i18n.language] ?? antdEnUS;
  const serverClient = useMemo(() => createServerClient(), []);

  return (
    <SystemProvider serverClient={serverClient}>
      <ConfigProvider theme={buildTheme(isDark)} locale={antdLocale}>
        <AntApp style={{ height: '100%' }}>
          <ErrorBoundary>
            <AppLayout>
              <WelcomePage />
            </AppLayout>
          </ErrorBoundary>
        </AntApp>
      </ConfigProvider>
    </SystemProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}
