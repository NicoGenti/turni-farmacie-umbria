import json
import os

def main():
    # Read the dataset from the correct path
    with open('data/turni.json', 'r') as file:
        data = json.load(file)

    # Process the data and write the output to the correct directory
    output_dir = 'dist/chunks'
    os.makedirs(output_dir, exist_ok=True)

    # Example processing: write the data to a new file in the output directory
    with open(os.path.join(output_dir, 'processed_data.json'), 'w') as file:
        json.dump(data, file)

if __name__ == '__main__':
    main()
