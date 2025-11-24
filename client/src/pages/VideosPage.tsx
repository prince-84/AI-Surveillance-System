import { useQuery } from "@tanstack/react-query";
import type { Video } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Video as VideoIcon, Eye, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Link } from "wouter";

export default function VideosPage() {
  const { data: videos, isLoading } = useQuery<Video[]>({
    queryKey: ["/api/videos"],
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", icon: any }> = {
      uploading: { variant: "secondary", icon: Loader2 },
      processing: { variant: "default", icon: Loader2 },
      completed: { variant: "outline", icon: CheckCircle2 },
      failed: { variant: "destructive", icon: XCircle },
    };
    
    const config = variants[status] || variants.completed;
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="gap-1" data-testid={`badge-status-${status}`}>
        <Icon className={`w-3 h-3 ${status === "processing" || status === "uploading" ? "animate-spin" : ""}`} />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-8">Processed Videos</h1>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-48 w-full rounded-lg" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-8">Processed Videos</h1>
        <Card className="p-16">
          <div className="text-center">
            <VideoIcon className="w-20 h-20 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="text-lg font-semibold mb-2">No videos uploaded yet</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
              Upload your first surveillance video to start analyzing events and generating reports
            </p>
            <Link href="/">
              <Button data-testid="button-upload-first">Upload Video</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Processed Videos</h1>
        <p className="text-muted-foreground">
          View all uploaded videos and their processing status
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => (
          <Card key={video.id} className="overflow-hidden hover-elevate" data-testid={`card-video-${video.id}`}>
            <CardHeader className="p-0">
              <div className="aspect-video bg-muted flex items-center justify-center relative">
                {video.thumbnailPath ? (
                  <img 
                    src={video.thumbnailPath} 
                    alt={video.originalName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <VideoIcon className="w-16 h-16 text-muted-foreground" />
                )}
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/60 to-transparent">
                  <p className="text-white font-medium truncate">{video.originalName}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                {getStatusBadge(video.status)}
                <span className="text-xs text-muted-foreground font-mono">
                  {new Date(video.uploadedAt).toLocaleDateString()}
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm mb-4">
                <div>
                  <p className="text-muted-foreground text-xs">Size</p>
                  <p className="font-medium">{(video.fileSize / (1024 * 1024)).toFixed(1)} MB</p>
                </div>
                {video.duration && (
                  <div>
                    <p className="text-muted-foreground text-xs">Duration</p>
                    <p className="font-medium">{Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}</p>
                  </div>
                )}
              </div>

              {video.status === "completed" && (
                <div className="flex gap-2">
                  <Link href={`/events?videoId=${video.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full" data-testid={`button-view-events-${video.id}`}>
                      <Clock className="w-4 h-4 mr-2" />
                      Events
                    </Button>
                  </Link>
                  <Link href={`/reports/${video.id}`} className="flex-1">
                    <Button variant="default" size="sm" className="w-full" data-testid={`button-view-report-${video.id}`}>
                      <Eye className="w-4 h-4 mr-2" />
                      Report
                    </Button>
                  </Link>
                </div>
              )}
              
              {video.status === "failed" && video.errorMessage && (
                <p className="text-xs text-destructive mt-2">{video.errorMessage}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
