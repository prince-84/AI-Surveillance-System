import { useQuery } from "@tanstack/react-query";
import type { Report, Video } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Calendar, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function ReportsPage() {
  const { data: reports, isLoading: reportsLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const { data: videos } = useQuery<Video[]>({
    queryKey: ["/api/videos"],
  });

  const getVideoName = (videoId: string) => {
    const video = videos?.find(v => v.id === videoId);
    return video?.originalName || "Unknown Video";
  };

  if (reportsLoading) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-8">AI Reports</h1>
        <div className="grid gap-6">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!reports || reports.length === 0) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-8">AI Reports</h1>
        <Card className="p-16">
          <div className="text-center">
            <FileText className="w-20 h-20 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="text-lg font-semibold mb-2">No reports generated yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Process a video to generate AI-powered incident reports with insights
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">AI Reports</h1>
        <p className="text-muted-foreground">
          AI-generated incident reports and analysis summaries
        </p>
      </div>

      <div className="grid gap-6">
        {reports.map((report) => (
          <Card key={report.id} className="hover-elevate" data-testid={`card-report-${report.id}`}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="mb-2">{getVideoName(report.videoId)}</CardTitle>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {new Date(report.generatedAt).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" />
                      {report.eventCount} events
                    </span>
                  </div>
                </div>
                <Link href={`/reports/${report.videoId}`}>
                  <Button variant="outline" size="sm" data-testid={`button-view-report-${report.id}`}>
                    View Full Report
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <h4 className="text-sm font-semibold mb-2">Summary</h4>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {report.summary}
                </p>
              </div>
              
              {Array.isArray(report.keyFindings) && report.keyFindings.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Key Findings</h4>
                  <div className="flex flex-wrap gap-2">
                    {report.keyFindings.slice(0, 5).map((finding: any, idx: number) => (
                      <Badge key={idx} variant="secondary">
                        {typeof finding === 'string' ? finding : finding.title || finding.type || 'Finding'}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
