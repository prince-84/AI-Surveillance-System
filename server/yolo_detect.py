#!/usr/bin/env python3
import sys
import json
import cv2
import numpy as np
import os
from urllib import request
import tempfile

# YOLO class names (COCO dataset)
CLASSES = [
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck",
    "boat", "traffic light", "fire hydrant", "stop sign", "parking meter", "bench",
    "bird", "cat", "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra",
    "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
    "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove",
    "skateboard", "surfboard", "tennis racket", "bottle", "wine glass", "cup",
    "fork", "knife", "spoon", "bowl", "banana", "apple", "sandwich", "orange",
    "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
    "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse",
    "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink",
    "refrigerator", "book", "clock", "vase", "scissors", "teddy bear", "hair drier",
    "toothbrush"
]

# Model cache directory
MODEL_DIR = os.path.join(tempfile.gettempdir(), 'yolo_models')
os.makedirs(MODEL_DIR, exist_ok=True)

CONFIG_PATH = os.path.join(MODEL_DIR, 'yolov3-tiny.cfg')
WEIGHTS_PATH = os.path.join(MODEL_DIR, 'yolov3-tiny.weights')

# YOLO Tiny model URLs (smaller, faster)
CONFIG_URL = 'https://raw.githubusercontent.com/pjreddie/darknet/master/cfg/yolov3-tiny.cfg'
WEIGHTS_URL = 'https://pjreddie.com/media/files/yolov3-tiny.weights'

def download_model():
    """Download YOLO model files if not present"""
    if not os.path.exists(CONFIG_PATH):
        print(f"Downloading YOLO config...", file=sys.stderr)
        request.urlretrieve(CONFIG_URL, CONFIG_PATH)
    
    if not os.path.exists(WEIGHTS_PATH):
        print(f"Downloading YOLO weights (~33MB)...", file=sys.stderr)
        request.urlretrieve(WEIGHTS_URL, WEIGHTS_PATH)

def detect_objects_real(frame_path, confidence_threshold=0.5, nms_threshold=0.4):
    """
    Real YOLO object detection using OpenCV DNN module.
    Uses YOLOv3-Tiny for faster processing while maintaining accuracy.
    """
    try:
        # Download model files if needed
        download_model()
        
        # Load YOLO model
        net = cv2.dnn.readNetFromDarknet(CONFIG_PATH, WEIGHTS_PATH)
        net.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
        net.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)
        
        # Load image
        image = cv2.imread(frame_path)
        if image is None:
            print(f"Error: Could not load image from {frame_path}", file=sys.stderr)
            return []
        
        height, width = image.shape[:2]
        
        # Create blob from image
        blob = cv2.dnn.blobFromImage(image, 1/255.0, (416, 416), swapRB=True, crop=False)
        net.setInput(blob)
        
        # Get output layer names
        layer_names = net.getLayerNames()
        output_layers = [layer_names[i - 1] for i in net.getUnconnectedOutLayers()]
        
        # Forward pass
        outputs = net.forward(output_layers)
        
        # Process detections
        boxes = []
        confidences = []
        class_ids = []
        
        for output in outputs:
            for detection in output:
                scores = detection[5:]
                class_id = np.argmax(scores)
                confidence = scores[class_id]
                
                if confidence > confidence_threshold:
                    # YOLO returns center x, y, width, height (normalized)
                    center_x = int(detection[0] * width)
                    center_y = int(detection[1] * height)
                    w = int(detection[2] * width)
                    h = int(detection[3] * height)
                    
                    # Convert to top-left corner coordinates
                    x = int(center_x - w / 2)
                    y = int(center_y - h / 2)
                    
                    boxes.append([x, y, w, h])
                    confidences.append(float(confidence))
                    class_ids.append(class_id)
        
        # Apply Non-Maximum Suppression
        indices = cv2.dnn.NMSBoxes(boxes, confidences, confidence_threshold, nms_threshold)
        
        detections = []
        if len(indices) > 0:
            for i in indices.flatten():
                x, y, w, h = boxes[i]
                
                # Ensure bbox is within frame bounds
                x = max(0, x)
                y = max(0, y)
                w = min(w, width - x)
                h = min(h, height - y)
                
                detection = {
                    'class': CLASSES[class_ids[i]],
                    'confidence': round(confidences[i], 2),
                    'bbox': {
                        'x': x,
                        'y': y,
                        'width': w,
                        'height': h
                    }
                }
                detections.append(detection)
        
        return detections
        
    except Exception as e:
        print(f"YOLO detection error: {str(e)}", file=sys.stderr)
        return []

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print(json.dumps({"error": "Missing arguments: frame_path, width, height required"}))
        sys.exit(1)
    
    frame_path = sys.argv[1]
    # Frame dimensions are passed but we get them from the actual image in OpenCV
    
    detections = detect_objects_real(frame_path)
    print(json.dumps(detections))
