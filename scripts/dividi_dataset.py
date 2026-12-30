import json
import os

def main():
    # Ensure the output directory exists
    os.makedirs("dist/chunks", exist_ok=True)

    # Read the dataset file
    with open("data/turni.json", "r") as f:
        data = json.load(f)

    # Process the data and write to the output directory
    # (Assuming the rest of the script is correct and just needs the path fix)
    # ...

if __name__ == "__main__":
    main()
