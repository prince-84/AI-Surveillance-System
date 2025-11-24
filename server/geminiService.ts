import { GoogleGenAI } from "@google/genai";
import { Event } from "@shared/schema";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function generateIncidentReport(events: Event[], videoName: string): Promise<{
  summary: string;
  keyFindings: string[];
  recommendations: string;
}> {
  if (events.length === 0) {
    return {
      summary: "No significant events were detected in this video.",
      keyFindings: [],
      recommendations: "No specific recommendations at this time.",
    };
  }

  const eventsData = events.map(e => ({
    type: e.type,
    timestamp: e.timestamp,
    description: e.description,
    confidence: e.confidence,
    detections: e.detections,
  }));

  const prompt = `You are a professional security analyst. Analyze the following surveillance events from a video titled "${videoName}".

Events detected (${events.length} total):
${JSON.stringify(eventsData, null, 2)}

Please provide:
1. A comprehensive summary of the surveillance footage (2-3 paragraphs)
2. Key findings (list 3-5 most important observations)
3. Recommendations for security improvements

Format your response as JSON with the following structure:
{
  "summary": "...",
  "keyFindings": ["finding 1", "finding 2", ...],
  "recommendations": "..."
}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      summary: result.summary || "Analysis completed successfully.",
      keyFindings: Array.isArray(result.keyFindings) ? result.keyFindings : [],
      recommendations: result.recommendations || "Continue monitoring as usual.",
    };
  } catch (error: any) {
    console.error("Gemini API error:", error);
    
    // Check if it's a quota/rate limit error
    // @google/genai SDK throws errors with message in error.cause.message
    const errorMessage = error?.cause?.message || error?.message || '';
    const isQuotaError = errorMessage.toLowerCase().includes('quota') || 
                         errorMessage.toLowerCase().includes('rate limit') ||
                         error?.statusCode === 429;
    
    const summary = isQuotaError
      ? `AI report generation temporarily unavailable (API quota exceeded). Manual analysis of ${events.length} detected events in surveillance footage. Events include: ${Array.from(new Set(events.map(e => e.type))).join(", ")}.`
      : `Analysis of ${events.length} detected events in surveillance footage. Events include: ${Array.from(new Set(events.map(e => e.type))).join(", ")}.`;
    
    return {
      summary,
      keyFindings: [
        `Total of ${events.length} security events detected`,
        `Event types: ${Array.from(new Set(events.map(e => e.type))).join(", ")}`,
        `Average confidence: ${Math.round(events.reduce((sum, e) => sum + e.confidence, 0) / events.length)}%`,
      ],
      recommendations: isQuotaError 
        ? "AI analysis temporarily unavailable. Please review the detected events manually and check back later for AI-powered insights."
        : "Continue monitoring and review unusual activity patterns.",
    };
  }
}
