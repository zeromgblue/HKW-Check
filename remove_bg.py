from PIL import Image, ImageDraw
import sys

def remove_white_background(input_path, output_path, threshold=30):
    """
    Remove white/light background from image using smart flood-fill from corners.
    Works great on pixel art and cartoon characters on white backgrounds.
    """
    img = Image.open(input_path).convert("RGBA")
    width, height = img.size
    pixels = img.load()
    
    print(f"Image size: {width}x{height}")
    print("Scanning for white background...")

    # Use a visited set for BFS flood fill from all corners
    from collections import deque
    
    visited = set()
    queue = deque()
    
    # Seed from all 4 corners and edges to catch any white background
    seeds = []
    for x in range(width):
        seeds.append((x, 0))           # top edge
        seeds.append((x, height - 1)) # bottom edge
    for y in range(height):
        seeds.append((0, y))           # left edge
        seeds.append((width - 1, y))  # right edge
    
    def is_background(pixel):
        r, g, b, a = pixel
        # Treat as background if: near white AND not already transparent
        return (r > 255 - threshold and 
                g > 255 - threshold and 
                b > 255 - threshold and 
                a > 0)
    
    for seed in seeds:
        x, y = seed
        if (x, y) not in visited:
            pixel = pixels[x, y]
            if is_background(pixel):
                queue.append((x, y))
                visited.add((x, y))
    
    # BFS flood fill
    count = 0
    while queue:
        x, y = queue.popleft()
        
        # Make this pixel transparent
        r, g, b, a = pixels[x, y]
        pixels[x, y] = (r, g, b, 0)
        count += 1
        
        # Check 4 neighbors
        for nx, ny in [(x-1, y), (x+1, y), (x, y-1), (x, y+1)]:
            if 0 <= nx < width and 0 <= ny < height and (nx, ny) not in visited:
                neighbor = pixels[nx, ny]
                if is_background(neighbor):
                    visited.add((nx, ny))
                    queue.append((nx, ny))
    
    print(f"Removed {count} background pixels")
    img.save(output_path, "PNG")
    print(f"Saved to: {output_path}")
    print("Done!")

if __name__ == "__main__":
    remove_white_background("public/pet.png", "public/pet.png", threshold=30)
