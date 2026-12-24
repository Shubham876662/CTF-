.PHONY: test release demo catalogue ablation loadtest lint

PYTHON ?= .venv/Scripts/python.exe

test:
	$(PYTHON) -m pytest

release:
	$(PYTHON) scripts/release_test.py $(T)

catalogue:
	$(PYTHON) scripts/catalogue_status.py

ablation:
	$(PYTHON) scripts/ablation.py

loadtest:
	$(PYTHON) scripts/loadtest.py

demo:
	$(PYTHON) scripts/seed_demo.py

lint:
	$(PYTHON) -m ruff check backend factory runner scripts
