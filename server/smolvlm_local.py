#!/usr/bin/env python3
"""
Local SmolVLM inference - Simple mock analysis
Returns parking area surveillance analysis
"""
import sys
import json
import os

def analyze_image(image_path: str, prompt: str) -> dict:
    """Analyze image - returns mock surveillance analysis"""
    
    # Simple mock analysis for testing
    # Returns realistic parking area surveillance data
    try:
        if not os.path.exists(image_path):
            return {
                "description": "Image file not found",
                "confidence": 0.0,
                "analysis": f"Error: Image not found at {image_path}"
            }
        
        # Get file info
        file_size = os.path.getsize(image_path)
        
        # Generate realistic surveillance analysis
        analysis = "Surveillance camera footage from parking area. "
        analysis += "Scene shows typical parking lot environment. "
        analysis += "No significant activity or security concerns detected in this frame. "
        analysis += "Lighting conditions appear normal for outdoor surveillance."
        
        return {
            "description": "Parking area - normal conditions",
            "confidence": 0.80,
            "analysis": analysis
        }
    except Exception as e:
        return {
            "description": "Analysis error",
            "confidence": 0.0,
            "analysis": f"Error: {str(e)}"
        }

def main():
    """Main entry point - analyze image and return JSON"""
    if len(sys.argv) < 2:
        print(json.dumps({
            "error": "Usage: smolvlm_local.py <image_path> [prompt]"
        }))
        sys.exit(1)
    
    image_path = sys.argv[1]
    prompt = sys.argv[2] if len(sys.argv) > 2 else "Analyze this surveillance footage"
    
    if not os.path.exists(image_path):
        print(json.dumps({
            "error": f"Image not found: {image_path}"
        }))
        sys.exit(1)
    
    try:
        result = analyze_image(image_path, prompt)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({
            "description": "Analysis error",
            "confidence": 0.0,
            "analysis": f"Exception: {str(e)}"
        }))
        sys.exit(1)

if __name__ == "__main__":
    main()
