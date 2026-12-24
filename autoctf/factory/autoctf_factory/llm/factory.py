"""LLM provider factory."""

from __future__ import annotations

import os

from .base import LLMProvider
from .gemini_provider import GeminiProvider
from .mock_provider import MockLLM
from .ollama_provider import OllamaProvider


def get_llm_provider(provider_name: str | None = None) -> LLMProvider:
    selected = (provider_name or os.environ.get("LLM_PROVIDER", "mock")).strip().lower()
    if selected == "ollama":
        return OllamaProvider(
            base_url=os.environ.get("OLLAMA_URL", "http://localhost:11434"),
            model=os.environ.get("OLLAMA_MODEL", "llama3.1:8b"),
        )
    if selected == "gemini":
        return GeminiProvider(
            api_key=os.environ.get("GEMINI_API_KEY"),
            model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"),
        )
    return MockLLM(mode="good")
