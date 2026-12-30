import os
import pytest
import yaml

def test_ci_yml_setup_python():
    # Load the ci.yml file
    with open('.github/workflows/ci.yml', 'r') as file:
        ci_yml = yaml.safe_load(file)

    # Assert: Check if the setup-python step is present in the smoke job
    assert 'jobs' in ci_yml, "ci.yml does not contain 'jobs' section"
    assert 'smoke' in ci_yml['jobs'], "ci.yml does not contain 'smoke' job"

    steps = ci_yml['jobs']['smoke']['steps']
    setup_python_step = next((step for step in steps if step.get('uses') == 'actions/setup-python@v4'), None)
    assert setup_python_step is not None, "ci.yml smoke job does not contain 'actions/setup-python@v4' step"

def test_ci_yml_node_version():
    # Load the ci.yml file
    with open('.github/workflows/ci.yml', 'r') as file:
        ci_yml = yaml.safe_load(file)

    # Assert: Check if the node-version is pinned to '22' in all jobs
    jobs = ci_yml['jobs']
    for job_name, job in jobs.items():
        steps = job['steps']
        setup_node_step = next((step for step in steps if step.get('uses') == 'actions/setup-node@v4'), None)
        assert setup_node_step is not None, f"ci.yml {job_name} job does not contain 'actions/setup-node@v4' step"
        assert setup_node_step['with']['node-version'] == '22', f"ci.yml {job_name} job does not pin node-version to '22'"
