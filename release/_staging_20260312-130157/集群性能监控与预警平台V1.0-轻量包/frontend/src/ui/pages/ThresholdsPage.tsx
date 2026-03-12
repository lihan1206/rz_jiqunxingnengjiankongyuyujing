import { ExclamationCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Card, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, Typography, message } from "antd";
import React, { useEffect, useState } from "react";

import { createThreshold, deleteThreshold, listNodes, listThresholds, updateThreshold } from "../../api/client";
import type { AlertLevel, MetricType, Node, Operator, Threshold } from "../../api/types";

const metricOptions: { label: string; value: MetricType }[] = [
  { label: "CPU", value: "cpu" },
  { label: "内存", value: "memory" },
  { label: "磁盘", value: "disk" },
  { label: "网络", value: "network" },
  { label: "进程", value: "process" }
];

const operatorOptions: { label: string; value: Operator }[] = [
  { label: "大于", value: ">" },
  { label: "大于等于", value: ">=" },
  { label: "小于", value: "<" },
  { label: "小于等于", value: "<=" }
];

const levelOptions: { label: string; value: AlertLevel }[] = [
  { label: "警告", value: "warning" },
  { label: "严重", value: "critical" }
];

export function ThresholdsPage({ isAdmin }: { isAdmin: boolean }) {
  const [rows, setRows] = useState<Threshold[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Threshold | null>(null);
  const [form] = Form.useForm();

  async function refresh() {
    try {
      const [th, ns] = await Promise.all([listThresholds(), listNodes()]);
      setRows(th);
      setNodes(ns);
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "加载阈值失败");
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

  function showEdit(th: Threshold) {
    setEditing(th);
    form.setFieldsValue(th);
    setOpen(true);
  }

  async function onSubmit() {
    const values = await form.validateFields();
    try {
      if (editing) {
        await updateThreshold(editing.id, values);
        message.success("更新成功");
      } else {
        await createThreshold(values);
        message.success("创建成功");
      }
      setOpen(false);
      refresh();
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "操作失败");
    }
  }

  function confirmDelete(th: Threshold) {
    Modal.confirm({
      title: "确认删除阈值？",
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            你即将删除阈值 <Typography.Text strong>#{th.id}</Typography.Text>：{th.metric_type} {th.operator}{" "}
            {th.threshold_value}
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            删除后将同时清理与该阈值关联的告警记录，此操作不可恢复。
          </Typography.Paragraph>
        </div>
      ),
      okText: "确认删除",
      okButtonProps: { danger: true },
      cancelText: "取消",
      async onOk() {
        try {
          await deleteThreshold(th.id);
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
              阈值配置
            </Typography.Title>
            <Typography.Text type="secondary">配置告警阈值、持续时间与抑制窗口。</Typography.Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} disabled={!isAdmin} onClick={showCreate}>
            新增阈值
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
            { title: "指标", dataIndex: "metric_type" },
            {
              title: "节点",
              dataIndex: "node_id",
              render: (v: number | null) => {
                if (!v) return <Tag>全局</Tag>;
                const node = nodes.find((n) => n.id === v);
                return <Tag>{node ? node.hostname : `节点#${v}`}</Tag>;
              }
            },
            { title: "条件", render: (_, r: Threshold) => `${r.operator} ${r.threshold_value}` },
            {
              title: "级别",
              dataIndex: "alert_level",
              render: (v: string) => (
                <Tag color={v === "critical" ? "red" : "gold"}>{v === "critical" ? "严重" : "警告"}</Tag>
              )
            },
            { title: "持续(秒)", dataIndex: "duration_seconds", width: 100 },
            { title: "抑制(秒)", dataIndex: "cooldown_seconds", width: 100 },
            { title: "描述", dataIndex: "description", render: (v) => v ?? "-" },
            {
              title: "状态",
              dataIndex: "is_active",
              render: (v: boolean) => <Tag color={v ? "green" : "default"}>{v ? "启用" : "停用"}</Tag>
            },
            {
              title: "操作",
              render: (_, record: Threshold) => (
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
        title={editing ? "编辑阈值" : "新增阈值"}
        open={open}
        onCancel={() => setOpen(false)}
        okText="保存"
        cancelText="取消"
        onOk={onSubmit}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ is_active: true, duration_seconds: 0, cooldown_seconds: 300 }}
        >
          <Form.Item label="指标类型" name="metric_type" rules={[{ required: true, message: "请选择指标类型" }]}>
            <Select options={metricOptions} />
          </Form.Item>
          <Form.Item label="绑定节点（可选）" name="node_id">
            <Select
              allowClear
              placeholder="不选择表示全局阈值"
              options={nodes.map((n) => ({ label: `${n.hostname}（${n.ip}）`, value: n.id }))}
            />
          </Form.Item>
          <Form.Item label="比较符" name="operator" rules={[{ required: true, message: "请选择比较符" }]}>
            <Select options={operatorOptions} />
          </Form.Item>
          <Form.Item label="阈值" name="threshold_value" rules={[{ required: true, message: "请输入阈值" }]}>
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="告警级别" name="alert_level" rules={[{ required: true, message: "请选择级别" }]}>
            <Select options={levelOptions} />
          </Form.Item>
          <Form.Item label="持续时间（秒）" name="duration_seconds">
            <InputNumber style={{ width: "100%" }} min={0} />
          </Form.Item>
          <Form.Item label="抑制窗口（秒）" name="cooldown_seconds">
            <InputNumber style={{ width: "100%" }} min={0} />
          </Form.Item>
          <Form.Item label="描述" name="description">
            <Input placeholder="可选，用于说明该阈值的用途" />
          </Form.Item>
          <Form.Item label="是否启用" name="is_active">
            <Select
              options={[
                { label: "启用", value: true },
                { label: "停用", value: false }
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
