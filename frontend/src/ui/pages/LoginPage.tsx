import { Button, Card, Form, Input, Typography, message } from "antd";
import React, { useState } from "react";

import { login } from "../../api/client";

export function LoginPage({ onLoginSuccess }: { onLoginSuccess: () => void }) {
  const [loading, setLoading] = useState(false);

  async function onFinish(values: { username: string; password: string }) {
    setLoading(true);
    try {
      const token = await login(values.username, values.password);
      localStorage.setItem("token", token);
      message.success("登录成功");
      onLoginSuccess();
      window.location.href = "/";
    } catch (e: any) {
      message.error(e?.response?.data?.detail ?? "登录失败，请检查用户名或密码");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <Card style={{ width: 420, borderRadius: 12 }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          登录
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          使用管理员账号登录后可管理节点、阈值与用户。
        </Typography.Paragraph>
        <Form layout="vertical" onFinish={onFinish} initialValues={{ username: "admin", password: "123456" }}>
          <Form.Item label="用户名" name="username" rules={[{ required: true, message: "请输入用户名" }]}>
            <Input placeholder="请输入用户名" autoFocus />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            登录
          </Button>
        </Form>
      </Card>
    </div>
  );
}
