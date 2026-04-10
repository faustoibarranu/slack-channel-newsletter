import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Drawer,
  Form,
  Input,
  message,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { createUser, deleteUser, listUsers, updateUser } from './mockServer';
import type { UpsertUserInput, User, UserListFilters } from './types';

export function UsersPage() {
  const [filtersForm] = Form.useForm<UserListFilters>();
  const [editForm] = Form.useForm<UpsertUserInput>();

  const [filters, setFilters] = useState<UserListFilters>({ active: 'all' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<User[]>([]);
  const [total, setTotal] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const drawerTitle = editing ? 'Edit user' : 'New user';

  const columns: ColumnsType<User> = useMemo(
    () => [
      {
        title: 'Name',
        dataIndex: 'name',
        key: 'name',
        render: (v: string) => <Typography.Text strong>{v}</Typography.Text>,
      },
      {
        title: 'Email',
        dataIndex: 'email',
        key: 'email',
        render: (v: string) => <Typography.Text type="secondary">{v}</Typography.Text>,
      },
      {
        title: 'Role',
        dataIndex: 'role',
        key: 'role',
        render: (role: User['role']) => (
          <Tag color={role === 'admin' ? 'geekblue' : 'default'}>{role}</Tag>
        ),
        width: 120,
      },
      {
        title: 'Status',
        dataIndex: 'active',
        key: 'active',
        render: (active: boolean) => (
          <Tag color={active ? 'green' : 'red'}>{active ? 'Active' : 'Inactive'}</Tag>
        ),
        width: 120,
      },
      {
        title: 'Actions',
        key: 'actions',
        width: 160,
        render: (_: unknown, row: User) => (
          <Space size="middle">
            <Button size="small" onClick={() => openEdit(row)}>
              Edit
            </Button>
            <Popconfirm
              title="Delete user?"
              description="This action cannot be undone."
              okText="Delete"
              cancelText="Cancel"
              onConfirm={() => onDelete(row)}
            >
              <Button danger size="small">
                Delete
              </Button>
            </Popconfirm>
          </Space>
        ),
      },
    ],
    []
  );

  async function refresh() {
    setLoading(true);
    try {
      const res = await listUsers({ page, pageSize, filters });
      setItems(res.items);
      setTotal(res.total);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      message.error(msg || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, filters]);

  function applyFilters(values: UserListFilters) {
    const normalized: UserListFilters = {
      q: values.q?.trim() || undefined,
      role: values.role || undefined,
      active: values.active ?? 'all',
    };
    setPage(1);
    setFilters(normalized);
  }

  function clearFilters() {
    filtersForm.resetFields();
    applyFilters({ active: 'all' });
  }

  function openCreate() {
    setEditing(null);
    editForm.resetFields();
    editForm.setFieldsValue({ role: 'user', active: true, name: '', email: '' });
    setDrawerOpen(true);
  }

  function openEdit(user: User) {
    setEditing(user);
    editForm.setFieldsValue({
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
    });
    setDrawerOpen(true);
  }

  async function onSave() {
    try {
      const values = await editForm.validateFields();
      if (editing) {
        await updateUser(editing.id, values);
        message.success('User updated');
      } else {
        await createUser(values);
        message.success('User created');
      }
      setDrawerOpen(false);
      setEditing(null);
      await refresh();
    } catch (e: unknown) {
      if (e && typeof e === 'object' && 'errorFields' in e) return; // validation
      const msg = e instanceof Error ? e.message : String(e);
      message.error(msg || 'Failed to save');
    }
  }

  async function onDelete(user: User) {
    try {
      await deleteUser(user.id);
      message.success('User deleted');
      await refresh();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      message.error(msg || 'Failed to delete');
    }
  }

  const pagination: TablePaginationConfig = {
    current: page,
    pageSize,
    total,
    showSizeChanger: true,
    pageSizeOptions: [10, 20, 50],
    onChange: (p, ps) => {
      setPage(p);
      setPageSize(ps);
    },
    showTotal: (t) => `${t} items`,
  };

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
      <Row align="middle" justify="space-between" style={{ marginBottom: 16 }}>
        <Col>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Users
          </Typography.Title>
          <Typography.Text type="secondary">
            CRUD example with Table + Drawer + Form
          </Typography.Text>
        </Col>
        <Col>
          <Button type="primary" onClick={openCreate}>
            New user
          </Button>
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Form
          form={filtersForm}
          layout="inline"
          initialValues={{ active: 'all' }}
          onFinish={applyFilters}
        >
          <Form.Item name="q">
            <Input placeholder="Search by name or email" allowClear style={{ width: 260 }} />
          </Form.Item>

          <Form.Item name="role">
            <Select
              placeholder="Role"
              allowClear
              style={{ width: 160 }}
              options={[
                { value: 'admin', label: 'admin' },
                { value: 'user', label: 'user' },
              ]}
            />
          </Form.Item>

          <Form.Item name="active">
            <Select
              style={{ width: 160 }}
              options={[
                { value: 'all', label: 'All' },
                { value: true, label: 'Active' },
                { value: false, label: 'Inactive' },
              ]}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                Filter
              </Button>
              <Button onClick={clearFilters}>Clear</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Card>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={items}
          pagination={pagination}
        />
      </Card>

      <Drawer
        title={drawerTitle}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={420}
        extra={
          <Space>
            <Button onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button type="primary" onClick={onSave}>
              Save
            </Button>
          </Space>
        }
      >
        <Form form={editForm} layout="vertical">
          <Form.Item
            label="Name"
            name="name"
            rules={[{ required: true, message: 'Name is required' }, { min: 2 }]}
          >
            <Input placeholder="Name" />
          </Form.Item>

          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: 'Email is required' },
              { type: 'email', message: 'Invalid email' },
            ]}
          >
            <Input placeholder="user@example.com" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Role" name="role" rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'admin', label: 'admin' },
                    { value: 'user', label: 'user' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Active" name="active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
}

export default UsersPage;
