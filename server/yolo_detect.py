#!/usr/bin/env python3
import sys
import json
import random

def detect_objects(frame_path):
    """
    Mock YOLO detection for demonstration.
    In production, this would use ultralytics YOLO or TensorFlow.
    """
    # Simulated detections
    object_types = ['person', 'car', 'bag', 'bicycle', 'motorcycle', 'truck']
    
    num_detections = random.randint(0, 5)
    detections = []
    
    for i in range(num_detections):
        detection = {
            'class': random.choice(object_types),
            'confidence': round(random.uniform(0.5, 0.98), 2),
            'bbox': {
                'x': random.randint(0, 800),
                'y': random.randint(0, 600),
                'width': random.randint(50, 200),
                'height': random.randint(50, 200)
            }
        }
        detections.append(detection)
    
    return detections

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No frame path provided"}))
        sys.exit(1)
    
    frame_path = sys.argv[1]
    detections = detect_objects(frame_path)
    print(json.dumps(detections))
