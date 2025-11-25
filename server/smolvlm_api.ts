import fs from 'fs';

// SmolVLM Inference API via Hugging Face
const HF_API_URL = "https://api-inference.huggingface.co/models/HuggingFaceTB/SmolVLM-256M-Instruct";
const HF_API_KEY = process.env.HUGGINGFACE_API_KEY;

export interface SmolVLMDetection {
  description: string;
  confidence: number;
  analysis: string;
}

/**
 * Analyze a single image using SmolVLM vision-language model
 * Returns natural language description of surveillance events
 */
export async function analyzeImageWithSmolVLM(imagePath: string, prompt?: string): Promise<SmolVLMDetection> {
  if (!HF_API_KEY) {
    throw new Error('HUGGINGFACE_API_KEY not configured');
  }

  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');

    const defaultPrompt = `Analyze this surveillance camera footage. Describe what you see in detail, focusing on:
- People: How many, what they're doing, their appearance
- Vehicles: Types, colors, positions
- Objects: Any notable objects or items
- Activities: Any suspicious or unusual behavior
- Environment: Time of day, lighting conditions

Provide a concise security-focused description.`;

    const response = await fetch(HF_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: {
          image: `data:image/jpeg;base64,${base64Image}`,
          text: prompt || defaultPrompt,
        },
        parameters: {
          max_new_tokens: 250,
          temperature: 0.3,
          top_p: 0.9,
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[SmolVLM] API error (${response.status}):`, errorText);
      
      if (response.status === 503) {
        console.warn('[SmolVLM] Model is loading, will retry after delay');
        throw new Error('MODEL_LOADING');
      }
      if (response.status === 429) {
        console.warn('[SmolVLM] Rate limit exceeded, need to slow down');
        throw new Error('RATE_LIMIT_EXCEEDED');
      }
      throw new Error(`Hugging Face API error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('[SmolVLM] Raw API response:', JSON.stringify(result).substring(0, 500));
    
    // Extract generated text from response
    let analysis = '';
    if (Array.isArray(result) && result.length > 0) {
      analysis = result[0].generated_text || '';
    } else if (result.generated_text) {
      analysis = result.generated_text;
    } else {
      console.error('[SmolVLM] Unexpected response format. Full response:', JSON.stringify(result));
      throw new Error('Unexpected response format from SmolVLM API');
    }

    // Extract key information for structured response
    const description = extractDescription(analysis);
    const confidence = estimateConfidence(analysis);

    return {
      description,
      confidence,
      analysis: analysis.trim(),
    };

  } catch (error: any) {
    console.error('[SmolVLM] Analysis failed:', error.message);
    throw error;
  }
}

/**
 * Analyze multiple images in batch using SmolVLM
 * Processes frames sequentially to respect API rate limits
 */
export async function analyzeBatchWithSmolVLM(
  imagePaths: string[], 
  prompt?: string
): Promise<Record<string, SmolVLMDetection>> {
  const results: Record<string, SmolVLMDetection> = {};
  let consecutiveErrors = 0;
  let baseDelay = 1000; // 1 second base delay
  
  console.log(`[SmolVLM] Starting batch analysis of ${imagePaths.length} images...`);
  
  for (let i = 0; i < imagePaths.length; i++) {
    const imagePath = imagePaths[i];
    let retries = 0;
    const maxRetries = 3;
    
    while (retries < maxRetries) {
      try {
        console.log(`[SmolVLM] Analyzing image ${i + 1}/${imagePaths.length}: ${imagePath}`);
        const result = await analyzeImageWithSmolVLM(imagePath, prompt);
        results[imagePath] = result;
        consecutiveErrors = 0; // Reset error counter on success
        
        // Rate limiting: exponential backoff based on consecutive errors
        if (i < imagePaths.length - 1) {
          const delay = baseDelay * Math.pow(2, consecutiveErrors);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
        break; // Success, move to next image
        
      } catch (error: any) {
        console.error(`[SmolVLM] Attempt ${retries + 1}/${maxRetries} failed for ${imagePath}:`, error.message);
        
        if (error.message === 'MODEL_LOADING') {
          // Model still loading, wait longer before retry
          console.log('[SmolVLM] Waiting 20 seconds for model to finish loading...');
          await new Promise(resolve => setTimeout(resolve, 20000));
          retries++;
          consecutiveErrors++;
        } else if (error.message === 'RATE_LIMIT_EXCEEDED') {
          // Rate limit hit, slow down dramatically
          console.log('[SmolVLM] Rate limit hit, waiting 30 seconds...');
          await new Promise(resolve => setTimeout(resolve, 30000));
          retries++;
          consecutiveErrors++;
        } else {
          // Other errors, give up on this image
          console.error(`[SmolVLM] Failed to analyze ${imagePath} after ${retries + 1} attempts`);
          results[imagePath] = {
            description: 'Analysis failed',
            confidence: 0,
            analysis: `Error: ${error.message}`,
          };
          consecutiveErrors++;
          break;
        }
      }
    }
    
    // If we exhausted retries, record failure
    if (retries >= maxRetries && !results[imagePath]) {
      results[imagePath] = {
        description: 'Analysis failed after retries',
        confidence: 0,
        analysis: 'Model loading timeout or persistent API error',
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
