import pytest
import yaml
from pathlib import Path

def test_ci_workflow_has_setup_python():
    # Arrange
    workflow_path = Path(".github/workflows/ci.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "smoke" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["smoke"]
    steps = workflow["jobs"]["smoke"]["steps"]
    assert any(step.get("uses") == "actions/setup-python@v5" for step in steps)

def test_ci_workflow_has_node_setup():
    # Arrange
    workflow_path = Path(".github/workflows/ci.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "build" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["build"]
    steps = workflow["jobs"]["build"]["steps"]
    assert any(step.get("uses") == "actions/setup-node@v4" for step in steps)
