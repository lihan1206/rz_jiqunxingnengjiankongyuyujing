from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Alert, AlertStatus, Metric, Operator, Threshold


def _compare(op: Operator, value: float, threshold: float) -> bool:
    if op == Operator.gt:
        return value > threshold
    if op == Operator.gte:
        return value >= threshold
    if op == Operator.lt:
        return value < threshold
    if op == Operator.lte:
        return value <= threshold
    return False


def _duration_satisfied(
    db: Session,
    node_id: int,
    metric_type: str,
    threshold: Threshold,
    now: datetime,
) -> bool:
    if threshold.duration_seconds <= 0:
        return True

    since = now - timedelta(seconds=threshold.duration_seconds)
    count, min_value, max_value = (
        db.query(func.count(Metric.id), func.min(Metric.value), func.max(Metric.value))
        .filter(
            Metric.node_id == node_id,
            Metric.metric_type == metric_type,
            Metric.timestamp >= since,
            Metric.timestamp <= now,
        )
        .one()
    )

    if not count or count < 2 or min_value is None or max_value is None:
        return False

    if threshold.operator in (Operator.gt, Operator.gte):
        return _compare(threshold.operator, float(min_value), threshold.threshold_value)
    if threshold.operator in (Operator.lt, Operator.lte):
        return _compare(threshold.operator, float(max_value), threshold.threshold_value)
    return False


def maybe_create_alert_for_threshold(
    db: Session,
    node_id: int,
    metric_type: str,
    current_value: float,
    threshold: Threshold,
    now: datetime,
) -> Alert | None:
    if not threshold.is_active:
        return None

    if threshold.node_id is not None and threshold.node_id != node_id:
        return None

    if threshold.metric_type != metric_type:
        return None

    if not _compare(threshold.operator, current_value, threshold.threshold_value):
        return None

    if not _duration_satisfied(db, node_id=node_id, metric_type=metric_type, threshold=threshold, now=now):
        return None

    existing_pending = (
        db.query(Alert)
        .filter(
            Alert.node_id == node_id,
            Alert.threshold_id == threshold.id,
            Alert.status == AlertStatus.pending,
        )
        .order_by(Alert.alert_time.desc())
        .first()
    )
    if existing_pending is not None:
        return None

    latest_any = (
        db.query(Alert)
        .filter(Alert.node_id == node_id, Alert.threshold_id == threshold.id)
        .order_by(Alert.alert_time.desc())
        .first()
    )
    if latest_any is not None and threshold.cooldown_seconds > 0:
        if (now - latest_any.alert_time).total_seconds() < threshold.cooldown_seconds:
            return None

    message = (
        f"触发阈值：{metric_type} {threshold.operator.value} {threshold.threshold_value}。"
        f"当前值：{current_value:.2f}。级别：{threshold.alert_level.value}。"
    )
    alert = Alert(
        node_id=node_id,
        metric_type=metric_type,
        threshold_id=threshold.id,
        alert_message=message,
        alert_time=now,
        status=AlertStatus.pending,
    )
    db.add(alert)
    return alert
