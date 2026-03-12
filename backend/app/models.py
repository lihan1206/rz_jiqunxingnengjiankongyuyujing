import enum
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class NodeStatus(str, enum.Enum):
    active = "active"
    inactive = "inactive"
    error = "error"


class MetricType(str, enum.Enum):
    cpu = "cpu"
    memory = "memory"
    disk = "disk"
    network = "network"
    process = "process"


class AlertLevel(str, enum.Enum):
    warning = "warning"
    critical = "critical"


class Operator(str, enum.Enum):
    gt = ">"
    lt = "<"
    gte = ">="
    lte = "<="


class AlertStatus(str, enum.Enum):
    pending = "pending"
    resolved = "resolved"
    acknowledged = "acknowledged"


class Node(Base):
    __tablename__ = "nodes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    hostname: Mapped[str] = mapped_column(String(100), nullable=False)
    ip: Mapped[str] = mapped_column(String(45), nullable=False)
    os: Mapped[str | None] = mapped_column(String(50))
    status: Mapped[NodeStatus] = mapped_column(Enum(NodeStatus), default=NodeStatus.active)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    metrics: Mapped[list["Metric"]] = relationship(back_populates="node")
    alerts: Mapped[list["Alert"]] = relationship(back_populates="node")


class Metric(Base):
    __tablename__ = "metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[int] = mapped_column(ForeignKey("nodes.id"), nullable=False, index=True)
    metric_type: Mapped[MetricType] = mapped_column(Enum(MetricType), nullable=False, index=True)
    value: Mapped[float] = mapped_column(nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    unit: Mapped[str | None] = mapped_column(String(20))

    node: Mapped["Node"] = relationship(back_populates="metrics")


class Threshold(Base):
    __tablename__ = "thresholds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    metric_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    node_id: Mapped[int | None] = mapped_column(ForeignKey("nodes.id"), nullable=True, index=True)
    threshold_value: Mapped[float] = mapped_column(nullable=False)
    operator: Mapped[Operator] = mapped_column(Enum(Operator), nullable=False)
    alert_level: Mapped[AlertLevel] = mapped_column(Enum(AlertLevel), nullable=False)
    description: Mapped[str | None] = mapped_column(String(200))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    cooldown_seconds: Mapped[int] = mapped_column(Integer, default=300)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[int] = mapped_column(ForeignKey("nodes.id"), nullable=False, index=True)
    metric_type: Mapped[str | None] = mapped_column(String(50), index=True)
    threshold_id: Mapped[int | None] = mapped_column(ForeignKey("thresholds.id"))
    alert_message: Mapped[str | None] = mapped_column(Text)
    alert_time: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    status: Mapped[AlertStatus] = mapped_column(Enum(AlertStatus), default=AlertStatus.pending, index=True)
    resolved_time: Mapped[datetime | None] = mapped_column(DateTime)
    acknowledged_time: Mapped[datetime | None] = mapped_column(DateTime)

    node: Mapped["Node"] = relationship(back_populates="alerts")


class UserRole(str, enum.Enum):
    admin = "admin"
    user = "user"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), default=UserRole.user)
    email: Mapped[str | None] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
