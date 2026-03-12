import logging
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import configure_logging
from app.deps import get_current_user, get_db, require_admin
from app.models import Alert, AlertStatus, Metric, MetricType, Node, NodeStatus, Threshold, User
from app.schemas import (
    AlertActionResponse,
    AlertOut,
    IngestMetricsRequest,
    LoginRequest,
    MetricOut,
    MetricSeriesResponse,
    NodeCreate,
    NodeOut,
    NodeUpdate,
    ThresholdCreate,
    ThresholdOut,
    ThresholdUpdate,
    TokenResponse,
    UserCreate,
    UserOut,
    UserUpdate,
)
from app.security import create_access_token, hash_password, verify_password
from app.services.alerts import maybe_create_alert_for_threshold


configure_logging()
logger = logging.getLogger(__name__)

app = FastAPI(title="集群性能监控与预警平台", version="1.0.0")

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/auth/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username).one_or_none()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误")

    token = create_access_token(subject=user.username)
    return TokenResponse(access_token=token)


@app.get("/auth/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@app.get("/nodes", response_model=list[NodeOut])
def list_nodes(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Node).order_by(Node.id.asc()).all()


@app.post("/nodes", response_model=NodeOut)
def create_node(body: NodeCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    node = Node(hostname=body.hostname, ip=body.ip, os=body.os, status=body.status)
    db.add(node)
    db.commit()
    db.refresh(node)
    return node


@app.put("/nodes/{node_id}", response_model=NodeOut)
def update_node(node_id: int, body: NodeUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    node = db.query(Node).filter(Node.id == node_id).one_or_none()
    if node is None:
        raise HTTPException(status_code=404, detail="节点不存在")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(node, field, value)
    db.commit()
    db.refresh(node)
    return node


@app.delete("/nodes/{node_id}")
def delete_node(node_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    node = db.query(Node).filter(Node.id == node_id).one_or_none()
    if node is None:
        raise HTTPException(status_code=404, detail="节点不存在")
    db.query(Metric).filter(Metric.node_id == node_id).delete()
    db.query(Alert).filter(Alert.node_id == node_id).delete()
    db.query(Threshold).filter(Threshold.node_id == node_id).delete()
    db.delete(node)
    db.commit()
    return {"message": "删除成功"}


@app.post("/ingest/metrics")
def ingest_metrics(body: IngestMetricsRequest, db: Session = Depends(get_db)):
    node = (
        db.query(Node)
        .filter(Node.hostname == body.node.hostname, Node.ip == body.node.ip)
        .one_or_none()
    )
    if node is None:
        node = Node(hostname=body.node.hostname, ip=body.node.ip, os=body.node.os, status=NodeStatus.active)
        db.add(node)
        db.commit()
        db.refresh(node)

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    created_metrics: list[Metric] = []
    for m in body.metrics:
        ts = (m.timestamp or now).replace(tzinfo=None)
        metric = Metric(
            node_id=node.id,
            metric_type=m.metric_type,
            value=m.value,
            timestamp=ts,
            unit=m.unit,
        )
        db.add(metric)
        created_metrics.append(metric)

    db.flush()

    for metric in created_metrics:
        metric_type = metric.metric_type.value
        thresholds = (
            db.query(Threshold)
            .filter(
                Threshold.is_active.is_(True),
                Threshold.metric_type == metric_type,
            )
            .all()
        )
        for threshold in thresholds:
            maybe_create_alert_for_threshold(
                db=db,
                node_id=metric.node_id,
                metric_type=metric_type,
                current_value=float(metric.value),
                threshold=threshold,
                now=metric.timestamp,
            )

    db.commit()
    return {"message": "接收成功", "node_id": node.id, "count": len(created_metrics)}


@app.get("/metrics/raw", response_model=list[MetricOut])
def list_metrics_raw(
    node_id: int = Query(..., ge=1),
    metric_type: MetricType = Query(...),
    from_ts: datetime | None = Query(default=None),
    to_ts: datetime | None = Query(default=None),
    limit: int = Query(default=2000, ge=1, le=5000),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(Metric).filter(Metric.node_id == node_id, Metric.metric_type == metric_type)
    if from_ts:
        q = q.filter(Metric.timestamp >= from_ts.replace(tzinfo=None))
    if to_ts:
        q = q.filter(Metric.timestamp <= to_ts.replace(tzinfo=None))
    return q.order_by(Metric.timestamp.desc()).limit(limit).all()[::-1]


@app.get("/metrics/series", response_model=MetricSeriesResponse)
def get_metric_series(
    node_id: int = Query(..., ge=1),
    metric_type: MetricType = Query(...),
    from_ts: datetime | None = Query(default=None),
    to_ts: datetime | None = Query(default=None),
    max_points: int = Query(default=300, ge=50, le=2000),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(Metric).filter(Metric.node_id == node_id, Metric.metric_type == metric_type)
    if from_ts:
        q = q.filter(Metric.timestamp >= from_ts.replace(tzinfo=None))
    if to_ts:
        q = q.filter(Metric.timestamp <= to_ts.replace(tzinfo=None))
    rows = q.order_by(Metric.timestamp.asc()).limit(10000).all()

    if not rows:
        return {"node_id": node_id, "metric_type": metric_type, "unit": None, "points": []}

    if len(rows) <= max_points:
        points = [{"timestamp": r.timestamp, "value": float(r.value)} for r in rows]
        return {"node_id": node_id, "metric_type": metric_type, "unit": rows[-1].unit, "points": points}

    step = max(1, len(rows) // max_points)
    sampled = rows[::step]
    points = [{"timestamp": r.timestamp, "value": float(r.value)} for r in sampled]
    return {"node_id": node_id, "metric_type": metric_type, "unit": sampled[-1].unit, "points": points}


@app.get("/thresholds", response_model=list[ThresholdOut])
def list_thresholds(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Threshold).order_by(Threshold.id.desc()).all()


@app.post("/thresholds", response_model=ThresholdOut)
def create_threshold(body: ThresholdCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    th = Threshold(**body.model_dump())
    db.add(th)
    db.commit()
    db.refresh(th)
    return th


@app.put("/thresholds/{threshold_id}", response_model=ThresholdOut)
def update_threshold(
    threshold_id: int,
    body: ThresholdUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    th = db.query(Threshold).filter(Threshold.id == threshold_id).one_or_none()
    if th is None:
        raise HTTPException(status_code=404, detail="阈值不存在")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(th, field, value)
    db.commit()
    db.refresh(th)
    return th


@app.delete("/thresholds/{threshold_id}")
def delete_threshold(threshold_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    th = db.query(Threshold).filter(Threshold.id == threshold_id).one_or_none()
    if th is None:
        raise HTTPException(status_code=404, detail="阈值不存在")
    db.query(Alert).filter(Alert.threshold_id == threshold_id).delete()
    db.delete(th)
    db.commit()
    return {"message": "删除成功"}


@app.get("/alerts", response_model=list[AlertOut])
def list_alerts(
    status_filter: AlertStatus | None = Query(default=None, alias="status"),
    node_id: int | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(Alert)
    if status_filter:
        q = q.filter(Alert.status == status_filter)
    if node_id:
        q = q.filter(Alert.node_id == node_id)
    return q.order_by(Alert.alert_time.desc()).limit(limit).all()


@app.post("/alerts/{alert_id}/ack", response_model=AlertActionResponse)
def acknowledge_alert(alert_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    alert = db.query(Alert).filter(Alert.id == alert_id).one_or_none()
    if alert is None:
        raise HTTPException(status_code=404, detail="告警不存在")
    alert.status = AlertStatus.acknowledged
    alert.acknowledged_time = datetime.utcnow()
    db.commit()
    return {"id": alert.id, "status": alert.status}


@app.post("/alerts/{alert_id}/resolve", response_model=AlertActionResponse)
def resolve_alert(alert_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    alert = db.query(Alert).filter(Alert.id == alert_id).one_or_none()
    if alert is None:
        raise HTTPException(status_code=404, detail="告警不存在")
    alert.status = AlertStatus.resolved
    alert.resolved_time = datetime.utcnow()
    db.commit()
    return {"id": alert.id, "status": alert.status}


@app.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return db.query(User).order_by(User.id.asc()).all()


@app.post("/users", response_model=UserOut)
def create_user(body: UserCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    exists = db.query(User).filter(User.username == body.username).one_or_none()
    if exists is not None:
        raise HTTPException(status_code=400, detail="用户名已存在")
    user = User(
        username=body.username,
        password_hash=hash_password(body.password),
        role=body.role,
        email=body.email,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, body: UserUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    data = body.model_dump(exclude_unset=True)
    if "password" in data and data["password"]:
        user.password_hash = hash_password(data.pop("password"))
    for field, value in data.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@app.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    if user.username == "admin":
        raise HTTPException(status_code=400, detail="不允许删除默认管理员账号")
    db.delete(user)
    db.commit()
    return {"message": "删除成功"}
