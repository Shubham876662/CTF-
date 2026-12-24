"""LLM Provider protocol, metrics, and error classes."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


class LLMUnavailableError(RuntimeError):
    """Raised when an LLM provider is unreachable, times out, or lacks credentials."""


@dataclass
class LLMResponse:
    raw_text: str
    latency_ms: int
    prompt_tokens: int = 0
    completion_tokens: int = 0
    provider: str = "unknown"
    model: str = "unknown"


class LLMProvider(Protocol):
    name: str
    model: str

    def generate_json(
        self,
        system: str,
        user: str,
        schema: dict[str, Any],
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
    ) -> LLMResponse:
        ...
