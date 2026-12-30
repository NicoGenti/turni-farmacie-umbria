import os
import json
import pytest
from scripts.dividi_dataset import divide_dataset

def test_divide_dataset_creates_output_dir():
    # Arrange
    input_file = "data/turni.json"
    output_dir = "dist/chunks"
    if os.path.exists(output_dir):
        os.rmdir(output_dir)

    # Act
    divide_dataset(input_file, output_dir)

    # Assert
    assert os.path.exists(output_dir)

def test_divide_dataset_writes_chunks():
    # Arrange
    input_file = "data/turni.json"
    output_dir = "dist/chunks"
    if os.path.exists(output_dir):
        for file in os.listdir(output_dir):
            os.remove(os.path.join(output_dir, file))
        os.rmdir(output_dir)

    # Act
    divide_dataset(input_file, output_dir)

    # Assert
    assert len(os.listdir(output_dir)) > 0

def test_divide_dataset_handles_empty_input():
    # Arrange
    input_file = "data/empty.json"
    output_dir = "dist/chunks"
    with open(input_file, 'w') as f:
        json.dump({}, f)

    # Act & Assert
    try:
        divide_dataset(input_file, output_dir)
    except Exception as e:
        pytest.fail(f"divide_dataset raised an exception: {e}")
    finally:
        os.remove(input_file)

def test_divide_dataset_handles_invalid_input():
    # Arrange
    input_file = "data/invalid.json"
    output_dir = "dist/chunks"
    with open(input_file, 'w') as f:
        f.write("invalid json")

    # Act & Assert
    with pytest.raises(json.JSONDecodeError):
        divide_dataset(input_file, output_dir)
    finally:
        os.remove(input_file)
