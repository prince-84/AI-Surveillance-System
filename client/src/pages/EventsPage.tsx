import { useQuery } from "@tanstack/react-query";
import type { Event, Video } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Clock, User, Car, Package, AlertTriangle, Users } from "lucide-react";

const eventTypeConfig: Record<string, { label: string; icon: any; color: string }> = {
  person_entered: { label: "Person Entered Area", icon: User, color: "bg-blue-500" },
  suspicious_movement: { label: "Suspicious Movement", icon: AlertTriangle, color: "bg-yellow-500" },
  multiple_people: { label: "Multiple People Detected", icon: Users, color: "bg-purple-500" },
  object_left_behind: { label: "Object Left Behind", icon: Package, color: "bg-red-500" },
  vehicle_detected: { label: "Vehicle Detected", icon: Car, color: "bg-green-500" },
  unknown_object: { label: "Unknown Object", icon: Package, color: "bg-gray-500" },
};

export default function EventsPage() {
  const [selectedVideo, setSelectedVideo] = useState<string>("all");
  const [selectedType, setSelectedType] = useState<string>("all");

  const { data: videos } = useQuery<Video[]>({
    queryKey: ["/api/videos"],
  });

  const { data: events, isLoading } = useQuery<Event[]>({
    queryKey: ["/api/events"],
  });

  const filteredEvents = events?.filter((event) => {
    if (selectedVideo !== "all" && event.videoId !== selectedVideo) return false;
    if (selectedType !== "all" && event.type !== selectedType) return false;
    return true;
  }) || [];

  const formatTimestamp = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Event Timeline</h1>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!events || events.length === 0) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Event Timeline</h1>
        <Card className="p-16">
          <div className="text-center">
            <Clock className="w-20 h-20 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="text-lg font-semibold mb-2">No events detected yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Upload and process a video to see detected events appear here
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Event Timeline</h1>
        <p className="text-muted-foreground">
          View all detected events with timestamp details
        </p>
      </div>

      <div className="sticky top-0 z-10 bg-background pb-4 flex gap-3 mb-6">
        <Select value={selectedVideo} onValueChange={setSelectedVideo}>
          <SelectTrigger className="w-64" data-testid="select-video-filter">
            <SelectValue placeholder="Filter by video" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Videos</SelectItem>
            {videos?.map((video) => (
              <SelectItem key={video.id} value={video.id}>
                {video.originalName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-64" data-testid="select-type-filter">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Event Types</SelectItem>
            {Object.entries(eventTypeConfig).map(([key, config]) => (
              <SelectItem key={key} value={key}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="relative">
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border" />
        
        <div className="space-y-0">
          {filteredEvents.map((event, index) => {
            const config = eventTypeConfig[event.type] || eventTypeConfig.unknown_object;
            const Icon = config.icon;
            
            return (
              <div
                key={event.id}
                className={`relative pl-14 py-4 ${index !== filteredEvents.length - 1 ? "border-b" : ""}`}
                data-testid={`event-item-${event.id}`}
              >
                <div className={`absolute left-4 w-5 h-5 rounded-full ${config.color} flex items-center justify-center`}>
                  <Icon className="w-3 h-3 text-white" />
                </div>
                
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <Badge variant="secondary" className="mb-2" data-testid={`badge-event-type-${event.type}`}>
                      {config.label}
                    </Badge>
                    <p className="text-sm font-medium">{event.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-mono text-muted-foreground">{formatTimestamp(event.timestamp)}</p>
                    <p className="text-xs text-muted-foreground">Frame {event.frameNumber}</p>
                  </div>
                </div>
                
                {event.thumbnailPath && (
                  <div className="mt-3 mb-3">
                    <img 
                      src={event.thumbnailPath} 
                      alt={`Event snapshot - ${event.description}`}
                      className="w-full rounded-lg border"
                      data-testid={`snapshot-${event.id}`}
                      loading="lazy"
                    />
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm mt-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Confidence</p>
                    <p className="font-medium">{event.confidence}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Detected</p>
                    <p className="font-medium">
                      {(() => {
                        const detections = Array.isArray(event.detections) ? event.detections : [];
                        const people = detections.filter((d: any) => d.class === 'person');
                        const vehicles = detections.filter((d: any) => 
                          d.class === 'car' || d.class === 'truck' || d.class === 'motorcycle' || d.class === 'bicycle'
                        );
                        const objects = detections.filter((d: any) => 
                          d.class === 'bag' || d.class === 'backpack' || d.class === 'suitcase'
                        );
                        
                        const parts = [];
                        if (people.length > 0) parts.push(`${people.length} ${people.length === 1 ? 'person' : 'people'}`);
                        if (vehicles.length > 0) parts.push(`${vehicles.length} ${vehicles.length === 1 ? 'vehicle' : 'vehicles'}`);
                        if (objects.length > 0) parts.push(`${objects.length} ${objects.length === 1 ? 'object' : 'objects'}`);
                        
                        return parts.length > 0 ? parts.join(', ') : `${detections.length} objects`;
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
