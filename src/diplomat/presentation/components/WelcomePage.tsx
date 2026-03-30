import {
  Typography,
  Card,
  Row,
  Col,
  Steps,
  Flex,
  theme,
} from 'antd';
import {
  CodeOutlined,
  ThunderboltOutlined,
  AppstoreOutlined,
  ApiOutlined,
  DatabaseOutlined,
  CloudServerOutlined,
  LaptopOutlined,
  MessageOutlined,
  EyeOutlined,
  SyncOutlined,
  CloudUploadOutlined,
} from '@ant-design/icons';
import { useTranslation, Trans } from 'react-i18next';

const { Title, Paragraph, Text } = Typography;

const featureKeys = [
  { key: 'react', icon: <CodeOutlined style={{ fontSize: 28 }} /> },
  { key: 'typescript', icon: <ThunderboltOutlined style={{ fontSize: 28 }} /> },
  { key: 'antDesign', icon: <AppstoreOutlined style={{ fontSize: 28 }} /> },
  { key: 'expressApi', icon: <ApiOutlined style={{ fontSize: 28 }} /> },
  { key: 'dynamodb', icon: <DatabaseOutlined style={{ fontSize: 28 }} /> },
  { key: 'docker', icon: <CloudServerOutlined style={{ fontSize: 28 }} /> },
] as const;

const stepMeta = [
  { key: 'openProject', icon: <LaptopOutlined /> },
  { key: 'describe', icon: <MessageOutlined /> },
  { key: 'preview', icon: <EyeOutlined /> },
  { key: 'iterate', icon: <SyncOutlined /> },
  { key: 'deploy', icon: <CloudUploadOutlined /> },
] as const;

const transComponents = {
  b: <Text strong />,
  i: <Text italic />,
};

export default function WelcomePage() {
  const { token } = theme.useToken();
  const { t } = useTranslation();

  const features = featureKeys.map((f) => ({
    icon: f.icon,
    title: t(`welcome.features.${f.key}.title`),
    description: t(`welcome.features.${f.key}.description`),
  }));

  const gettingStartedSteps = stepMeta.map((s) => ({
    title: t(`welcome.steps.${s.key}.title`),
    description: (
      <Text type="secondary">
        <Trans
          i18nKey={`welcome.steps.${s.key}.description`}
          components={transComponents}
        />
      </Text>
    ),
    icon: s.icon,
  }));

  return (
    <Flex
      vertical
      gap={48}
      style={{
        maxWidth: 960,
        margin: '0 auto',
        padding: '48px 24px 64px',
      }}
    >
      <Flex vertical align="center" style={{ textAlign: 'center' }}>
        <Title level={1} style={{ marginBottom: 8 }}>
          {t('welcome.heroTitle')}
        </Title>
        <Paragraph
          style={{
            fontSize: 18,
            maxWidth: 600,
            color: token.colorTextSecondary,
          }}
        >
          {t('welcome.heroDescription')}
        </Paragraph>
      </Flex>

      <section>
        <Title level={3}>{t('welcome.whatsIncluded')}</Title>
        <Row gutter={[16, 16]}>
          {features.map((f) => (
            <Col xs={24} sm={12} md={8} key={f.title}>
              <Card
                variant="borderless"
                style={{
                  height: '100%',
                  background: token.colorBgContainer,
                }}
              >
                <Flex vertical gap={8}>
                  <span style={{ color: token.colorPrimary }}>{f.icon}</span>
                  <Text strong>{f.title}</Text>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {f.description}
                  </Text>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section>
        <Title level={3}>{t('welcome.gettingStarted')}</Title>
        <Card variant="borderless">
          <Steps
            direction="vertical"
            current={-1}
            items={gettingStartedSteps}
          />
        </Card>
      </section>
    </Flex>
  );
}
