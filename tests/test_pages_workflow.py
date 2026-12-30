import pytest
import yaml
from pathlib import Path

def test_pages_workflow_has_checkout_v4():
    # Arrange
    workflow_path = Path(".github/workflows/pages.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "build" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["build"]
    steps = workflow["jobs"]["build"]["steps"]
    assert any(step.get("uses") == "actions/checkout@v4" for step in steps)

def test_pages_workflow_has_node_setup():
    # Arrange
    workflow_path = Path(".github/workflows/pages.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "build" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["build"]
    steps = workflow["jobs"]["build"]["steps"]
    assert any(step.get("uses") == "actions/setup-node@v4" for step in steps)

def test_pages_workflow_has_npm_ci():
    # Arrange
    workflow_path = Path(".github/workflows/pages.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "build" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["build"]
    steps = workflow["jobs"]["build"]["steps"]
    assert any(step.get("run") == "npm ci" for step in steps)

def test_pages_workflow_has_post_deploy_check():
    # Arrange
    workflow_path = Path(".github/workflows/pages.yml")

    # Act
    with open(workflow_path, 'r') as f:
        workflow = yaml.safe_load(f)

    # Assert
    assert "jobs" in workflow
    assert "post-deploy-check" in workflow["jobs"]
    assert "steps" in workflow["jobs"]["post-deploy-check"]
    steps = workflow["jobs"]["post-deploy-check"]["steps"]
    assert any(step.get("run") == "curl -f http://example.com/canonical" for step in steps)
    assert any(step.get("run") == "curl -f http://example.com/robots.txt" for step in steps)
    assert any(step.get("run") == "curl -f http://example.com/sitemap.xml" for step in steps)
    assert any(step.get("run") == "curl -f http://example.com/turni/gubbio/" for step in steps)
    assert any(step.get("run") == "curl -f http://example.com/solo_pdf" for step in steps)
