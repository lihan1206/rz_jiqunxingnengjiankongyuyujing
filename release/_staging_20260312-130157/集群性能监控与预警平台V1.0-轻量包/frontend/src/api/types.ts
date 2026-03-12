export type UserRole = "admin" | "user";

export type User = {
  id: number;
  username: string;
  role: UserRole;
  email?: string | null;
  created_at: string;
};

export type NodeStatus = "active" | "inactive" | "error";

export type Node = {
  id: number;
  hostname: string;
  ip: string;
  os?: string | null;
  status: NodeStatus;
  created_at: string;
  updated_at: string;
};

export type MetricType = "cpu" | "memory" | "disk" | "network" | "process";

export type SeriesPoint = { timestamp: string; value: number };

export type MetricSeries = {
  node_id: number;
  metric_type: MetricType;
  unit?: string | null;
  points: SeriesPoint[];
};

export type Operator = ">" | "<" | ">=" | "<=";
export type AlertLevel = "warning" | "critical";

export type Threshold = {
  id: number;
  metric_type: string;
  node_id?: number | null;
  threshold_value: number;
  operator: Operator;
  alert_level: AlertLevel;
  description?: string | null;
  is_active: boolean;
  duration_seconds: number;
  cooldown_seconds: number;
  created_at: string;
  updated_at: string;
};

export type AlertStatus = "pending" | "resolved" | "acknowledged";

export type Alert = {
  id: number;
  node_id: number;
  metric_type?: string | null;
  threshold_id?: number | null;
  alert_message?: string | null;
  alert_time: string;
  status: AlertStatus;
  resolved_time?: string | null;
  acknowledged_time?: string | null;
};
