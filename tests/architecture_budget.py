# -*- coding: utf-8 -*-
"""Single source of truth for structural line budgets.

Guard tests (tests/test_architecture_limits.py, tests/test_module_contract.py)
import these values instead of defining their own copies. Budgets only go
down over time; raising them requires an explicit architecture decision.
"""

BRIDGE_MAX_LINES = 650
APP_MAX_LINES = 4318  # E335: lower after moving limits + tag-pill entry; only lower, never raise
WORKSPACE_CONTRACT_MAX_LINES = 1200
