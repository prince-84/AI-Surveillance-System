import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCameraConfigSchema, type CameraConfig } from "@shared/schema";
import { z } from "zod";
import { Plus, Video, Edit, Trash2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const formSchema = insertCameraConfigSchema.extend({
  name: z.string().min(1, "Camera name is required"),
  rtspUrl: z.string().url("Must be a valid RTSP URL").startsWith("rtsp://", "Must start with rtsp://"),
  recordingInterval: z.number().min(60, "Minimum 60 seconds").max(7200, "Maximum 2 hours"),
  isActive: z.number().min(0).max(1),
});

type FormValues = z.infer<typeof formSchema>;

export default function CamerasPage() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState<CameraConfig | null>(null);

  const { data: cameras, isLoading } = useQuery<CameraConfig[]>({
    queryKey: ["/api/cameras"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      return await apiRequest("/api/cameras", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cameras"] });
      setIsDialogOpen(false);
      toast({ title: "Camera added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add camera", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<FormValues> }) => {
      return await apiRequest(`/api/cameras/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cameras"] });
      setIsDialogOpen(false);
      setEditingCamera(null);
      toast({ title: "Camera updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update camera", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest(`/api/cameras/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cameras"] });
      toast({ title: "Camera deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete camera", variant: "destructive" });
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: editingCamera?.name || "",
      rtspUrl: editingCamera?.rtspUrl || "",
      recordingInterval: editingCamera?.recordingInterval || 600,
      isActive: editingCamera?.isActive || 1,
    },
  });

  const onSubmit = (data: FormValues) => {
    if (editingCamera) {
      updateMutation.mutate({ id: editingCamera.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (camera: CameraConfig) => {
    setEditingCamera(camera);
    form.reset({
      name: camera.name,
      rtspUrl: camera.rtspUrl,
      recordingInterval: camera.recordingInterval,
      isActive: camera.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleAddNew = () => {
    setEditingCamera(null);
    form.reset({
      name: "",
      rtspUrl: "",
      recordingInterval: 600,
      isActive: 1,
    });
    setIsDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Camera Configuration</h1>
          <p className="text-muted-foreground mt-1">
            Manage RTSP cameras for automatic surveillance recording
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleAddNew} data-testid="button-add-camera">
              <Plus className="w-4 h-4 mr-2" />
              Add Camera
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingCamera ? "Edit Camera" : "Add New Camera"}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Camera Name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Front Door Camera"
                          data-testid="input-camera-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rtspUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>RTSP URL</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="rtsp://username:password@192.168.1.100:554/stream"
                          data-testid="input-rtsp-url"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="recordingInterval"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Recording Interval (seconds)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="number"
                          min={60}
                          max={7200}
                          onChange={(e) => field.onChange(parseInt(e.target.value))}
                          data-testid="input-recording-interval"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-md border p-4">
                      <div className="space-y-0.5">
                        <FormLabel>Active</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Enable automatic recording from this camera
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value === 1}
                          onCheckedChange={(checked) => field.onChange(checked ? 1 : 0)}
                          data-testid="switch-camera-active"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    data-testid="button-submit-camera"
                  >
                    {editingCamera ? "Update" : "Add"} Camera
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {!cameras || cameras.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Video className="w-12 h-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
              No cameras configured. Add your first RTSP camera to start automatic recording.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cameras.map((camera) => (
            <Card key={camera.id} data-testid={`card-camera-${camera.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="flex items-center gap-2">
                      <Video className="w-5 h-5" />
                      {camera.name}
                    </CardTitle>
                    <CardDescription className="mt-2">
                      Recording every {camera.recordingInterval} seconds
                    </CardDescription>
                  </div>
                  <div className={`px-2 py-1 rounded-full text-xs ${camera.isActive === 1 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {camera.isActive === 1 ? 'Active' : 'Inactive'}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="text-sm">
                    <span className="text-muted-foreground">RTSP URL:</span>
                    <p className="font-mono text-xs truncate mt-1">{camera.rtspUrl}</p>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(camera)}
                      data-testid={`button-edit-${camera.id}`}
                    >
                      <Edit className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (confirm(`Delete camera "${camera.name}"?`)) {
                          deleteMutation.mutate(camera.id);
                        }
                      }}
                      data-testid={`button-delete-${camera.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
