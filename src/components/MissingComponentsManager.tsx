import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Plus, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  updateMissingComponents,
  addMissingComponent,
  removeMissingComponent,
} from "@/lib/order-management";

interface MissingComponentsManagerProps {
  orderId: string;
  orderCode: string;
  missingComponents: string[];
  onUpdate?: () => void;
}

export function MissingComponentsManager({
  orderId,
  orderCode,
  missingComponents,
  onUpdate,
}: MissingComponentsManagerProps) {
  const [open, setOpen] = useState(false);
  const [components, setComponents] = useState<string[]>(missingComponents || []);
  const [newComponent, setNewComponent] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Sync local state with prop when dialog opens or missingComponents changes
  useEffect(() => {
    if (open) {
      setComponents(missingComponents || []);
    }
  }, [open, missingComponents]);

  const handleAddComponent = () => {
    if (!newComponent.trim()) {
      toast({
        title: "Error",
        description: "Please enter a component name",
        variant: "destructive",
      });
      return;
    }

    if (components.includes(newComponent.trim())) {
      toast({
        title: "Error",
        description: "This component is already in the list",
        variant: "destructive",
      });
      return;
    }

    setComponents([...components, newComponent.trim()]);
    setNewComponent("");
  };

  const handleRemoveComponent = (component: string) => {
    setComponents(components.filter((c) => c !== component));
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      await updateMissingComponents(orderId, components);
      
      toast({
        title: "Success",
        description: "Missing components updated successfully",
      });
      
      setOpen(false);
      if (onUpdate) {
        onUpdate();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update missing components",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setComponents(missingComponents || []);
    setNewComponent("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={missingComponents.length > 0 ? "destructive" : "outline"}
          size="sm"
          className="gap-2"
        >
          <AlertCircle className="h-4 w-4" />
          {missingComponents.length > 0
            ? `${missingComponents.length} Missing`
            : "Manage Components"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Manage Missing Components</DialogTitle>
          <DialogDescription>
            Order: {orderCode}
            <br />
            Add or remove missing components that are causing production delays.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {/* Add new component */}
          <div className="space-y-2">
            <Label htmlFor="component">Add Missing Component</Label>
            <div className="flex gap-2">
              <Input
                id="component"
                placeholder="e.g., Rose extract, Glass bottles (500ml)"
                value={newComponent}
                onChange={(e) => setNewComponent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddComponent();
                  }
                }}
              />
              <Button
                type="button"
                size="icon"
                onClick={handleAddComponent}
                disabled={!newComponent.trim()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* List of components */}
          <div className="space-y-2">
            <Label>Missing Components ({components.length})</Label>
            {components.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm border rounded-lg bg-muted/20">
                No missing components. Production can proceed normally.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {components.map((component, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 border rounded-lg bg-status-missing/5 border-status-missing/20"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <AlertCircle className="h-4 w-4 text-status-missing flex-shrink-0" />
                      <span className="text-sm">{component}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveComponent(component)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}