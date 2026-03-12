import { ExclamationCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Card, Form, Input, Modal, Select, Space, Table, Tag, Typography, message } from "antd";
import React, { useEffect, useState } from "react";

import { createUser, deleteUser, listUsers, updateUser } from "../../api/client";
import type { User, UserRole } from "../../api/types";

export function UsersPage() {
  const [rows, setRows] = useState<User[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form] = Form.useForm();

  async function refresh() {
    try {
      const data = await listUsers();
      setRows(data);
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "加载用户失败");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function showCreate() {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  }

  function showEdit(user: User) {
    setEditing(user);
    form.setFieldsValue({ ...user, password: "" });
    setOpen(true);
  }

  async function onSubmit() {
    const values = await form.validateFields();
    try {
      if (editing) {
        const payload: any = { role: values.role, email: values.email };
        if (values.password) payload.password = values.password;
        await updateUser(editing.id, payload);
        message.success("更新成功");
      } else {
        await createUser(values);
        message.success("创建成功");
      }
      setOpen(false);
      refresh();
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "操作失败");
    }
  }

  function confirmDelete(user: User) {
    Modal.confirm({
      title: "确认删除用户？",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            你即将删除用户 <Typography.Text strong>{user.username}</Typography.Text>。
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            删除后该用户将无法登录，此操作不可恢复。
          </Typography.Paragraph>
        </div>
      ),
      okText: "确认删除",
      okButtonProps: { danger: true },
      cancelText: "取消",
      async onOk() {
        try {
          await deleteUser(user.id);
          message.success("删除成功");
          refresh();
        } catch (e: any) {
          message.error(e?.response?.data?.detail ?? "删除失败");
        }
      }
    });
  }

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card style={{ borderRadius: 12 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>
              用户管理
            </Typography.Title>
            <Typography.Text type="secondary">仅管理员可访问，用于管理登录账号与权限。</Typography.Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={showCreate}>
            新增用户
          </Button>
        </Space>
      </Card>

      <Card style={{ borderRadius: 12 }}>
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: "ID", dataIndex: "id", width: 80 },
            { title: "用户名", dataIndex: "username" },
            {
              title: "角色",
              dataIndex: "role",
              render: (v: UserRole) => (
                <Tag color={v === "admin" ? "blue" : "default"}>{v === "admin" ? "管理员" : "普通用户"}</Tag>
              )
            },
            { title: "邮箱", dataIndex: "email", render: (v) => v ?? "-" },
            {
              title: "操作",
              render: (_, record: User) => (
                <Space>
                  <Button size="small" onClick={() => showEdit(record)}>
                    编辑
                  </Button>
                  <Button size="small" danger onClick={() => confirmDelete(record)} disabled={record.username === "admin"}>
                    删除
                  </Button>
                </Space>
              )
            }
          ]}
        />
      </Card>

      <Modal
        title={editing ? "编辑用户" : "新增用户"}
        open={open}
        onCancel={() => setOpen(false)}
        okText="保存"
        cancelText="取消"
        onOk={onSubmit}
        destroyOnClose
      >
        <Form form={form} layout="vertical" initialValues={{ role: "user" }}>
          <Form.Item label="用户名" name="username" rules={[{ required: true, message: "请输入用户名" }]}>
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={editing ? [] : [{ required: true, message: "请输入密码" }]}
            extra={editing ? "不填写表示不修改密码。" : undefined}
          >
            <Input.Password placeholder="至少 6 位" />
          </Form.Item>
          <Form.Item label="角色" name="role" rules={[{ required: true, message: "请选择角色" }]}>
            <Select
              options={[
                { label: "普通用户", value: "user" },
                { label: "管理员", value: "admin" }
              ]}
            />
          </Form.Item>
          <Form.Item label="邮箱" name="email">
            <Input placeholder="可选" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
