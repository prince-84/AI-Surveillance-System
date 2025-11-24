import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import type { Report, Video, Event } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, Clock, AlertCircle, TrendingUp, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ReportDetailPage() {
  const [, params] = useRoute("/reports/:videoId");
  const videoId = params?.videoId;

  const { data: video } = useQuery<Video>({
    queryKey: ["/api/videos", videoId],
    enabled: !!videoId,
  });

  const { data: report, isLoading: reportLoading } = useQuery<Report>({
    queryKey: ["/api/reports/video", videoId],
    enabled: !!videoId,
  });

  const { data: events } = useQuery<Event[]>({
    queryKey: ["/api/events", { videoId }],
    enabled: !!videoId,
  });

  if (reportLoading) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <Skeleton className="h-64 w-full mb-6" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!report || !video) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <Card className="p-16">
          <div className="text-center">
            <FileText className="w-20 h-20 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="text-lg font-semibold mb-2">Report not found</h3>
            <p className="text-sm text-muted-foreground">
              This report may not have been generated yet
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const eventTypes = events?.reduce((acc: Record<string, number>, event) => {
    acc[event.type] = (acc[event.type] || 0) + 1;
    return acc;
  }, {}) || {};

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <Card className="mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl mb-2">{video.originalName}</CardTitle>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(report.generatedAt).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {report.eventCount} events detected
                </span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-6 rounded-lg bg-card border text-center">
              <p className="text-4xl font-bold text-primary">{report.eventCount}</p>
              <p className="text-sm text-muted-foreground mt-2">Total Events</p>
            </div>
            <div className="p-6 rounded-lg bg-card border text-center">
              <p className="text-4xl font-bold text-primary">{Object.keys(eventTypes).length}</p>
              <p className="text-sm text-muted-foreground mt-2">Event Types</p>
            </div>
            <div className="p-6 rounded-lg bg-card border text-center">
              <p className="text-4xl font-bold text-primary">
                {video.duration ? Math.floor(video.duration / 60) : 0}
              </p>
              <p className="text-sm text-muted-foreground mt-2">Minutes</p>
            </div>
            <div className="p-6 rounded-lg bg-card border text-center">
              <p className="text-4xl font-bold text-primary">
                {events ? Math.round((events.reduce((sum, e) => sum + e.confidence, 0) / events.length)) : 0}%
              </p>
              <p className="text-sm text-muted-foreground mt-2">Avg Confidence</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            AI Analysis Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="prose max-w-none">
            <p className="text-sm whitespace-pre-wrap">{report.summary}</p>
          </div>
        </CardContent>
      </Card>

      {Array.isArray(report.keyFindings) && report.keyFindings.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Key Findings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {report.keyFindings.map((finding: any, idx: number) => (
                <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-muted">
                  <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">
                    {idx + 1}
                  </div>
                  <p className="text-sm flex-1">
                    {typeof finding === 'string' ? finding : finding.description || finding.title || JSON.stringify(finding)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {report.recommendations && (
        <Card>
          <CardHeader>
            <CardTitle>Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{report.recommendations}</p>
          </CardContent>
        </Card>
      )}

      {Object.keys(eventTypes).length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Event Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(eventTypes).map(([type, count]) => (
                <div key={type} className="flex items-center justify-between">
                  <Badge variant="secondary">{type.replace(/_/g, ' ')}</Badge>
                  <span className="text-sm font-medium">{count} occurrences</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
