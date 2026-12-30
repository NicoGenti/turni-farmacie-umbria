import os
import pytest
import requests
from unittest.mock import patch

def test_pages_workflow_build_job():
    # Mock the GitHub Actions environment
    with patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
        # Run the build job and verify the exit code
        exit_code = os.system("npm run build")
        assert exit_code == 0

def test_pages_workflow_post_deploy_check():
    # Mock the GitHub Actions environment
    with patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
        # Run the post-deploy-check and verify the HTTP status codes
        response = requests.get("https://your-real-domain.com/canonical")
        assert response.status_code == 200

        response = requests.get("https://your-real-domain.com/robots.txt")
        assert response.status_code == 200

        response = requests.get("https://your-real-domain.com/sitemap.xml")
        assert response.status_code == 200

        response = requests.get("https://your-real-domain.com/turni/gubbio/")
        assert response.status_code == 200

        response = requests.get("https://your-real-domain.com/solo_pdf")
        assert response.status_code == 200
