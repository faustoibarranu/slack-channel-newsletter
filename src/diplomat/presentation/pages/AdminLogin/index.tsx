import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Card, Input, Button, Typography, Flex, Alert, theme } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { useSystem } from '@/system';
import { useAdminAuth } from '@/diplomat/presentation/context/AdminAuthContext';
import { adminLogin } from '@/diplomat/serverClient';

const { Title, Text } = Typography;

export default function AdminLoginPage() {
  const { serverClient } = useSystem();
  const { login, isAuthenticated } = useAdminAuth();
  const { t } = useTranslation();
  const { token: themeToken } = theme.useToken();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // If already authenticated, redirect via JSX (not during render)
  if (isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async () => {
    if (!password.trim()) return;
    setError('');
    setLoading(true);
    try {
      const token = await adminLogin(password, serverClient);
      login(token);
      navigate('/admin', { replace: true });
    } catch (_err) {
      setError(t('adminLogin.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex
      justify="center"
      align="center"
      style={{ minHeight: '60vh' }}
    >
      <Card style={{ width: 380, textAlign: 'center' }}>
        <Flex vertical gap={20} align="center">
          <LockOutlined
            style={{
              fontSize: 36,
              color: themeToken.colorPrimary,
              marginBottom: 8,
            }}
          />
          <Title level={3} style={{ margin: 0 }}>
            {t('adminLogin.title')}
          </Title>
          <Text type="secondary">{t('adminLogin.subtitle')}</Text>

          {error && (
            <Alert type="error" message={error} showIcon style={{ width: '100%' }} />
          )}

          <Input.Password
            size="large"
            placeholder={t('adminLogin.placeholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onPressEnter={handleSubmit}
            style={{ width: '100%' }}
          />

          <Button
            type="primary"
            size="large"
            block
            loading={loading}
            onClick={handleSubmit}
          >
            {t('adminLogin.submit')}
          </Button>
        </Flex>
      </Card>
    </Flex>
  );
}
