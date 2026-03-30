import type { ReactNode } from 'react';
import { Layout as AntLayout, Typography, Switch, Flex, Select, theme } from 'antd';
import { SunOutlined, MoonOutlined, GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from 'diplomat/presentation/context/ThemeContext';
import { SUPPORTED_LANGUAGES } from 'diplomat/presentation/i18n';
import { NuLogo } from 'diplomat/presentation/components/Common';

const { Header, Content } = AntLayout;
const { Title } = Typography;

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
}

export default function AppLayout({ children, title }: AppLayoutProps) {
  const { isDark, toggleTheme } = useTheme();
  const { token } = theme.useToken();
  const { t, i18n } = useTranslation();

  return (
    <AntLayout style={{ height: '100%', overflow: 'hidden' }}>
      <Header
        style={{
          padding: '0 24px',
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <Flex justify="space-between" align="center" style={{ height: '100%' }}>
          <Flex gap={12} align="center">
            <NuLogo size={28} color="#fff" />
            <Title level={4} style={{ margin: 0, color: '#fff' }}>
              {title ?? t('layout.title')}
            </Title>
          </Flex>
          <Flex gap={12} align="center">
            <Select
              value={i18n.language}
              onChange={(lng) => i18n.changeLanguage(lng)}
              variant="borderless"
              suffixIcon={<GlobalOutlined style={{ color: '#fff' }} />}
              popupMatchSelectWidth={false}
              style={{ color: '#fff' }}
              options={SUPPORTED_LANGUAGES.map((l) => ({
                value: l.code,
                label: l.label,
              }))}
            />
            <Switch
              checked={isDark}
              onChange={toggleTheme}
              checkedChildren={<MoonOutlined />}
              unCheckedChildren={<SunOutlined />}
            />
          </Flex>
        </Flex>
      </Header>
      <Content
        style={{
          padding: 24,
          background: token.colorBgLayout,
          flex: 1,
          overflow: 'auto',
          overscrollBehavior: 'none',
        }}
      >
        {children}
      </Content>
    </AntLayout>
  );
}
