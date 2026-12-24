# AutoCTF Evaluation & Measurement Guide

All metrics are measured programmatically by scripts and saved under `reports/` (never fabricated or estimated).

| Metric | Script | Output File |
|---|---|---|
| Template release pass rate (50 seeds x difficulty) | `scripts/release_test.py all` | `reports/release_<template>.json` |
| Catalogue active coverage | `scripts/catalogue_status.py` | Console summary (`Active templates: X / 13`) |
| Ablation (A vs B vs C: validity, repair, fallback, diversity, score) | `scripts/ablation.py` | `reports/ablation.json`, `reports/ablation.md` |
| Instance startup latency & cleanup success | `scripts/loadtest.py <N> <M>` | `reports/load.json` |
| Solve export & ML difficulty training | `scripts/export_solves.py`, `scripts/train_difficulty.py` | `reports/solves_export.csv` |
