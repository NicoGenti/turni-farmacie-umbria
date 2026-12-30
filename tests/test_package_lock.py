import pytest
import json
from pathlib import Path

def test_package_lock_exists():
    # Arrange
    package_lock_path = Path("package-lock.json")

    # Act & Assert
    assert package_lock_path.exists()

def test_package_lock_version():
    # Arrange
    package_lock_path = Path("package-lock.json")

    # Act
    with open(package_lock_path, 'r') as f:
        package_lock = json.load(f)

    # Assert
    assert "lockfileVersion" in package_lock
    assert package_lock["lockfileVersion"] >= 2
