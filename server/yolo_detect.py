#!/usr/bin/env python3
import sys
import json
import random

def clamp_bbox(x, y, width, height, frame_width, frame_height):
    """
    Ensure bounding box stays within frame bounds.
    """
    x = max(0, min(x, frame_width - width))
    y = max(0, min(y, frame_height - height))
    width = min(width, frame_width - x)
    height = min(height, frame_height - y)
    return x, y, width, height

def detect_objects(frame_path, frame_width, frame_height):
    """
    Mock YOLO detection for demonstration.
    In production, this would use ultralytics YOLO or TensorFlow.
    Generates realistic bounding boxes based on actual frame dimensions.
    """
    
    detections = []
    
    # 30% chance of empty frame (no detections)
    if random.random() < 0.3:
        return detections
    
    # Generate 1-3 people detections (most common in surveillance)
    num_people = random.randint(1, 3)
    
    for i in range(num_people):
        # Person dimensions relative to frame size
        # Average person: 10-20% of frame width, 30-50% of frame height
        person_width = random.randint(int(frame_width * 0.05), int(frame_width * 0.12))
        person_height = random.randint(int(frame_height * 0.25), int(frame_height * 0.45))
        
        # Person position: lower half of frame
        x = random.randint(int(frame_width * 0.1), int(frame_width * 0.8))
        y = random.randint(int(frame_height * 0.3), int(frame_height * 0.6))
        
        # Clamp to ensure box stays in frame
        x, y, person_width, person_height = clamp_bbox(
            x, y, person_width, person_height, frame_width, frame_height
        )
        
        detection = {
            'class': 'person',
            'confidence': round(random.uniform(0.75, 0.95), 2),
            'bbox': {
                'x': x,
                'y': y,
                'width': person_width,
                'height': person_height
            }
        }
        detections.append(detection)
    
    # Occasionally add vehicles (20% chance per person detected)
    if len(detections) > 0 and random.random() < 0.2:
        vehicle_types = ['car', 'motorcycle', 'bicycle']
        
        # Vehicle dimensions: 15-30% of frame width, 15-30% of frame height
        vehicle_width = random.randint(int(frame_width * 0.15), int(frame_width * 0.25))
        vehicle_height = random.randint(int(frame_height * 0.12), int(frame_height * 0.22))
        
        # Vehicle position: right side, lower half
        x = random.randint(int(frame_width * 0.5), int(frame_width * 0.85))
        y = random.randint(int(frame_height * 0.4), int(frame_height * 0.7))
        
        x, y, vehicle_width, vehicle_height = clamp_bbox(
            x, y, vehicle_width, vehicle_height, frame_width, frame_height
        )
        
        detection = {
            'class': random.choice(vehicle_types),
            'confidence': round(random.uniform(0.70, 0.90), 2),
            'bbox': {
                'x': x,
                'y': y,
                'width': vehicle_width,
                'height': vehicle_height
            }
        }
        detections.append(detection)
    
    # Rarely add objects like bags (10% chance)
    if len(detections) > 0 and random.random() < 0.1:
        # Small object: 2-5% of frame width and height
        obj_width = random.randint(int(frame_width * 0.02), int(frame_width * 0.05))
        obj_height = random.randint(int(frame_height * 0.03), int(frame_height * 0.06))
        
        # Object position: ground level (bottom third)
        x = random.randint(int(frame_width * 0.2), int(frame_width * 0.7))
        y = random.randint(int(frame_height * 0.7), int(frame_height * 0.85))
        
        x, y, obj_width, obj_height = clamp_bbox(
            x, y, obj_width, obj_height, frame_width, frame_height
        )
        
        detection = {
            'class': 'bag',
            'confidence': round(random.uniform(0.60, 0.85), 2),
            'bbox': {
                'x': x,
                'y': y,
                'width': obj_width,
                'height': obj_height
            }
        }
        detections.append(detection)
    
    return detections

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print(json.dumps({"error": "Missing arguments: frame_path, width, height required"}))
        sys.exit(1)
    
    frame_path = sys.argv[1]
    frame_width = int(sys.argv[2])
    frame_height = int(sys.argv[3])
    
    detections = detect_objects(frame_path, frame_width, frame_height)
    print(json.dumps(detections))
