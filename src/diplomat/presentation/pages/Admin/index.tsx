import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
  Card, Input, Button, Typography, Flex, Table, Tag, Modal, Form,
  Popconfirm, Steps, Alert, Space, message,
} from 'antd';
import {
  SaveOutlined, PlusOutlined, EditOutlined, DeleteOutlined,
  ThunderboltOutlined, LogoutOutlined, CheckCircleOutlined,
  SettingOutlined, DownloadOutlined, UploadOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { useSystem } from '@/system';
import { useAdminAuth } from '@/diplomat/presentation/context/AdminAuthContext';
import {
  fetchConfig, saveConfig as saveConfigApi,
  listAdminChannels, addChannel as addChannelApi,
  updateChannel as updateChannelApi, deleteChannel as deleteChannelApi,
  triggerGeneration, fetchGenerationStatus,
  adminLogout as adminLogoutApi,
  exportDatabase, importDatabase,
} from '@/diplomat/serverClient';
import type { Channel } from '@/models';
import type { Config } from '@/models';
import type { GenerationStatus } from '@/models';

const { Title, Text } = Typography;

export default function AdminPage() {
  const { serverClient } = useSystem();
  const { isAuthenticated, logout } = useAdminAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [messageApi, contextHolder] = message.useMessage();

  // Config state
  const [config, setConfig] = useState<Config | null>(null);
  const [slackToken, setSlackToken] = useState('');
  const [anthropicKey, setAnthropicKey] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Channels state
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);

  // Add channel modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addForm] = Form.useForm();
  const [addingChannel, setAddingChannel] = useState(false);

  // Edit channel modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm] = Form.useForm();
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Generation state
  const [generatingChannelId, setGeneratingChannelId] = useState<string | null>(null);
  const [genStatus, setGenStatus] = useState<GenerationStatus | null>(null);

  // Database backup/restore state
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load initial data
  useEffect(() => {
    if (!isAuthenticated) return;
    fetchConfig(serverClient).then(setConfig).catch(console.error);
    loadChannels();
  }, [isAuthenticated, serverClient]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadChannels = useCallback(async () => {
    setLoadingChannels(true);
    try {
      const chs = await listAdminChannels(serverClient);
      setChannels(chs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingChannels(false);
    }
  }, [serverClient]);

  // Save API config
  const handleSaveConfig = async () => {
    const updates: { slackToken?: string; anthropicKey?: string } = {};
    if (slackToken.trim()) updates.slackToken = slackToken.trim();
    if (anthropicKey.trim()) updates.anthropicKey = anthropicKey.trim();
    if (Object.keys(updates).length === 0) return;

    setSavingConfig(true);
    try {
      const updated = await saveConfigApi(updates, serverClient);
      setConfig(updated);
      setSlackToken('');
      setAnthropicKey('');
      messageApi.success(t('admin.configSaved'));
    } catch (err) {
      messageApi.error(err instanceof Error ? err.message : t('admin.configError'));
    } finally {
      setSavingConfig(false);
    }
  };

  // Add channel
  const handleAddChannel = async () => {
    try {
      const values = await addForm.validateFields();
      setAddingChannel(true);
      await addChannelApi(
        { channelNameOrId: values.channelNameOrId, promptHints: values.promptHints },
        serverClient,
      );
      messageApi.success(t('admin.channelAdded'));
      setAddModalOpen(false);
      addForm.resetFields();
      loadChannels();
    } catch (err) {
      if (err instanceof Error) messageApi.error(err.message);
    } finally {
      setAddingChannel(false);
    }
  };

  // Edit channel
  const handleEditChannel = async () => {
    if (!editingChannel) return;
    try {
      const values = await editForm.validateFields();
      setSavingEdit(true);
      await updateChannelApi(editingChannel.channelId, { promptHints: values.promptHints }, serverClient);
      messageApi.success(t('admin.channelUpdated'));
      setEditModalOpen(false);
      setEditingChannel(null);
      loadChannels();
    } catch (err) {
      if (err instanceof Error) messageApi.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete channel
  const handleDeleteChannel = async (channelId: string) => {
    try {
      await deleteChannelApi(channelId, serverClient);
      messageApi.success(t('admin.channelRemoved'));
      loadChannels();
    } catch (err) {
      if (err instanceof Error) messageApi.error(err.message);
    }
  };

  // Generate newsletter
  const handleGenerate = async (channelId: string) => {
    try {
      setGeneratingChannelId(channelId);
      setGenStatus({ status: 'running', phase: 'scanning', error: null });
      await triggerGeneration(channelId, serverClient);

      // Poll status with tolerance for transient errors
      let consecutiveErrors = 0;
      const pollInterval = setInterval(async () => {
        try {
          const status = await fetchGenerationStatus(channelId, serverClient);
          consecutiveErrors = 0; // Reset on success
          setGenStatus(status);
          if (status.status !== 'running') {
            clearInterval(pollInterval);
            if (status.status === 'complete') {
              messageApi.success(t('admin.generationComplete'));
              loadChannels();
            } else if (status.status === 'error') {
              messageApi.error(status.error || t('admin.generationError'));
            } else if (status.status === 'no_messages') {
              messageApi.info(t('admin.noNewMessages'));
            }
            setTimeout(() => {
              setGeneratingChannelId(null);
              setGenStatus(null);
            }, 3000);
          }
        } catch (_err) {
          consecutiveErrors++;
          // Only give up after 5 consecutive polling failures
          if (consecutiveErrors >= 5) {
            clearInterval(pollInterval);
            messageApi.error(t('admin.generationError'));
            setGeneratingChannelId(null);
            setGenStatus(null);
          }
          // Otherwise silently skip this poll cycle
        }
      }, 5000);
    } catch (err) {
      messageApi.error(err instanceof Error ? err.message : t('admin.generationError'));
      setGeneratingChannelId(null);
      setGenStatus(null);
    }
  };

  // Download backup
  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const blob = await exportDatabase(serverClient);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      a.href = url;
      a.download = `backup-${timestamp}.json`;
      a.click();
      URL.revokeObjectURL(url);
      messageApi.success(t('admin.backupDownloaded'));
    } catch (err) {
      messageApi.error(err instanceof Error ? err.message : t('admin.backupFailed'));
    } finally {
      setDownloadingBackup(false);
    }
  };

  // Restore from backup
  const handleRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);
      if (!Array.isArray(data)) {
        messageApi.error(t('admin.invalidBackupFile'));
        return;
      }
      Modal.confirm({
        title: t('admin.restoreBackup'),
        content: t('admin.confirmRestore'),
        okText: t('admin.yes'),
        cancelText: t('admin.no'),
        onOk: async () => {
          setRestoringBackup(true);
          try {
            const result = await importDatabase(data, serverClient);
            messageApi.success(t('admin.restoreSuccess', { count: String(result.imported) }));
            loadChannels();
            fetchConfig(serverClient).then(setConfig).catch(console.error);
          } catch (err) {
            messageApi.error(err instanceof Error ? err.message : t('admin.restoreFailed'));
          } finally {
            setRestoringBackup(false);
          }
        },
      });
    } catch {
      messageApi.error(t('admin.invalidBackupFile'));
    }
    // Reset file input so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Logout
  const handleLogout = async () => {
    try {
      await adminLogoutApi(serverClient);
    } catch {
      // ignore
    }
    logout();
    navigate('/', { replace: true });
  };

  const phaseToStep = (phase: string | null): number => {
    switch (phase) {
      case 'scanning': return 0;
      case 'generating': return 1;
      case 'saving': return 2;
      case 'complete': return 3;
      default: return 0;
    }
  };

  const columns = [
    {
      title: t('admin.channelName'),
      dataIndex: 'channelName',
      key: 'channelName',
      render: (name: string) => <Text strong>#{name}</Text>,
    },
    {
      title: t('admin.promptHints'),
      dataIndex: 'promptHints',
      key: 'promptHints',
      ellipsis: true,
      render: (hints: string) =>
        hints ? <Text type="secondary">{hints}</Text> : <Text type="secondary" italic>—</Text>,
    },
    {
      title: t('admin.lastGenerated'),
      dataIndex: 'lastGenerated',
      key: 'lastGenerated',
      width: 160,
      render: (date: string | null) =>
        date
          ? new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : t('admin.never'),
    },
    {
      title: t('admin.editions'),
      dataIndex: 'editionCount',
      key: 'editionCount',
      width: 80,
      align: 'center' as const,
      render: (count: number) => <Tag>{count || 0}</Tag>,
    },
    {
      title: t('admin.actions'),
      key: 'actions',
      width: 220,
      render: (_: unknown, record: Channel) => (
        <Space size="small">
          <Button
            size="small"
            icon={<ThunderboltOutlined />}
            loading={generatingChannelId === record.channelId}
            onClick={() => handleGenerate(record.channelId)}
            disabled={!!generatingChannelId}
          >
            {t('admin.generate')}
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingChannel(record);
              editForm.setFieldsValue({ promptHints: record.promptHints });
              setEditModalOpen(true);
            }}
          />
          <Popconfirm
            title={t('admin.confirmRemove', { name: record.channelName })}
            onConfirm={() => handleDeleteChannel(record.channelId)}
            okText={t('admin.yes')}
            cancelText={t('admin.no')}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;

  return (
    <Flex vertical gap={24} style={{ maxWidth: 1000, margin: '0 auto', padding: '24px 0' }}>
      {contextHolder}

      {/* Header */}
      <Flex justify="space-between" align="center">
        <Title level={3} style={{ margin: 0 }}>
          <SettingOutlined style={{ marginRight: 8 }} />
          {t('admin.title')}
        </Title>
        <Button icon={<LogoutOutlined />} onClick={handleLogout}>
          {t('admin.logout')}
        </Button>
      </Flex>

      {/* API Configuration */}
      <Card title={t('admin.apiConfig')} size="small">
        <Flex vertical gap={16}>
          <Flex gap={8} align="end">
            <Flex vertical style={{ flex: 1 }} gap={4}>
              <Text type="secondary" style={{ fontSize: 12 }}>{t('admin.slackToken')}</Text>
              <Input.Password
                placeholder={t('admin.slackTokenPlaceholder')}
                value={slackToken}
                onChange={(e) => setSlackToken(e.target.value)}
                visibilityToggle={false}
              />
            </Flex>
            {config?.slackTokenSet && (
              <Tag color="success" icon={<CheckCircleOutlined />}>
                {t('admin.saved')}
              </Tag>
            )}
          </Flex>
          <Flex gap={8} align="end">
            <Flex vertical style={{ flex: 1 }} gap={4}>
              <Text type="secondary" style={{ fontSize: 12 }}>{t('admin.litellmKey')}</Text>
              <Input.Password
                placeholder={t('admin.litellmKeyPlaceholder')}
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                visibilityToggle={false}
              />
            </Flex>
            {config?.anthropicKeySet && (
              <Tag color="success" icon={<CheckCircleOutlined />}>
                {t('admin.saved')}
              </Tag>
            )}
          </Flex>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={savingConfig}
            onClick={handleSaveConfig}
            disabled={!slackToken.trim() && !anthropicKey.trim()}
          >
            {t('admin.saveConfig')}
          </Button>
        </Flex>
      </Card>

      {/* Generation Progress */}
      {generatingChannelId && genStatus && (
        <Card size="small">
          <Steps
            size="small"
            current={phaseToStep(genStatus.phase)}
            status={genStatus.status === 'error' ? 'error' : undefined}
            items={[
              { title: t('admin.phaseScanning') },
              { title: t('admin.phaseGenerating') },
              { title: t('admin.phaseSaving') },
              { title: t('admin.phaseDone') },
            ]}
          />
          {genStatus.error && (
            <Alert type="error" message={genStatus.error} style={{ marginTop: 12 }} />
          )}
        </Card>
      )}

      {/* Channel Management */}
      <Card
        title={t('admin.channels')}
        size="small"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setAddModalOpen(true)}
            size="small"
          >
            {t('admin.addChannel')}
          </Button>
        }
      >
        <Table
          dataSource={channels}
          columns={columns}
          rowKey="channelId"
          loading={loadingChannels}
          pagination={false}
          size="small"
          locale={{ emptyText: t('admin.noChannels') }}
        />
      </Card>

      {/* Database Backup / Restore */}
      <Card
        title={<><DatabaseOutlined style={{ marginRight: 8 }} />{t('admin.database')}</>}
        size="small"
      >
        <Flex gap={12}>
          <Button
            icon={<DownloadOutlined />}
            loading={downloadingBackup}
            onClick={handleDownloadBackup}
          >
            {t('admin.downloadBackup')}
          </Button>
          <Button
            icon={<UploadOutlined />}
            loading={restoringBackup}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('admin.restoreBackup')}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleRestoreFile(file);
            }}
          />
        </Flex>
      </Card>

      {/* Add Channel Modal */}
      <Modal
        title={t('admin.addChannelTitle')}
        open={addModalOpen}
        onCancel={() => { setAddModalOpen(false); addForm.resetFields(); }}
        onOk={handleAddChannel}
        confirmLoading={addingChannel}
        okText={t('admin.add')}
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            name="channelNameOrId"
            label={t('admin.channelNameLabel')}
            rules={[{ required: true, message: t('admin.channelNameRequired') }]}
            extra={<Text type="secondary" style={{ fontSize: 12 }}>{t('admin.channelNameHint')}</Text>}
          >
            <Input placeholder={t('admin.channelNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="promptHints" label={t('admin.promptHintsLabel')}>
            <Input.TextArea
              rows={3}
              placeholder={t('admin.promptHintsPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Channel Modal */}
      <Modal
        title={t('admin.editChannelTitle', { name: editingChannel?.channelName })}
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingChannel(null); }}
        onOk={handleEditChannel}
        confirmLoading={savingEdit}
        okText={t('admin.save')}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item name="promptHints" label={t('admin.promptHintsLabel')}>
            <Input.TextArea
              rows={3}
              placeholder={t('admin.promptHintsPlaceholder')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Flex>
  );
}
