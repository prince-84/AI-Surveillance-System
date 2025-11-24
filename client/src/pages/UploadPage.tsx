import { useState } from "react";
import { Upload, CheckCircle2, Video, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

export default function UploadPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  const [rtspUrl, setRtspUrl] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [endDateTime, setEndDateTime] = useState("");

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("video", file);
      
      const response = await fetch("/api/videos/upload", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error("Upload failed");
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Upload successful",
        description: "Your video is being processed. Check the Videos page for status.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      setSelectedFile(null);
      setLocation("/videos");
    },
    onError: () => {
      toast({
        title: "Upload failed",
        description: "There was an error uploading your video. Please try again.",
        variant: "destructive",
      });
    },
  });

  const rtspMutation = useMutation({
    mutationFn: async (data: { rtspUrl: string; startDateTime: string; endDateTime: string }) => {
      const response = await apiRequest("POST", "/api/videos/rtsp", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Processing started",
        description: "RTSP stream is being downloaded and processed. Check the Videos page for status.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      setRtspUrl("");
      setStartDateTime("");
      setEndDateTime("");
      setLocation("/videos");
    },
    onError: (error: any) => {
      // Show specific error message from backend if available
      const errorMessage = error?.message || "There was an error processing the RTSP stream. Please check your URL and try again.";
      toast({
        title: "RTSP Download Failed",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = () => {
    if (selectedFile) {
      uploadMutation.mutate(selectedFile);
    }
  };

  const handleRtspSubmit = () => {
    if (rtspUrl && startDateTime && endDateTime) {
      rtspMutation.mutate({ rtspUrl, startDateTime, endDateTime });
    } else {
      toast({
        title: "Missing information",
        description: "Please fill in all fields: RTSP URL, start date/time, and end date/time.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Upload Video</h1>
        <p className="text-muted-foreground">
          Upload a recorded RTSP video (MP4 format) for AI-powered analysis
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Video Source</CardTitle>
          <CardDescription>
            Upload a file or connect to an RTSP camera stream with date/time range
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="file" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="file" data-testid="tab-file-upload">
                <Upload className="w-4 h-4 mr-2" />
                File Upload
              </TabsTrigger>
              <TabsTrigger value="rtsp" data-testid="tab-rtsp-stream">
                <Video className="w-4 h-4 mr-2" />
                RTSP Stream
              </TabsTrigger>
            </TabsList>

            <TabsContent value="file" className="mt-0">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              min-h-64 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-12
              transition-colors cursor-pointer
              ${isDragging ? "border-primary bg-primary/5" : "border-border hover-elevate"}
            `}
            onClick={() => document.getElementById("file-input")?.click()}
            data-testid="dropzone-upload"
          >
            {selectedFile ? (
              <div className="text-center">
                <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-primary" />
                <p className="text-lg font-semibold mb-2">{selectedFile.name}</p>
                <p className="text-sm text-muted-foreground mb-4">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            ) : (
              <div className="text-center">
                <Upload className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-lg font-semibold mb-2">Drop your video here</p>
                <p className="text-sm text-muted-foreground mb-4">
                  or click to browse files
                </p>
                <p className="text-xs text-muted-foreground">
                  MP4, RTSP supported
                </p>
              </div>
            )}
            <input
              id="file-input"
              type="file"
              accept="video/mp4,video/*"
              onChange={handleFileChange}
              className="hidden"
              data-testid="input-file"
            />
          </div>

          {selectedFile && (
            <div className="mt-6 flex gap-3">
              <Button
                onClick={handleUpload}
                disabled={uploadMutation.isPending}
                className="flex-1"
                data-testid="button-upload"
              >
                {uploadMutation.isPending ? "Uploading..." : "Upload & Analyze"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setSelectedFile(null)}
                disabled={uploadMutation.isPending}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
            </div>
          )}
            </TabsContent>

            <TabsContent value="rtsp" className="mt-0">
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="rtsp-url">RTSP URL</Label>
                  <Input
                    id="rtsp-url"
                    type="text"
                    placeholder="rtsp://admin:password@camera-ip:554/Streaming/tracks/..."
                    value={rtspUrl}
                    onChange={(e) => setRtspUrl(e.target.value)}
                    data-testid="input-rtsp-url"
                  />
                  <p className="text-xs text-muted-foreground">
                    Example: rtsp://admin:HIK@2025@58.65.197.109:554/Streaming/tracks/2401
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="start-datetime">
                      <Calendar className="w-4 h-4 inline mr-2" />
                      Start Date & Time
                    </Label>
                    <Input
                      id="start-datetime"
                      type="datetime-local"
                      value={startDateTime}
                      onChange={(e) => setStartDateTime(e.target.value)}
                      data-testid="input-start-datetime"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="end-datetime">
                      <Calendar className="w-4 h-4 inline mr-2" />
                      End Date & Time
                    </Label>
                    <Input
                      id="end-datetime"
                      type="datetime-local"
                      value={endDateTime}
                      onChange={(e) => setEndDateTime(e.target.value)}
                      data-testid="input-end-datetime"
                    />
                  </div>
                </div>

                <Button
                  onClick={handleRtspSubmit}
                  disabled={rtspMutation.isPending || !rtspUrl || !startDateTime || !endDateTime}
                  className="w-full"
                  data-testid="button-process-rtsp"
                >
                  {rtspMutation.isPending ? "Processing..." : "Download & Analyze Stream"}
                </Button>

                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>How it works:</strong> Enter your RTSP camera URL and select the date/time range you want to analyze. The system will download that specific video segment and process it using AI to detect events and generate an incident report.
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">1. Upload</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Upload your recorded surveillance video in MP4 format
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">2. Process</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                AI analyzes frames to detect people, vehicles, and objects
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">3. Review</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                View detected events and AI-generated incident reports
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
