import asyncio
import logging
import os
import time
from datetime import datetime, timezone

import httpx
import psutil


def _env(name: str, default: str) -> str:
    value = os.getenv(name)
    return default if value is None or value == "" else value


BACKEND_BASE_URL = _env("BACKEND_BASE_URL", "http://backend:8000")
NODE_HOSTNAME = _env("NODE_HOSTNAME", "node-1")
NODE_IP = _env("NODE_IP", "127.0.0.1")
NODE_OS = _env("NODE_OS", "linux")
INTERVAL_SECONDS = int(_env("INTERVAL_SECONDS", "10"))


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("agent")


def _utc_now_naive_iso() -> str:
    return datetime.now(timezone.utc).replace(tzinfo=None).isoformat()


async def main() -> None:
    logger.info("采集端启动：节点=%s(%s)，后端=%s", NODE_HOSTNAME, NODE_IP, BACKEND_BASE_URL)

    last_net = psutil.net_io_counters()
    last_net_time = time.time()

    async with httpx.AsyncClient(timeout=10.0) as client:
        while True:
            try:
                cpu_percent = float(psutil.cpu_percent(interval=None))
                mem = psutil.virtual_memory()
                disk = psutil.disk_usage("/")

                now_time = time.time()
                net = psutil.net_io_counters()
                delta_seconds = max(1e-3, now_time - last_net_time)
                delta_bytes = (net.bytes_sent + net.bytes_recv) - (last_net.bytes_sent + last_net.bytes_recv)
                net_bytes_per_sec = float(delta_bytes / delta_seconds)
                last_net, last_net_time = net, now_time

                process_count = float(len(psutil.pids()))

                ts = _utc_now_naive_iso()
                payload = {
                    "node": {"hostname": NODE_HOSTNAME, "ip": NODE_IP, "os": NODE_OS},
                    "metrics": [
                        {"metric_type": "cpu", "value": cpu_percent, "unit": "%", "timestamp": ts},
                        {"metric_type": "memory", "value": float(mem.percent), "unit": "%", "timestamp": ts},
                        {"metric_type": "disk", "value": float(disk.percent), "unit": "%", "timestamp": ts},
                        {"metric_type": "network", "value": net_bytes_per_sec, "unit": "B/s", "timestamp": ts},
                        {"metric_type": "process", "value": process_count, "unit": "个", "timestamp": ts},
                    ],
                }

                resp = await client.post(f"{BACKEND_BASE_URL}/ingest/metrics", json=payload)
                if resp.status_code >= 300:
                    logger.warning("上报失败：%s %s", resp.status_code, resp.text)
                else:
                    data = resp.json()
                    logger.info("上报成功：node_id=%s count=%s", data.get("node_id"), data.get("count"))
            except Exception as e:
                logger.exception("采集或上报异常：%s", e)

            await asyncio.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    asyncio.run(main())
