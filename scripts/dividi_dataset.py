import json
import os

def divide_dataset(input_path, output_dir):
    with open(input_path, 'r') as f:
        data = json.load(f)

    # Divide the dataset into chunks
    chunk_size = 100
    chunks = [data[i:i + chunk_size] for i in range(0, len(data), chunk_size)]

    # Ensure the output directory exists
    os.makedirs(output_dir, exist_ok=True)

    # Save each chunk to a separate file
    for i, chunk in enumerate(chunks):
        output_path = os.path.join(output_dir, f'chunk_{i}.json')
        with open(output_path, 'w') as f:
            json.dump(chunk, f)

if __name__ == '__main__':
    input_path = 'data/turni.json'
    output_dir = 'dist/chunks'
    divide_dataset(input_path, output_dir)
