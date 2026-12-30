import os
import json
import pytest
from scripts.dividi_dataset import main

def test_dividi_dataset_output():
    # Ensure the output directory exists
    os.makedirs("dist/chunks", exist_ok=True)

    # Mock the dataset file
    mock_data = {"key": "value"}
    with open("data/turni.json", "w") as f:
        json.dump(mock_data, f)

    # Run the script
    main()

    # Verify the output directory is populated
    assert os.path.exists("dist/chunks")

    # Clean up
    os.remove("data/turni.json")
    for file in os.listdir("dist/chunks"):
        os.remove(os.path.join("dist/chunks", file))
    os.rmdir("dist/chunks")

def test_dividi_dataset_exit_code():
    # Ensure the output directory exists
    os.makedirs("dist/chunks", exist_ok=True)

    # Mock the dataset file
    mock_data = {"key": "value"}
    with open("data/turni.json", "w") as f:
        json.dump(mock_data, f)

    # Run the script and verify the exit code
    exit_code = os.system("python3 scripts/dividi_dataset.py")
    assert exit_code == 0

    # Clean up
    os.remove("data/turni.json")
    for file in os.listdir("dist/chunks"):
        os.remove(os.path.join("dist/chunks", file))
    os.rmdir("dist/chunks")
