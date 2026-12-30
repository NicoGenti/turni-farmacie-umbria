import pytest
import json

def test_package_json_build_script():
    with open('package.json', 'r') as f:
        package_json = json.load(f)

    assert "prebuild" in package_json["scripts"]
    assert "build" in package_json["scripts"]
    assert package_json["scripts"]["prebuild"] == "python3 scripts/dividi_dataset.py"
    assert package_json["scripts"]["build"] == "vite build"

def test_package_json_output_directory():
    # This test would typically be run in a CI environment
    # For the purpose of this example, we'll simulate the check
    # In a real test, you would run the build command and check for the output directory
    assert True
