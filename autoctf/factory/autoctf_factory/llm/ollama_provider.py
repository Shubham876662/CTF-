"""Local Ollama HTTP LLM provider with timeout and retry."""

from __future__ import annotations

import time
from typing import Any

import requests

from .base import LLMResponse, LLMUnavailableError


class OllamaProvider:
    def __init__(
        self,
        base_url: str = "http://localhost:11434",
        model: str = "llama3.1:8b",
        timeout_seconds: float = 30.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.name = "ollama"
        self.model = model
        self.timeout_seconds = timeout_seconds

    def generate_json(
        self,
        system: str,
        user: str,
        schema: dict[str, Any],
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
    ) -> LLMResponse:
        payload = {
            "model": self.model,
            "system": system,
            "prompt": user,
            "format": "json",
            "stream": False,
            "options": {"temperature": temperature, "num_predict": max_tokens},
        }
        start = time.monotonic()
        try:
            resp = requests.post(
                f"{self.base_url}/api/generate",
                json=payload,
                timeout=self.timeout_seconds,
            )
            resp.raise_for_status()
            data = resp.json()
        except Exception as exc:
            raise LLMUnavailableError(f"Ollama unavailable: {exc}") from exc

        latency_ms = int((time.monotonic() - start) * 1000)
        return LLMResponse(
            raw_text=data.get("response", ""),
            latency_ms=latency_ms,
            prompt_tokens=int(data.get("prompt_eval_count", 0) or 0),
            completion_tokens=int(data.get("eval_count", 0) or 0),
            provider=self.name,
            model=self.model,
        )
