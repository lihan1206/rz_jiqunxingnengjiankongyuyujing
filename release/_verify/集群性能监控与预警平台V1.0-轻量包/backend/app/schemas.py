from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models import AlertLevel, AlertStatus, MetricType, NodeStatus, Operator, UserRole


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=100)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: UserRole
    email: str | None = None
    created_at: datetime


class UserCreate(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=6, max_length=100)
    role: UserRole = UserRole.user
    email: str | None = None


class UserUpdate(BaseModel):
    password: str | None = Field(default=None, min_length=6, max_length=100)
    role: UserRole | None = None
    email: str | None = None


class NodeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hostname: str
    ip: str
    os: str | None = None
    status: NodeStatus
    created_at: datetime
    updated_at: datetime


class NodeCreate(BaseModel):
    hostname: str = Field(min_length=1, max_length=100)
    ip: str = Field(min_length=1, max_length=45)
    os: str | None = Field(default=None, max_length=50)
    status: NodeStatus = NodeStatus.active


class NodeUpdate(BaseModel):
    hostname: str | None = Field(default=None, min_length=1, max_length=100)
    ip: str | None = Field(default=None, min_length=1, max_length=45)
    os: str | None = Field(default=None, max_length=50)
    status: NodeStatus | None = None


class MetricIn(BaseModel):
    metric_type: MetricType
    value: float
    unit: str | None = Field(default=None, max_length=20)
    timestamp: datetime | None = None


class IngestNode(BaseModel):
    hostname: str = Field(min_length=1, max_length=100)
    ip: str = Field(min_length=1, max_length=45)
    os: str | None = Field(default=None, max_length=50)


class IngestMetricsRequest(BaseModel):
    node: IngestNode
    metrics: list[MetricIn] = Field(min_length=1)


class MetricOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    node_id: int
    metric_type: MetricType
    value: float
    timestamp: datetime
    unit: str | None = None


class SeriesPoint(BaseModel):
    timestamp: datetime
    value: float


class MetricSeriesResponse(BaseModel):
    node_id: int
    metric_type: MetricType
    unit: str | None = None
    points: list[SeriesPoint]


class ThresholdOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    metric_type: str
    node_id: int | None = None
    threshold_value: float
    operator: Operator
    alert_level: AlertLevel
    description: str | None = None
    is_active: bool
    duration_seconds: int
    cooldown_seconds: int
    created_at: datetime
    updated_at: datetime


class ThresholdCreate(BaseModel):
    metric_type: str = Field(min_length=1, max_length=50)
    node_id: int | None = None
    threshold_value: float
    operator: Operator
    alert_level: AlertLevel
    description: str | None = Field(default=None, max_length=200)
    is_active: bool = True
    duration_seconds: int = 0
    cooldown_seconds: int = 300


class ThresholdUpdate(BaseModel):
    metric_type: str | None = Field(default=None, min_length=1, max_length=50)
    node_id: int | None = None
    threshold_value: float | None = None
    operator: Operator | None = None
    alert_level: AlertLevel | None = None
    description: str | None = Field(default=None, max_length=200)
    is_active: bool | None = None
    duration_seconds: int | None = None
    cooldown_seconds: int | None = None


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    node_id: int
    metric_type: str | None = None
    threshold_id: int | None = None
    alert_message: str | None = None
    alert_time: datetime
    status: AlertStatus
    resolved_time: datetime | None = None
    acknowledged_time: datetime | None = None


class AlertActionResponse(BaseModel):
    id: int
    status: AlertStatus
