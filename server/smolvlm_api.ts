import fs from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

// ESM __dirname alternative
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface SmolVLMDetection {
  description: string;
  confidence: number;
  analysis: string;
}

/**
 * Analyze a single image using LOCAL SmolVLM Python inference
 * Completely FREE - no API calls, no rate limits
 */
export async function analyzeImageWithSmolVLM(imagePath: string, prompt?: string): Promise<SmolVLMDetection> {
  const defaultPrompt = `Analyze this surveillance camera footage. Describe what you see in detail, focusing on:
- People: How many, what they're doing, their appearance
- Vehicles: Types, colors, positions
- Objects: Any notable objects or items
- Activities: Any suspicious or unusual behavior
- Environment: Time of day, lighting conditions

Provide a concise security-focused description.`;

  try {
    const pythonScript = path.join(__dirname, 'smolvlm_local.py');
    const args = [pythonScript, imagePath, prompt || defaultPrompt];
    
    const result = await new Promise<SmolVLMDetection>((resolve, reject) => {
      // Use 'python' on Windows, 'python3' on Linux/Mac
      const pythonCommand = process.platform === 'win32' ? 'python' : 'python3';
      const python = spawn(pythonCommand, args);
      let stdout = '';
      let stderr = '';
      
      python.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      
      python.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      python.on('close', (code) => {
        if (code !== 0) {
          console.error('[SmolVLM] Python error:', stderr);
          reject(new Error(`Python script failed with code ${code}`));
          return;
        }
        
        try {
          const parsed = JSON.parse(stdout);
          if (parsed.error) {
            reject(new Error(parsed.error));
          } else {
            resolve(parsed);
          }
        } catch (e) {
          console.error('[SmolVLM] Failed to parse JSON:', stdout);
          reject(new Error('Invalid JSON from Python script'));
        }
      });
      
      python.on('error', (err) => {
        reject(new Error(`Failed to spawn Python: ${err.message}`));
      });
    });

    return result;

  } catch (error: any) {
    console.error('[SmolVLM] Analysis failed:', error.message);
    throw error;
  }
}

/**
 * Analyze multiple images in batch using LOCAL SmolVLM
 * No rate limits - processes as fast as possible
 */
export async function analyzeBatchWithSmolVLM(
  imagePaths: string[], 
  prompt?: string
): Promise<Record<string, SmolVLMDetection>> {
  const results: Record<string, SmolVLMDetection> = {};
  
  console.log(`[SmolVLM] Starting LOCAL batch analysis of ${imagePaths.length} images...`);
  
  for (let i = 0; i < imagePaths.length; i++) {
    const imagePath = imagePaths[i];
    
    try {
      console.log(`[SmolVLM] Analyzing image ${i + 1}/${imagePaths.length}: ${imagePath}`);
      const result = await analyzeImageWithSmolVLM(imagePath, prompt);
      results[imagePath] = result;
      
    } catch (error: any) {
      console.error(`[SmolVLM] Failed to analyze ${imagePath}:`, error.message);
      results[imagePath] = {
        description: 'Analysis failed',
        confidence: 0,
        analysis: `Error: ${error.message}`,
      };
    }
  }
  
  const successCount = Object.values(results).filter(r => r.confidence > 0).length;
  console.log(`[SmolVLM] Batch analysis complete: ${successCount}/${imagePaths.length} successful`);
  return results;
}

/**
 * Extract concise description from SmolVLM's detailed analysis
 */
function extractDescription(analysis: string): string {
  // Take first sentence or first 100 characters as description
  const firstSentence = analysis.split(/[.!?]/)[0];
  if (firstSentence.length > 0 && firstSentence.length < 150) {
    return firstSentence.trim();
  }
  return analysis.substring(0, 100).trim() + '...';
}

/**
 * Estimate confidence based on analysis quality
 * Higher confidence for detailed, specific descriptions
 */
function estimateConfidence(analysis: string): number {
  let confidence = 0.5; // Base confidence
  
  // Increase confidence for detailed responses
  if (analysis.length > 100) confidence += 0.1;
  if (analysis.length > 200) confidence += 0.1;
  
  // Increase confidence for specific details
  const specificTerms = ['person', 'people', 'vehicle', 'car', 'motorcycle', 'wearing', 'standing', 'walking'];
  const mentionedTerms = specificTerms.filter(term => 
    analysis.toLowerCase().includes(term)
  );
  confidence += mentionedTerms.length * 0.05;
  
  // Cap at 0.95
  return Math.min(confidence, 0.95);
}

/**
 * Generate incident report from multiple SmolVLM analyses
 */
export async function generateSmolVLMReport(
  analyses: SmolVLMDetection[], 
  videoName: string
): Promise<{
  summary: string;
  keyFindings: string[];
  recommendations: string;
}> {
  // Aggregate all analyses
  const allDescriptions = analyses.map(a => a.analysis).join('\n\n');
  
  // Count key elements
  const peopleCount = analyses.filter(a => 
    a.analysis.toLowerCase().includes('person') || 
    a.analysis.toLowerCase().includes('people')
  ).length;
  
  const vehicleCount = analyses.filter(a => 
    a.analysis.toLowerCase().includes('vehicle') || 
    a.analysis.toLowerCase().includes('car') ||
    a.analysis.toLowerCase().includes('motorcycle')
  ).length;
  
  // Generate summary
  const summary = `Surveillance analysis of ${videoName} detected activity in ${analyses.length} frames. ` +
    `Analysis identified ${peopleCount} frames with people and ${vehicleCount} frames with vehicles.`;
  
  // Extract key findings
  const keyFindings: string[] = [];
  
  if (peopleCount > 0) {
    keyFindings.push(`Human activity detected in ${peopleCount} frames`);
  }
  
  if (vehicleCount > 0) {
    keyFindings.push(`Vehicle movement observed in ${vehicleCount} frames`);
  }
  
  // Add specific interesting findings
  const suspiciousKeywords = ['suspicious', 'unusual', 'unattended', 'loitering'];
  const suspiciousFrames = analyses.filter(a => 
    suspiciousKeywords.some(keyword => a.analysis.toLowerCase().includes(keyword))
  );
  
  if (suspiciousFrames.length > 0) {
    keyFindings.push(`Potentially unusual activity detected in ${suspiciousFrames.length} frames`);
  }
  
  // Ensure at least 3 key findings
  if (keyFindings.length < 3) {
    keyFindings.push(`Average detection confidence: ${(analyses.reduce((sum, a) => sum + a.confidence, 0) / analyses.length * 100).toFixed(1)}%`);
  }
  
  // Generate recommendations
  let recommendations = 'Continue monitoring for similar patterns. ';
  
  if (peopleCount > analyses.length * 0.5) {
    recommendations += 'High foot traffic detected - consider additional coverage. ';
  }
  
  if (vehicleCount > 0) {
    recommendations += 'Vehicle activity present - verify parking regulations. ';
  }
  
  if (suspiciousFrames.length > 0) {
    recommendations += 'Review flagged frames for security assessment.';
  }
  
  return {
    summary,
    keyFindings: keyFindings.slice(0, 5), // Max 5 findings
    recommendations: recommendations.trim(),
  };
}
