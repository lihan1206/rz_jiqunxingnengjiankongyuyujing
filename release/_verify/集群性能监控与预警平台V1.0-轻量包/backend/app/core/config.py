import os


def _env(name: str, default: str) -> str:
    value = os.getenv(name)
    return default if value is None or value == "" else value


class Settings:
    db_host: str = _env("DB_HOST", "db")
    db_port: str = _env("DB_PORT", "3306")
    db_user: str = _env("DB_USER", "root")
    db_password: str = _env("DB_PASSWORD", "root")
    db_name: str = _env("DB_NAME", "monitor")

    jwt_secret: str = _env("JWT_SECRET", "请在生产环境中修改此密钥")
    jwt_algorithm: str = _env("JWT_ALGORITHM", "HS256")
    jwt_expire_minutes: int = int(_env("JWT_EXPIRE_MINUTES", "720"))

    cors_origins: str = _env("CORS_ORIGINS", "")

    seed_demo_data: bool = _env("SEED_DEMO_DATA", "true").lower() in ("1", "true", "yes")
    log_level: str = _env("LOG_LEVEL", "INFO")

    @property
    def sqlalchemy_url(self) -> str:
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}?charset=utf8mb4"
        )


settings = Settings()
