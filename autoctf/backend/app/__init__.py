"""AutoCTF Backend Control Plane package."""

from __future__ import annotations

import sys
from pathlib import Path

FACTORY_ROOT = Path(__file__).resolve().parents[2] / "factory"
if str(FACTORY_ROOT) not in sys.path:
    sys.path.insert(0, str(FACTORY_ROOT))
