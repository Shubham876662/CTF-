# AutoCTF working prototype (two reference slices)

Requirements: Python 3.10+  ->  pip install flask jinja2 pyyaml requests pytest

1. Crypto slice (no Docker):
   python3 -m pytest crypto_slice/tests -q
   python3 crypto_slice/demo.py 7 hard
2. Web SQL injection slice (runs the generated Flask app locally):
   python3 tests/release_test.py 50      # 50 seeds x easy/medium/hard

Both use a mock LLM / fallback designer. A real Ollama or Gemini provider is not connected yet.
