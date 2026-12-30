import os
import pytest
from unittest.mock import patch

def test_ci_workflow_build_job():
    # Mock the GitHub Actions environment
    with patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
        # Run the build job and verify the exit code
        exit_code = os.system("npm run build")
        assert exit_code == 0

def test_ci_workflow_smoke_job():
    # Mock the GitHub Actions environment
    with patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
        # Run the smoke job and verify the exit code
        exit_code = os.system("python3 scripts/dividi_dataset.py")
        assert exit_code == 0
