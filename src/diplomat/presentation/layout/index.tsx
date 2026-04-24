import { Layout as AntLayout, Typography, Switch, Flex, theme } from 'antd';
import { SunOutlined, MoonOutlined, ReadOutlined } from '@ant-design/icons';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/diplomat/presentation/context/ThemeContext';

const { Header, Content } = AntLayout;
const { Title } = Typography;

export default function AppLayout() {
  const { isDark, toggleTheme } = useTheme();
  const { token } = theme.useToken();
  const { t } = useTranslation();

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
          <Flex gap={8} align="center">
            <ReadOutlined style={{ fontSize: 20, color: '#fff' }} />
            <Title level={4} style={{ margin: 0, color: '#fff' }}>
              {t('layout.title')}
            </Title>
          </Flex>
          <Switch
            checked={isDark}
            onChange={toggleTheme}
            checkedChildren={<MoonOutlined />}
            unCheckedChildren={<SunOutlined />}
          />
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
        <Outlet />
      </Content>
    </AntLayout>
  );
}
