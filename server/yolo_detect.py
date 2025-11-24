#!/usr/bin/env python3
import sys
import json
import os
import tempfile
from pathlib import Path
from urllib import request
import numpy as np
from PIL import Image

try:
    import onnxruntime as ort  # type: ignore
    ONNX_AVAILABLE = True
except ImportError:
    ONNX_AVAILABLE = False
    ort = None  # type: ignore
    print("ONNX Runtime not available", file=sys.stderr)

# COCO class names (80 classes)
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
MODEL_DIR = Path(tempfile.gettempdir()) / 'yolo_models'
MODEL_DIR.mkdir(exist_ok=True)
MODEL_PATH = MODEL_DIR / 'yolov8n.onnx'

# YOLOv8n ONNX model URL (lightweight, ~6MB)
MODEL_URL = 'https://github.com/ultralytics/assets/releases/download/v8.3.0/yolov8n.onnx'

# Global session cache (singleton pattern)
_ONNX_SESSION = None

def download_model():
    """Download YOLOv8n ONNX model if not present"""
    if MODEL_PATH.exists():
        return
    
    print(f"Downloading YOLOv8n ONNX model (~6MB)...", file=sys.stderr)
    try:
        request.urlretrieve(MODEL_URL, MODEL_PATH)
        print(f"Model downloaded successfully to {MODEL_PATH}", file=sys.stderr)
    except Exception as e:
        print(f"Failed to download model: {e}", file=sys.stderr)
        raise

def preprocess_image(image_path, input_size=(640, 640)):
    """
    Preprocess image for YOLOv8 ONNX model.
    Returns: preprocessed tensor, original image shape
    """
    # Load image
    img = Image.open(image_path).convert('RGB')
    orig_width, orig_height = img.size
    
    # Resize with padding (letterbox)
    img_resized = img.resize(input_size, Image.Resampling.BILINEAR)
    
    # Convert to numpy array and normalize
    img_array = np.array(img_resized).astype(np.float32) / 255.0
    
    # Transpose to CHW format (channels, height, width)
    img_array = img_array.transpose(2, 0, 1)
    
    # Add batch dimension
    img_array = np.expand_dims(img_array, axis=0)
    
    return img_array, (orig_width, orig_height)

def postprocess_detections(outputs, orig_shape, conf_threshold=0.5, iou_threshold=0.4):
    """
    Postprocess YOLOv8 ONNX outputs to get bounding boxes.
    
    YOLOv8 output format: (1, 84, 8400)
    - 84 = 4 bbox coords + 80 class scores
    - 8400 = number of predictions
    """
    predictions = outputs[0]  # Shape: (1, 84, 8400)
    predictions = predictions[0]  # Remove batch dimension: (84, 8400)
    predictions = predictions.T  # Transpose to (8400, 84)
    
    orig_width, orig_height = orig_shape
    
    # Extract boxes and scores
    boxes = predictions[:, :4]  # (8400, 4) - x_center, y_center, width, height
    scores = predictions[:, 4:]  # (8400, 80) - class scores
    
    # Get class IDs and confidences
    class_ids = np.argmax(scores, axis=1)
    confidences = np.max(scores, axis=1)
    
    # Filter by confidence threshold
    mask = confidences > conf_threshold
    boxes = boxes[mask]
    class_ids = class_ids[mask]
    confidences = confidences[mask]
    
    if len(boxes) == 0:
        return []
    
    # Convert from center format to corner format
    x_center = boxes[:, 0]
    y_center = boxes[:, 1]
    width = boxes[:, 2]
    height = boxes[:, 3]
    
    x1 = x_center - width / 2
    y1 = y_center - height / 2
    x2 = x_center + width / 2
    y2 = y_center + height / 2
    
    # Scale to original image size (YOLOv8 outputs normalized coords)
    x1 = x1 * orig_width / 640
    y1 = y1 * orig_height / 640
    x2 = x2 * orig_width / 640
    y2 = y2 * orig_height / 640
    
    # Convert to x, y, w, h
    boxes_xyxy = np.stack([x1, y1, x2, y2], axis=1)
    
    # Apply Non-Maximum Suppression
    indices = nms(boxes_xyxy, confidences, iou_threshold)
    
    # Build final detections
    detections = []
    for idx in indices:
        x1, y1, x2, y2 = boxes_xyxy[idx]
        w = x2 - x1
        h = y2 - y1
        
        # Clamp to image bounds
        x1 = max(0, int(x1))
        y1 = max(0, int(y1))
        w = min(int(w), orig_width - x1)
        h = min(int(h), orig_height - y1)
        
        detection = {
            'class': CLASSES[class_ids[idx]],
            'confidence': round(float(confidences[idx]), 2),
            'bbox': {
                'x': x1,
                'y': y1,
                'width': w,
                'height': h
            }
        }
        detections.append(detection)
    
    return detections

def nms(boxes, scores, iou_threshold):
    """
    Non-Maximum Suppression
    boxes: (N, 4) array of [x1, y1, x2, y2]
    scores: (N,) array of confidence scores
    """
    # Sort by score descending
    indices = np.argsort(scores)[::-1]
    
    keep = []
    while len(indices) > 0:
        current = indices[0]
        keep.append(current)
        
        if len(indices) == 1:
            break
        
        # Calculate IoU with remaining boxes
        current_box = boxes[current]
        other_boxes = boxes[indices[1:]]
        
        iou = calculate_iou(current_box, other_boxes)
        
        # Keep boxes with IoU less than threshold
        indices = indices[1:][iou < iou_threshold]
    
    return keep

def calculate_iou(box, boxes):
    """Calculate IoU between one box and multiple boxes"""
    # box: (4,) - [x1, y1, x2, y2]
    # boxes: (N, 4) - [[x1, y1, x2, y2], ...]
    
    x1 = np.maximum(box[0], boxes[:, 0])
    y1 = np.maximum(box[1], boxes[:, 1])
    x2 = np.minimum(box[2], boxes[:, 2])
    y2 = np.minimum(box[3], boxes[:, 3])
    
    intersection = np.maximum(0, x2 - x1) * np.maximum(0, y2 - y1)
    
    box_area = (box[2] - box[0]) * (box[3] - box[1])
    boxes_area = (boxes[:, 2] - boxes[:, 0]) * (boxes[:, 3] - boxes[:, 1])
    
    union = box_area + boxes_area - intersection
    
    iou = intersection / (union + 1e-6)
    
    return iou

def detect_with_yolov8_onnx(frame_path):
    """
    Run YOLOv8 ONNX inference on image.
    Uses singleton pattern to load model once and reuse across calls.
    """
    global _ONNX_SESSION
    
    if not ONNX_AVAILABLE or ort is None:
        print("ONNX Runtime not available, cannot run YOLOv8", file=sys.stderr)
        return []
    
    try:
        # Download model if needed
        download_model()
        
        # Load ONNX model once (singleton pattern)
        if _ONNX_SESSION is None:
            print("Loading YOLOv8 ONNX model (one-time initialization)...", file=sys.stderr)
            import onnxruntime as ort_local
            _ONNX_SESSION = ort_local.InferenceSession(
                str(MODEL_PATH),
                providers=['CPUExecutionProvider']
            )
            print("YOLOv8 model loaded successfully", file=sys.stderr)
        
        # Preprocess image
        input_tensor, orig_shape = preprocess_image(frame_path)
        
        # Run inference
        input_name = _ONNX_SESSION.get_inputs()[0].name
        outputs = _ONNX_SESSION.run(None, {input_name: input_tensor})
        
        # Postprocess detections
        detections = postprocess_detections(outputs, orig_shape)
        
        print(f"YOLOv8 detected {len(detections)} objects", file=sys.stderr)
        return detections
        
    except Exception as e:
        print(f"YOLOv8 ONNX error: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc(file=sys.stderr)
        return []

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing arguments: frame paths required"}))
        sys.exit(1)
    
    # Support both single frame and batch processing
    # Single frame: python yolo_detect.py frame.jpg 1920 1080
    # Batch: python yolo_detect.py frame1.jpg frame2.jpg frame3.jpg ...
    
    # Skip width/height args if present (backward compatibility)
    frame_paths = [arg for arg in sys.argv[1:] if not arg.isdigit()]
    
    if len(frame_paths) == 0:
        print(json.dumps({"error": "No frame paths provided"}))
        sys.exit(1)
    
    # Process single frame (backward compatible)
    if len(frame_paths) == 1:
        detections = detect_with_yolov8_onnx(frame_paths[0])
        print(json.dumps(detections))
    else:
        # Batch processing - load model once, process all frames
        print(f"Batch processing {len(frame_paths)} frames", file=sys.stderr)
        results = {}
        for frame_path in frame_paths:
            detections = detect_with_yolov8_onnx(frame_path)
            results[frame_path] = detections
        print(json.dumps(results))
