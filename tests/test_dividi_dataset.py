import os
import json
import pytest
from scripts.dividi_dataset import divide_dataset

def test_divide_dataset_happy_path(tmp_path):
    # Setup
    input_data = [{"id": i} for i in range(200)]
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 2  # 200 items / 100 per chunk = 2 chunks

    for chunk in chunks:
        with open(chunk, 'r') as f:
            data = json.load(f)
            assert len(data) <= 100

def test_divide_dataset_empty_input(tmp_path):
    # Setup
    input_data = []
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 0

def test_divide_dataset_min_chunk_size(tmp_path):
    # Setup
    input_data = [{"id": i} for i in range(1)]
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 1

    with open(chunks[0], 'r') as f:
        data = json.load(f)
        assert len(data) == 1

def test_divide_dataset_max_chunk_size(tmp_path):
    # Setup
    input_data = [{"id": i} for i in range(100)]
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 1

    with open(chunks[0], 'r') as f:
        data = json.load(f)
        assert len(data) == 100

def test_divide_dataset_output_directory_exists(tmp_path):
    # Setup
    input_data = [{"id": i} for i in range(100)]
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 1

def test_divide_dataset_output_directory_does_not_exist(tmp_path):
    # Setup
    input_data = [{"id": i} for i in range(100)]
    input_path = tmp_path / "input.json"
    output_dir = tmp_path / "nonexistent_output"

    with open(input_path, 'w') as f:
        json.dump(input_data, f)

    # Act
    divide_dataset(input_path, output_dir)

    # Assert
    assert output_dir.exists()
    chunks = list(output_dir.glob("chunk_*.json"))
    assert len(chunks) == 1
