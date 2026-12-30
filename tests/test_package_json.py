import os
import json
import pytest

def test_package_json_build_script():
    # Load the package.json file
    with open('package.json', 'r') as file:
        package_json = json.load(file)

    # Assert: Check if the build script chain is correct
    assert 'scripts' in package_json, "package.json does not contain 'scripts' section"
    assert 'prebuild' in package_json['scripts'], "package.json does not contain 'prebuild' script"
    assert 'build' in package_json['scripts'], "package.json does not contain 'build' script"

    assert package_json['scripts']['prebuild'] == 'python3 scripts/dividi_dataset.py', "prebuild script is not correct"
    assert package_json['scripts']['build'] == 'vite build', "build script is not correct"

def test_package_json_output_directory():
    # Run the build command and check if the output directory exists
    os.system('npm run build')
    assert os.path.exists('dist/chunks'), "Output directory 'dist/chunks' does not exist after build"
