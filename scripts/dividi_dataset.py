import json
import os

def divide_dataset(input_file, output_dir):
    with open(input_file, 'r') as f:
        data = json.load(f)

    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    for zone, pharmacies in data.items():
        output_file = os.path.join(output_dir, f'{zone}.json')
        with open(output_file, 'w') as f:
            json.dump(pharmacies, f)

if __name__ == '__main__':
    divide_dataset('dataset.json', 'dist/chunks')
