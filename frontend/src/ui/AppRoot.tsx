import { App, Spin } from "antd";
import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { ErrorBoundary } from "./ErrorBoundary";
import { LoginPage } from "./pages/LoginPage";
import { Shell } from "./Shell";
import { useAuth } from "./useAuth";

export function AppRoot() {
  const auth = useAuth();

  if (auth.loading) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Spin tip="加载中..." size="large" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <App>
        <Routes>
          <Route path="/login" element={<LoginPage onLoginSuccess={auth.refresh} />} />
          <Route
            path="/*"
            element={auth.me ? <Shell me={auth.me} isAdmin={auth.isAdmin} /> : <Navigate to="/login" replace />}
          />
        </Routes>
      </App>
    </ErrorBoundary>
  );
}
