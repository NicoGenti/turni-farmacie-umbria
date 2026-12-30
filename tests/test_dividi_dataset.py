import os
import json
import pytest
from scripts.dividi_dataset import main

def test_dividi_dataset():
    # Setup: Create a test dataset file
    test_data = {"key": "value"}
    os.makedirs('data', exist_ok=True)
    with open('data/turni.json', 'w') as file:
        json.dump(test_data, file)

    # Act: Run the main function
    main()

    # Assert: Check if the output file is created and contains the correct data
    output_file = 'dist/chunks/processed_data.json'
    assert os.path.exists(output_file), f"Output file {output_file} does not exist"

    with open(output_file, 'r') as file:
        output_data = json.load(file)

    assert output_data == test_data, "Output data does not match input data"

    # Cleanup: Remove the test files
    os.remove('data/turni.json')
    os.remove(output_file)
    os.rmdir('dist/chunks')
    os.rmdir('dist')
