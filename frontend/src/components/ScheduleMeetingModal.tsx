import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface ScheduleMeetingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMeetingScheduled?: () => void;
}

const ScheduleMeetingModal = ({ open, onOpenChange, onMeetingScheduled }: ScheduleMeetingModalProps) => {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [time, setTime] = useState("09:00");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const generateMeetingCode = () => {
    return Math.random().toString(36).substring(2, 10).toUpperCase();
  };

  const handleSchedule = async () => {
    if (!date) {
      toast.error("Please select a date");
      return;
    }
    if (!showTimePicker) {
      setShowTimePicker(true);
      return;
    }
    if (!title.trim()) {
      toast.error("Please enter a meeting title");
      return;
    }

    setLoading(true);
    try {
      const [hours, minutes] = time.split(":");
      const scheduledDate = new Date(date);
      scheduledDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("You must be logged in to schedule a meeting");
        return;
      }

      const meetingCode = generateMeetingCode();

      const { error } = await supabase.from("meetings").insert({
        user_id: user.id,
        title: title.trim(),
        meeting_code: meetingCode,
        scheduled_at: scheduledDate.toISOString(),
      });

      if (error) throw error;

      toast.success("Meeting scheduled!", {
        description: `${date.toLocaleDateString()} at ${time}`,
      });
      
      onOpenChange(false);
      setShowTimePicker(false);
      setDate(new Date());
      setTime("09:00");
      setTitle("");
      
      if (onMeetingScheduled) {
        onMeetingScheduled();
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to schedule meeting");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Schedule a Meeting</DialogTitle>
          <DialogDescription>
            {!showTimePicker ? "Enter meeting details and select a date" : "Select a time"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {!showTimePicker ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="title">Meeting Title</Label>
                <Input
                  id="title"
                  placeholder="Team Standup, Client Call, etc."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-12"
                />
              </div>
              <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="rounded-md border w-full"
                disabled={(date) => date < new Date()}
              />
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="time">Time</Label>
                <input
                  id="time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full h-12 px-4 rounded-md border border-input bg-background"
                />
              </div>
            </div>
          )}
          <Button onClick={handleSchedule} className="w-full h-12" size="lg" disabled={loading}>
            {loading ? "Scheduling..." : !showTimePicker ? "Continue" : "Confirm Schedule"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ScheduleMeetingModal;
