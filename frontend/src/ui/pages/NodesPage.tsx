import { ExclamationCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Card, Form, Input, Modal, Select, Space, Table, Tag, Typography, message } from "antd";
import React, { useEffect, useState } from "react";

import { createNode, deleteNode, listNodes, updateNode } from "../../api/client";
import type { Node, NodeStatus } from "../../api/types";

const statusMap: Record<NodeStatus, { text: string; color: string }> = {
  active: { text: "正常", color: "green" },
  inactive: { text: "离线", color: "default" },
  error: { text: "异常", color: "red" }
};

export function NodesPage({ isAdmin }: { isAdmin: boolean }) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Node | null>(null);
  const [form] = Form.useForm();

  async function refresh() {
    try {
      const list = await listNodes();
      setNodes(list);
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "加载节点失败");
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

  function showEdit(node: Node) {
    setEditing(node);
    form.setFieldsValue(node);
    setOpen(true);
  }

  async function onSubmit() {
    const values = await form.validateFields();
    try {
      if (editing) {
        await updateNode(editing.id, values);
        message.success("更新成功");
      } else {
        await createNode(values);
        message.success("创建成功");
      }
      setOpen(false);
      refresh();
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "操作失败");
    }
  }

  function confirmDelete(node: Node) {
    Modal.confirm({
      title: "确认删除节点？",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            你即将删除节点 <Typography.Text strong>{node.hostname}</Typography.Text>（{node.ip}）。
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            删除后将同时清理该节点的指标数据、阈值绑定和告警记录，此操作不可恢复。
          </Typography.Paragraph>
        </div>
      ),
      okText: "确认删除",
      okButtonProps: { danger: true },
      cancelText: "取消",
      async onOk() {
        try {
          await deleteNode(node.id);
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
              节点管理
            </Typography.Title>
            <Typography.Text type="secondary">管理集群节点的基础信息与状态。</Typography.Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} disabled={!isAdmin} onClick={showCreate}>
            新增节点
          </Button>
        </Space>
      </Card>

      <Card style={{ borderRadius: 12 }}>
        <Table
          rowKey="id"
          dataSource={nodes}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: "ID", dataIndex: "id", width: 80 },
            { title: "主机名", dataIndex: "hostname" },
            { title: "IP", dataIndex: "ip" },
            { title: "系统", dataIndex: "os", render: (v) => v ?? "-" },
            {
              title: "状态",
              dataIndex: "status",
              render: (v: NodeStatus) => <Tag color={statusMap[v].color}>{statusMap[v].text}</Tag>
            },
            {
              title: "操作",
              render: (_, record: Node) => (
                <Space>
                  <Button size="small" onClick={() => showEdit(record)} disabled={!isAdmin}>
                    编辑
                  </Button>
                  <Button size="small" danger onClick={() => confirmDelete(record)} disabled={!isAdmin}>
                    删除
                  </Button>
                </Space>
              )
            }
          ]}
        />
      </Card>

      <Modal
        title={editing ? "编辑节点" : "新增节点"}
        open={open}
        onCancel={() => setOpen(false)}
        okText="保存"
        cancelText="取消"
        onOk={onSubmit}
        destroyOnClose
      >
        <Form form={form} layout="vertical" initialValues={{ status: "active" }}>
          <Form.Item label="主机名" name="hostname" rules={[{ required: true, message: "请输入主机名" }]}>
            <Input placeholder="例如：node-3" />
          </Form.Item>
          <Form.Item label="IP" name="ip" rules={[{ required: true, message: "请输入 IP" }]}>
            <Input placeholder="例如：10.0.0.3" />
          </Form.Item>
          <Form.Item label="系统" name="os">
            <Input placeholder="例如：linux / windows" />
          </Form.Item>
          <Form.Item label="状态" name="status" rules={[{ required: true, message: "请选择状态" }]}>
            <Select
              options={[
                { label: "正常", value: "active" },
                { label: "离线", value: "inactive" },
                { label: "异常", value: "error" }
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
