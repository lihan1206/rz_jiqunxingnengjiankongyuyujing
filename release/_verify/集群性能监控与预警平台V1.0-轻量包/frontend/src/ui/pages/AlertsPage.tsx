import { Badge, Button, Card, Select, Space, Table, Tag, Typography, message } from "antd";
import dayjs from "dayjs";
import React, { useEffect, useState } from "react";

import { ackAlert, listAlerts, listNodes, resolveAlert } from "../../api/client";
import type { Alert, AlertStatus, Node } from "../../api/types";

const statusOptions: { label: string; value: AlertStatus | "all" }[] = [
  { label: "全部", value: "all" },
  { label: "待处理", value: "pending" },
  { label: "已确认", value: "acknowledged" },
  { label: "已恢复", value: "resolved" }
];

function statusTag(status: AlertStatus) {
  if (status === "pending") return <Tag color="red">待处理</Tag>;
  if (status === "acknowledged") return <Tag color="gold">已确认</Tag>;
  return <Tag color="green">已恢复</Tag>;
}

export function AlertsPage() {
  const [rows, setRows] = useState<Alert[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [status, setStatus] = useState<AlertStatus | "all">("all");
  const [nodeId, setNodeId] = useState<number | undefined>(undefined);

  async function refresh() {
    try {
      const params: any = {};
      if (status !== "all") params.status = status;
      if (nodeId) params.node_id = nodeId;
      const data = await listAlerts(params);
      setRows(data);
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "加载告警失败");
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const ns = await listNodes();
        setNodes(ns);
      } catch {
        setNodes([]);
      }
    })();
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [status, nodeId]);

  const pendingCount = rows.filter((r) => r.status === "pending").length;

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card style={{ borderRadius: 12 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <div>
            <Typography.Title level={5} style={{ margin: 0 }}>
              告警列表 <Badge count={pendingCount} showZero style={{ marginLeft: 8 }} />
            </Typography.Title>
            <Typography.Text type="secondary">支持确认与恢复处理，列表每 10 秒自动刷新。</Typography.Text>
          </div>
          <Space wrap>
            <Select style={{ width: 140 }} value={status} options={statusOptions} onChange={setStatus} />
            <Select
              allowClear
              style={{ width: 260 }}
              placeholder="筛选节点"
              value={nodeId}
              options={nodes.map((n) => ({ label: `${n.hostname}（${n.ip}）`, value: n.id }))}
              onChange={(v) => setNodeId(v)}
            />
            <Button onClick={refresh}>刷新</Button>
          </Space>
        </Space>
      </Card>

      <Card style={{ borderRadius: 12 }}>
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: "ID", dataIndex: "id", width: 80 },
            {
              title: "节点",
              dataIndex: "node_id",
              render: (v: number) => {
                const n = nodes.find((x) => x.id === v);
                return n ? `${n.hostname}（${n.ip}）` : `节点#${v}`;
              }
            },
            { title: "指标", dataIndex: "metric_type", render: (v) => v ?? "-" },
            { title: "内容", dataIndex: "alert_message", render: (v) => v ?? "-" },
            { title: "时间", dataIndex: "alert_time", render: (v) => dayjs(v).format("YYYY-MM-DD HH:mm:ss") },
            { title: "状态", dataIndex: "status", render: (v: AlertStatus) => statusTag(v) },
            {
              title: "操作",
              render: (_, record: Alert) => (
                <Space>
                  <Button
                    size="small"
                    disabled={record.status !== "pending"}
                    onClick={async () => {
                      try {
                        await ackAlert(record.id);
                        message.success("已确认");
                        refresh();
                      } catch (e: any) {
                        message.error(e?.response?.data?.detail ?? "操作失败");
                      }
                    }}
                  >
                    确认
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    disabled={record.status === "resolved"}
                    onClick={async () => {
                      try {
                        await resolveAlert(record.id);
                        message.success("已恢复");
                        refresh();
                      } catch (e: any) {
                        message.error(e?.response?.data?.detail ?? "操作失败");
                      }
                    }}
                  >
                    恢复
                  </Button>
                </Space>
              )
            }
          ]}
        />
      </Card>
    </Space>
  );
}
