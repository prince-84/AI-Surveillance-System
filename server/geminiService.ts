import { Event } from "@shared/schema";

/**
 * Intelligent rule-based report generator (No external API required)
 * Analyzes surveillance events using pattern recognition and behavioral analysis
 */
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

  // Analyze event patterns
  const analysis = analyzeEventPatterns(events);
  
  // Generate comprehensive summary
  const summary = generateSummary(analysis, videoName);
  
  // Extract key findings
  const keyFindings = generateKeyFindings(analysis);
  
  // Generate recommendations
  const recommendations = generateRecommendations(analysis);

  return {
    summary,
    keyFindings,
    recommendations,
  };
}

interface EventAnalysis {
  totalEvents: number;
  eventTypes: Map<string, number>;
  peopleEvents: Event[];
  vehicleEvents: Event[];
  objectEvents: Event[];
  suspiciousEvents: Event[];
  timeDistribution: { early: number; middle: number; late: number };
  avgConfidence: number;
  peakActivity: { timestamp: number; count: number };
  detectionStats: {
    totalPeople: number;
    totalVehicles: number;
    totalObjects: number;
    maxPeopleAtOnce: number;
  };
}

function analyzeEventPatterns(events: Event[]): EventAnalysis {
  const eventTypes = new Map<string, number>();
  const peopleEvents: Event[] = [];
  const vehicleEvents: Event[] = [];
  const objectEvents: Event[] = [];
  const suspiciousEvents: Event[] = [];
  
  let totalPeople = 0;
  let totalVehicles = 0;
  let totalObjects = 0;
  let maxPeopleAtOnce = 0;

  // Categorize events
  events.forEach(event => {
    eventTypes.set(event.type, (eventTypes.get(event.type) || 0) + 1);
    
    if (event.type === 'person_entered' || event.type === 'multiple_people') {
      peopleEvents.push(event);
      const detections = Array.isArray(event.detections) ? event.detections : [];
      const peopleCount = detections.filter((d: any) => d.class === 'person').length;
      totalPeople += peopleCount;
      maxPeopleAtOnce = Math.max(maxPeopleAtOnce, peopleCount);
    }
    
    if (event.type === 'vehicle_detected') {
      vehicleEvents.push(event);
      totalVehicles++;
    }
    
    if (event.type === 'object_left_behind') {
      objectEvents.push(event);
      totalObjects++;
    }
    
    if (event.type === 'suspicious_movement') {
      suspiciousEvents.push(event);
    }
  });

  // Time distribution analysis
  const duration = Math.max(...events.map(e => e.timestamp));
  const third = duration / 3;
  const timeDistribution = {
    early: events.filter(e => e.timestamp <= third).length,
    middle: events.filter(e => e.timestamp > third && e.timestamp <= third * 2).length,
    late: events.filter(e => e.timestamp > third * 2).length,
  };

  // Find peak activity period
  const activityByMinute = new Map<number, number>();
  events.forEach(e => {
    const minute = Math.floor(e.timestamp / 60);
    activityByMinute.set(minute, (activityByMinute.get(minute) || 0) + 1);
  });
  
  let peakActivity = { timestamp: 0, count: 0 };
  activityByMinute.forEach((count, timestamp) => {
    if (count > peakActivity.count) {
      peakActivity = { timestamp: timestamp * 60, count };
    }
  });

  const avgConfidence = Math.round(
    events.reduce((sum, e) => sum + e.confidence, 0) / events.length
  );

  return {
    totalEvents: events.length,
    eventTypes,
    peopleEvents,
    vehicleEvents,
    objectEvents,
    suspiciousEvents,
    timeDistribution,
    avgConfidence,
    peakActivity,
    detectionStats: {
      totalPeople,
      totalVehicles,
      totalObjects,
      maxPeopleAtOnce,
    },
  };
}

function generateSummary(analysis: EventAnalysis, videoName: string): string {
  const { totalEvents, peopleEvents, vehicleEvents, objectEvents, suspiciousEvents, 
          timeDistribution, avgConfidence, peakActivity, detectionStats } = analysis;

  let summary = `Security analysis of surveillance footage "${videoName}" has been completed. `;
  
  // Overall activity assessment
  if (totalEvents > 20) {
    summary += `High activity levels were observed with ${totalEvents} distinct security events detected. `;
  } else if (totalEvents > 10) {
    summary += `Moderate activity levels were observed with ${totalEvents} security events detected. `;
  } else {
    summary += `Standard activity levels were observed with ${totalEvents} security events detected. `;
  }

  // People activity analysis
  if (peopleEvents.length > 0) {
    summary += `Human presence was detected in ${peopleEvents.length} instances`;
    if (detectionStats.maxPeopleAtOnce >= 3) {
      summary += `, including ${peopleEvents.filter(e => e.type === 'multiple_people').length} occasions with multiple individuals present simultaneously (maximum ${detectionStats.maxPeopleAtOnce} people). `;
    } else {
      summary += `. `;
    }
  }

  // Vehicle activity
  if (vehicleEvents.length > 0) {
    summary += `Vehicle movement was identified in ${vehicleEvents.length} separate instances, suggesting active traffic in the monitored area. `;
  }

  // Object detection
  if (objectEvents.length > 0) {
    summary += `${objectEvents.length} unattended objects were detected, which may warrant closer inspection for security purposes. `;
  }

  // Suspicious activity
  if (suspiciousEvents.length > 0) {
    summary += `ALERT: ${suspiciousEvents.length} instances of suspicious movement patterns were identified requiring immediate review. `;
  }

  // Time distribution analysis
  const peakPeriod = timeDistribution.early > timeDistribution.middle && timeDistribution.early > timeDistribution.late ? 'early' 
                   : timeDistribution.late > timeDistribution.middle ? 'late' : 'middle';
  summary += `Activity was concentrated primarily in the ${peakPeriod} portion of the recording, with peak activity occurring around ${formatTime(peakActivity.timestamp)} (${peakActivity.count} events). `;

  // Confidence assessment
  if (avgConfidence >= 85) {
    summary += `Detection confidence levels were excellent (${avgConfidence}% average), indicating highly reliable surveillance data.`;
  } else if (avgConfidence >= 70) {
    summary += `Detection confidence levels were good (${avgConfidence}% average), providing reliable surveillance data.`;
  } else {
    summary += `Detection confidence levels were moderate (${avgConfidence}% average), with some detections requiring manual verification.`;
  }

  return summary;
}

function generateKeyFindings(analysis: EventAnalysis): string[] {
  const findings: string[] = [];
  const { totalEvents, eventTypes, peopleEvents, vehicleEvents, objectEvents, 
          suspiciousEvents, detectionStats, avgConfidence } = analysis;

  // Primary finding
  findings.push(`Total of ${totalEvents} security events detected with ${avgConfidence}% average confidence`);

  // People activity findings
  if (peopleEvents.length > 0) {
    if (detectionStats.maxPeopleAtOnce >= 3) {
      findings.push(`Multiple people detected simultaneously (up to ${detectionStats.maxPeopleAtOnce} individuals) in ${peopleEvents.filter(e => e.type === 'multiple_people').length} instances`);
    } else {
      findings.push(`${peopleEvents.length} instances of human presence detected throughout the surveillance period`);
    }
  }

  // Vehicle findings
  if (vehicleEvents.length > 0) {
    findings.push(`${vehicleEvents.length} vehicle movements detected, indicating regular traffic activity in monitored zone`);
  }

  // Critical findings
  if (suspiciousEvents.length > 0) {
    findings.push(`⚠️ CRITICAL: ${suspiciousEvents.length} suspicious movement patterns requiring immediate investigation`);
  }

  if (objectEvents.length > 0) {
    findings.push(`${objectEvents.length} unattended objects detected - potential security concern requiring verification`);
  }

  // Event diversity
  const eventTypesList = Array.from(eventTypes.keys());
  if (eventTypesList.length > 1) {
    findings.push(`Diverse activity types observed: ${eventTypesList.join(', ')}`);
  }

  return findings.slice(0, 5); // Return top 5 findings
}

function generateRecommendations(analysis: EventAnalysis): string {
  const recommendations: string[] = [];
  const { suspiciousEvents, objectEvents, peopleEvents, vehicleEvents, 
          detectionStats, avgConfidence } = analysis;

  // Critical recommendations
  if (suspiciousEvents.length > 0) {
    recommendations.push("IMMEDIATE ACTION: Review suspicious movement events and consider alerting security personnel.");
  }

  if (objectEvents.length > 0) {
    recommendations.push("Verify all detected unattended objects and ensure proper security protocols are followed.");
  }

  // Capacity recommendations
  if (detectionStats.maxPeopleAtOnce >= 3) {
    recommendations.push("Consider monitoring crowd density patterns for improved capacity planning and security resource allocation.");
  }

  // Vehicle monitoring
  if (vehicleEvents.length > 5) {
    recommendations.push("Implement vehicle tracking system to monitor parking duration and identify unauthorized vehicles.");
  }

  // Detection quality
  if (avgConfidence < 70) {
    recommendations.push("Camera positioning or lighting may need adjustment to improve detection accuracy and confidence levels.");
  } else {
    recommendations.push("Continue current monitoring protocols. Detection confidence levels are within acceptable range.");
  }

  // General recommendations
  if (recommendations.length === 0 || recommendations.length < 3) {
    recommendations.push("Maintain regular surveillance review schedule and ensure all detected events are properly logged.");
    recommendations.push("Consider implementing automated alerts for specific event types based on identified patterns.");
  }

  return recommendations.join(" ");
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
