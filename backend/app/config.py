from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    openai_api_key: str | None = None
    frontend_url: str = "http://localhost:3000"
    chroma_dir: str = "./storage/chroma"
    upload_dir: str = "./storage/uploads"
    embedding_model: str = "text-embedding-3-small"
    chat_model: str = "gpt-4o-mini"
    retrieval_k: int = 5
    score_threshold: float = 0.2

    def resolve_path(self, value: str) -> Path:
        path = Path(value)
        if path.is_absolute():
            return path
        return BACKEND_DIR / path

    @property
    def chroma_path(self) -> Path:
        return self.resolve_path(self.chroma_dir)

    @property
    def upload_path(self) -> Path:
        return self.resolve_path(self.upload_dir)


@lru_cache
def get_settings() -> Settings:
    return Settings()
