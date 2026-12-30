import json
import os

def divide_dataset(input_file, output_dir):
    with open(input_file, 'r') as f:
        data = json.load(f)

    os.makedirs(output_dir, exist_ok=True)

    # Divide the dataset into chunks and save them to the output directory
    # Implementation details...

if __name__ == "__main__":
    divide_dataset("data/turni.json", "dist/chunks")
