import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Col, Row, Tag, Typography, Empty, Flex, Spin, theme } from 'antd';
import { ReadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { useSystem } from '@/system';
import { listChannels } from '@/diplomat/serverClient';
import type { Channel } from '@/models';

const { Title, Text, Paragraph } = Typography;

export default function LandingPage() {
  const { serverClient } = useSystem();
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const navigate = useNavigate();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    listChannels(serverClient, controller.signal)
      .then(setChannels)
      .catch((err) => {
        if (err.name !== 'AbortError') console.error(err);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [serverClient]);

  if (loading) {
    return (
      <Flex justify="center" align="center" style={{ minHeight: '60vh' }}>
        <Spin size="large" />
      </Flex>
    );
  }

  return (
    <Flex vertical gap={32} style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 0' }}>
      <Flex vertical align="center" gap={8}>
        <Title level={2} style={{ margin: 0 }}>
          <ReadOutlined style={{ marginRight: 8 }} />
          {t('landing.title')}
        </Title>
        <Text type="secondary">{t('landing.subtitle')}</Text>
      </Flex>

      {channels.length === 0 ? (
        <Empty description={t('landing.empty')} style={{ marginTop: 64 }} />
      ) : (
        <Row gutter={[20, 20]}>
          {channels.map((ch) => (
            <Col key={ch.channelId} xs={24} sm={12} lg={8}>
              <Card
                hoverable
                onClick={() => navigate(`/channel/${ch.channelId}`)}
                styles={{ body: { padding: 20, height: '100%', display: 'flex', flexDirection: 'column' } }}
                style={{ height: '100%' }}
              >
                <Flex vertical gap={12} style={{ flex: 1 }}>
                  <Title level={4} style={{ margin: 0 }}>
                    #{ch.channelName}
                  </Title>
                  <Flex gap={4}>
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      {ch.lastGenerated
                        ? new Date(ch.lastGenerated).toLocaleDateString('en-US', {
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : ''}
                    </Text>
                    {ch.latestItemCount != null && (
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        {' · '}{ch.latestItemCount} {t('landing.items')}
                      </Text>
                    )}
                  </Flex>
                  {ch.latestCategories && ch.latestCategories.length > 0 && (
                    <Flex gap={4} wrap="wrap">
                      {ch.latestCategories.slice(0, 3).map((cat) => (
                        <Tag key={cat} color="purple" style={{ fontSize: 11 }}>
                          {cat}
                        </Tag>
                      ))}
                    </Flex>
                  )}
                  {ch.latestOpeningNote && (
                    <Paragraph
                      type="secondary"
                      ellipsis={{ rows: 2 }}
                      style={{ margin: 0, fontSize: 13, marginTop: 'auto' }}
                    >
                      {ch.latestOpeningNote}
                    </Paragraph>
                  )}
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Flex justify="center" style={{ marginTop: 48, paddingBottom: 24 }}>
        <Link
          to="/admin/login"
          style={{ color: token.colorTextQuaternary, fontSize: 12 }}
        >
          {t('landing.admin')}
        </Link>
      </Flex>
    </Flex>
  );
}
