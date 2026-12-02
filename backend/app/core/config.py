import os

from dotenv import load_dotenv

load_dotenv()


class Settings:
    def __init__(self) -> None:
        self.database_url: str = os.getenv("DATABASE_URL", "")
        if not self.database_url:
            raise RuntimeError("DATABASE_URL is not set; copy backend/.env.example to backend/.env")
        self.cors_origins: list[str] = [
            origin.strip()
            for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
            if origin.strip()
        ]
        self.firebase_credentials: str = os.getenv("FIREBASE_CREDENTIALS", "")
        self.firebase_project_id: str = os.getenv("FIREBASE_PROJECT_ID", "")
        self.assigner_loop_enabled: bool = os.getenv("ASSIGNER_LOOP_ENABLED", "false").lower() in ("1", "true", "yes")
        self.assigner_interval_seconds: float = float(os.getenv("ASSIGNER_INTERVAL_SECONDS", "2"))
        self.assigner_algorithm: str = os.getenv("ASSIGNER_ALGORITHM", "greedy_v1")
        self.warehouse_width: int = int(os.getenv("WAREHOUSE_WIDTH", "10"))
        self.warehouse_height: int = int(os.getenv("WAREHOUSE_HEIGHT", "10"))


settings = Settings()
