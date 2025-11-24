import { useQuery } from "@tanstack/react-query";
import type { Report, Video } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { FileText, Calendar, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export default function ReportsPage() {
  const [dateFilter, setDateFilter] = useState<string>("");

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

  const getVideoDate = (videoId: string) => {
    const video = videos?.find(v => v.id === videoId);
    return video?.recordedAt;
  };

  const filteredReports = reports?.filter((report) => {
    if (dateFilter) {
      const videoDate = getVideoDate(report.videoId);
      if (videoDate) {
        const recordedDate = new Date(videoDate).toISOString().split('T')[0];
        if (recordedDate !== dateFilter) return false;
      }
    }
    return true;
  }) || [];

  if (reportsLoading) {
    return (
      <div className="container mx-auto p-6 max-w-5xl">
        <h1 className="text-3xl font-bold mb-6">AI Reports</h1>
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
      <div className="container mx-auto p-6 max-w-5xl">
        <h1 className="text-3xl font-bold mb-6">AI Reports</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileText className="w-16 h-16 mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No reports generated yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md">
              Process videos to generate AI-powered incident reports
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">AI Reports</h1>
        <p className="text-muted-foreground">
          AI-generated incident reports and analysis summaries
        </p>
      </div>

      <div className="mb-6">
        <div className="relative max-w-xs">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            placeholder="Filter by date"
            className="pl-10"
            data-testid="input-date-filter"
          />
        </div>
      </div>

      <div className="grid gap-6">
        {filteredReports.map((report) => (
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
