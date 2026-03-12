import logging
import time

from sqlalchemy.exc import OperationalError

from app.core.config import settings
from app.core.logging import configure_logging
from app.db import SessionLocal, engine
from app.models import AlertLevel, Base, MetricType, Node, Operator, Threshold, User, UserRole
from app.security import hash_password


configure_logging()
logger = logging.getLogger(__name__)


def _wait_for_db(max_wait_seconds: int = 90) -> None:
    start = time.time()
    while True:
        try:
            with engine.connect() as conn:
                conn.exec_driver_sql("SELECT 1")
            return
        except OperationalError as e:
            if time.time() - start > max_wait_seconds:
                raise e
            logger.info("等待数据库就绪中...")
            time.sleep(2)


def main() -> None:
    _wait_for_db()
    Base.metadata.create_all(bind=engine)

    if not settings.seed_demo_data:
        logger.info("已关闭演示数据初始化：SEED_DEMO_DATA=false")
        return

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").one_or_none()
        if admin is None:
            admin = User(
                username="admin",
                password_hash=hash_password("123456"),
                role=UserRole.admin,
                email=None,
            )
            db.add(admin)
            db.commit()
            logger.info("已创建默认管理员账号：admin / 123456")

        node1 = db.query(Node).filter(Node.hostname == "node-1").one_or_none()
        if node1 is None:
            node1 = Node(hostname="node-1", ip="10.0.0.1", os="linux", status="active")
            db.add(node1)
        node2 = db.query(Node).filter(Node.hostname == "node-2").one_or_none()
        if node2 is None:
            node2 = Node(hostname="node-2", ip="10.0.0.2", os="linux", status="active")
            db.add(node2)
        db.commit()

        existing = db.query(Threshold).count()
        if existing == 0:
            demo_thresholds = [
                Threshold(
                    metric_type=MetricType.cpu.value,
                    node_id=None,
                    threshold_value=90,
                    operator=Operator.gte,
                    alert_level=AlertLevel.warning,
                    description="CPU 使用率持续偏高",
                    duration_seconds=120,
                    cooldown_seconds=300,
                    is_active=True,
                ),
                Threshold(
                    metric_type=MetricType.memory.value,
                    node_id=None,
                    threshold_value=90,
                    operator=Operator.gte,
                    alert_level=AlertLevel.warning,
                    description="内存使用率持续偏高",
                    duration_seconds=120,
                    cooldown_seconds=300,
                    is_active=True,
                ),
                Threshold(
                    metric_type=MetricType.disk.value,
                    node_id=None,
                    threshold_value=85,
                    operator=Operator.gte,
                    alert_level=AlertLevel.critical,
                    description="磁盘使用率过高",
                    duration_seconds=0,
                    cooldown_seconds=600,
                    is_active=True,
                ),
            ]
            db.add_all(demo_thresholds)
            db.commit()
            logger.info("已写入演示阈值配置")

        logger.info("初始化完成")
    finally:
        db.close()


if __name__ == "__main__":
    main()
