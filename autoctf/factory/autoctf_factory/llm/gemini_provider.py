"""Google Gemini LLM provider with rate-limit retry and strict secret safety."""

from __future__ import annotations

import os
import time
from typing import Any

from .base import LLMResponse, LLMUnavailableError


class GeminiProvider:
    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        max_retries: int = 3,
    ) -> None:
        self.api_key = api_key or os.environ.get("GEMINI_API_KEY", "")
        self.name = "gemini"
        self.model = model or os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
        self.max_retries = max_retries

    def generate_json(
        self,
        system: str,
        user: str,
        schema: dict[str, Any],
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
    ) -> LLMResponse:
        if not self.api_key:
            raise LLMUnavailableError("GEMINI_API_KEY is not configured")

        try:
            import google.generativeai as genai
        except ImportError as exc:
            raise LLMUnavailableError("google-generativeai package not installed") from exc

        genai.configure(api_key=self.api_key)
        model_client = genai.GenerativeModel(
            model_name=self.model,
            system_instruction=system,
            generation_config={
                "temperature": temperature,
                "max_output_tokens": max_tokens,
                "response_mime_type": "application/json",
            },
        )

        last_err: Exception | None = None
        for attempt in range(self.max_retries):
            start = time.monotonic()
            try:
                response = model_client.generate_content(user)
                latency_ms = int((time.monotonic() - start) * 1000)
                text = getattr(response, "text", "") or ""
                usage = getattr(response, "usage_metadata", None)
                return LLMResponse(
                    raw_text=text,
                    latency_ms=latency_ms,
                    prompt_tokens=int(getattr(usage, "prompt_token_count", 0) or 0),
                    completion_tokens=int(getattr(usage, "candidates_token_count", 0) or 0),
                    provider=self.name,
                    model=self.model,
                )
            except Exception as exc:
                last_err = exc
                time.sleep(min(2.0 ** attempt, 4.0))

        raise LLMUnavailableError(f"Gemini request failed after retries: {type(last_err).__name__}")
