import { http } from "./http";
import type { Alert, MetricSeries, Node, Threshold, User } from "./types";

export async function login(username: string, password: string): Promise<string> {
  const { data } = await http.post<{ access_token: string }>("/auth/login", { username, password });
  return data.access_token;
}

export async function getMe(): Promise<User> {
  const { data } = await http.get<User>("/auth/me");
  return data;
}

export async function listNodes(): Promise<Node[]> {
  const { data } = await http.get<Node[]>("/nodes");
  return data;
}

export async function createNode(payload: Partial<Node>): Promise<Node> {
  const { data } = await http.post<Node>("/nodes", payload);
  return data;
}

export async function updateNode(id: number, payload: Partial<Node>): Promise<Node> {
  const { data } = await http.put<Node>(`/nodes/${id}`, payload);
  return data;
}

export async function deleteNode(id: number): Promise<void> {
  await http.delete(`/nodes/${id}`);
}

export async function getMetricSeries(params: {
  node_id: number;
  metric_type: string;
  from_ts?: string;
  to_ts?: string;
}): Promise<MetricSeries> {
  const { data } = await http.get<MetricSeries>("/metrics/series", { params });
  return data;
}

export async function listThresholds(): Promise<Threshold[]> {
  const { data } = await http.get<Threshold[]>("/thresholds");
  return data;
}

export async function createThreshold(payload: Partial<Threshold>): Promise<Threshold> {
  const { data } = await http.post<Threshold>("/thresholds", payload);
  return data;
}

export async function updateThreshold(id: number, payload: Partial<Threshold>): Promise<Threshold> {
  const { data } = await http.put<Threshold>(`/thresholds/${id}`, payload);
  return data;
}

export async function deleteThreshold(id: number): Promise<void> {
  await http.delete(`/thresholds/${id}`);
}

export async function listAlerts(params?: { status?: string; node_id?: number }): Promise<Alert[]> {
  const { data } = await http.get<Alert[]>("/alerts", { params });
  return data;
}

export async function ackAlert(id: number): Promise<void> {
  await http.post(`/alerts/${id}/ack`);
}

export async function resolveAlert(id: number): Promise<void> {
  await http.post(`/alerts/${id}/resolve`);
}

export async function listUsers(): Promise<User[]> {
  const { data } = await http.get<User[]>("/users");
  return data;
}

export async function createUser(payload: { username: string; password: string; role: string; email?: string }): Promise<User> {
  const { data } = await http.post<User>("/users", payload);
  return data;
}

export async function updateUser(id: number, payload: { password?: string; role?: string; email?: string | null }): Promise<User> {
  const { data } = await http.put<User>(`/users/${id}`, payload);
  return data;
}

export async function deleteUser(id: number): Promise<void> {
  await http.delete(`/users/${id}`);
}
