from remove_bg import remove_white_background
import os
import glob

items_dir = "public/items"
mapping = {
    "grad_pixel": "grad.png",
    "goggles_pixel": "goggles.png",
}

files = glob.glob(os.path.join(items_dir, "*_pixel_*.png"))
for file in files:
    filename = os.path.basename(file)
    for key, new_name in mapping.items():
        if filename.startswith(key):
            out_path = os.path.join(items_dir, new_name)
            print(f"Processing {filename} -> {out_path}")
            remove_white_background(file, out_path, threshold=40)
            os.remove(file)
            break
print("New items processed!")
