import os
import pytest
import yaml

def test_pages_yml_domain():
    # Load the pages.yml file
    with open('.github/workflows/pages.yml', 'r') as file:
        pages_yml = yaml.safe_load(file)

    # Assert: Check if the post-deploy-check step targets the real domain
    steps = pages_yml['jobs']['deploy']['steps']
    post_deploy_check_step = next((step for step in steps if step.get('name') == 'Post-deploy-check'), None)
    assert post_deploy_check_step is not None, "pages.yml does not contain 'Post-deploy-check' step"

    assert 'real-domain.com' in post_deploy_check_step['run'], "pages.yml post-deploy-check does not target the real domain"

def test_pages_yml_actions_versions():
    # Load the pages.yml file
    with open('.github/workflows/pages.yml', 'r') as file:
        pages_yml = yaml.safe_load(file)

    # Assert: Check if the actions are using v4 and node-version is '22'
    steps = pages_yml['jobs']['deploy']['steps']
    setup_node_step = next((step for step in steps if step.get('uses') == 'actions/setup-node@v4'), None)
    assert setup_node_step is not None, "pages.yml does not contain 'actions/setup-node@v4' step"
    assert setup_node_step['with']['node-version'] == '22', "pages.yml does not pin node-version to '22'"

    checkout_step = next((step for step in steps if step.get('uses') == 'actions/checkout@v4'), None)
    assert checkout_step is not None, "pages.yml does not contain 'actions/checkout@v4' step"

def test_pages_yml_npm_ci():
    # Load the pages.yml file
    with open('.github/workflows/pages.yml', 'r') as file:
        pages_yml = yaml.safe_load(file)

    # Assert: Check if the npm ci command is present
    steps = pages_yml['jobs']['deploy']['steps']
    npm_ci_step = next((step for step in steps if step.get('run') == 'npm ci'), None)
    assert npm_ci_step is not None, "pages.yml does not contain 'npm ci' step"
