import { Card, Col, DatePicker, Row, Select, Space, Typography, message } from "antd";
import dayjs from "dayjs";
import React, { useEffect, useMemo, useState } from "react";
import ReactECharts from "echarts-for-react";

import { getMetricSeries, listNodes } from "../../api/client";
import type { MetricSeries, MetricType, Node } from "../../api/types";

const metricOptions: { label: string; value: MetricType }[] = [
  { label: "CPU（%）", value: "cpu" },
  { label: "内存（%）", value: "memory" },
  { label: "磁盘（%）", value: "disk" },
  { label: "网络（B/s）", value: "network" },
  { label: "进程数（个）", value: "process" }
];

export function DashboardPage() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [nodeId, setNodeId] = useState<number | null>(null);
  const [metricType, setMetricType] = useState<MetricType>("cpu");
  const [range, setRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>(() => [dayjs().subtract(1, "hour"), dayjs()]);
  const [series, setSeries] = useState<MetricSeries | null>(null);

  async function refresh() {
    if (!nodeId) return;
    try {
      const data = await getMetricSeries({
        node_id: nodeId,
        metric_type: metricType,
        from_ts: range[0].toISOString(),
        to_ts: range[1].toISOString()
      });
      setSeries(data);
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "获取指标失败");
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const list = await listNodes();
        setNodes(list);
        if (list.length > 0) setNodeId(list[0].id);
      } catch (e: any) {
        message.error(e?.response?.data?.detail ?? "加载节点失败");
      }
    })();
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [nodeId, metricType, range[0].valueOf(), range[1].valueOf()]);

  const option = useMemo(() => {
    const points = series?.points ?? [];
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 40, right: 20, top: 30, bottom: 40 },
      xAxis: { type: "category", data: points.map((p) => dayjs(p.timestamp).format("HH:mm:ss")) },
      yAxis: { type: "value" },
      series: [
        {
          type: "line",
          smooth: true,
          areaStyle: {},
          data: points.map((p) => p.value)
        }
      ]
    };
  }, [series]);

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card style={{ borderRadius: 12 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col flex="auto">
            <Typography.Title level={5} style={{ margin: 0 }}>
              指标趋势
            </Typography.Title>
            <Typography.Text type="secondary">数据每 10 秒自动刷新一次。</Typography.Text>
          </Col>
          <Col>
            <Space wrap>
              <Select
                style={{ width: 240 }}
                value={nodeId ?? undefined}
                placeholder="请选择节点"
                options={nodes.map((n) => ({ label: `${n.hostname}（${n.ip}）`, value: n.id }))}
                onChange={setNodeId}
              />
              <Select style={{ width: 160 }} value={metricType} options={metricOptions} onChange={setMetricType} />
              <DatePicker.RangePicker
                showTime
                value={range}
                onChange={(v) => {
                  if (v && v[0] && v[1]) setRange([v[0], v[1]]);
                }}
              />
            </Space>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card style={{ borderRadius: 12 }}>
            <ReactECharts option={option} style={{ height: 380 }} notMerge />
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
