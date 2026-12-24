.PHONY: test migrate release demo catalogue ablation loadtest lint

PYTHON ?= python

test:
	$(PYTHON) -m pytest

migrate:
	$(PYTHON) -m alembic -c backend/alembic.ini upgrade head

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
