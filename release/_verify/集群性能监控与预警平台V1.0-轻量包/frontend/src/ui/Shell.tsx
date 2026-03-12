import { AlertOutlined, DashboardOutlined, SettingOutlined, TeamOutlined } from "@ant-design/icons";
import { Layout, Menu, Typography } from "antd";
import React from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";

import type { User } from "../api/types";
import { AlertsPage } from "./pages/AlertsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { NodesPage } from "./pages/NodesPage";
import { ThresholdsPage } from "./pages/ThresholdsPage";
import { UsersPage } from "./pages/UsersPage";

const { Header, Sider, Content } = Layout;

export function Shell({ me, isAdmin }: { me: User; isAdmin: boolean }) {
  const location = useLocation();
  const selected = location.pathname === "/" ? "/dashboard" : location.pathname;

  const items = [
    { key: "/dashboard", icon: <DashboardOutlined />, label: <Link to="/dashboard">仪表盘</Link> },
    { key: "/alerts", icon: <AlertOutlined />, label: <Link to="/alerts">告警</Link> },
    { key: "/nodes", icon: <SettingOutlined />, label: <Link to="/nodes">节点管理</Link> },
    { key: "/thresholds", icon: <SettingOutlined />, label: <Link to="/thresholds">阈值配置</Link> },
    ...(isAdmin ? [{ key: "/users", icon: <TeamOutlined />, label: <Link to="/users">用户管理</Link> }] : [])
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider breakpoint="lg" collapsedWidth="0">
        <div style={{ padding: 16, color: "#fff" }}>
          <Typography.Title level={5} style={{ color: "#fff", margin: 0 }}>
            集群性能监控与预警平台
          </Typography.Title>
          <div style={{ opacity: 0.8, marginTop: 4, fontSize: 12 }}>当前用户：{me.username}</div>
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[selected]} items={items} />
      </Sider>
      <Layout>
        <Header style={{ background: "#fff", padding: "0 16px" }}>
          <Typography.Text strong>集群性能监控与预警平台</Typography.Text>
          <span style={{ float: "right" }}>
            <a
              onClick={() => {
                localStorage.removeItem("token");
                window.location.href = "/login";
              }}
            >
              退出登录
            </a>
          </span>
        </Header>
        <Content style={{ margin: 16 }}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/nodes" element={<NodesPage isAdmin={isAdmin} />} />
            <Route path="/thresholds" element={<ThresholdsPage isAdmin={isAdmin} />} />
            {isAdmin && <Route path="/users" element={<UsersPage />} />}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}
