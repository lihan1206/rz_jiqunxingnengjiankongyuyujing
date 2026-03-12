import { Button, Result } from "antd";
import React from "react";

type Props = {
  children: React.ReactNode;
};

type State = {
  hasError: boolean;
};

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any) {
    // 仅用于开发定位，生产环境请接入日志系统
    // 这里不使用 console.log
    // eslint-disable-next-line no-unused-expressions
    error;
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <Result
            status="error"
            title="页面出现异常"
            subTitle="请刷新页面重试。如果问题持续出现，请联系管理员。"
            extra={
              <Button type="primary" onClick={() => window.location.reload()}>
                刷新页面
              </Button>
            }
          />
        </div>
      );
    }

    return this.props.children;
  }
}
