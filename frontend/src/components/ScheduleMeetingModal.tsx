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
import { auth } from "@/firebaseConfig";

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
  const [generatedMeetingCode, setGeneratedMeetingCode] = useState("");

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

      // Get current Firebase user
      const currentUser = auth.currentUser;
      if (!currentUser) {
        toast.error("You must be logged in to schedule a meeting");
        return;
      }

      const meetingCode = generateMeetingCode();
      setGeneratedMeetingCode(meetingCode);

      const meetingData = {
        user_id: currentUser.uid,
        title: title.trim(),
        meeting_code: meetingCode,
        scheduled_at: scheduledDate.toISOString(),
      };

      // Save to localStorage
      const storageKey = `scheduledMeetings_${currentUser.uid}`;
      const existingMeetings = JSON.parse(localStorage.getItem(storageKey) || "[]");
      existingMeetings.push(meetingData);
      localStorage.setItem(storageKey, JSON.stringify(existingMeetings));

      const meetingLink = `${window.location.origin}/meeting/${meetingCode}`;
      
      // Copy meeting link to clipboard
      navigator.clipboard.writeText(meetingLink);

      toast.success("Meeting scheduled!", {
        description: `${date.toLocaleDateString()} at ${time}. Link copied to clipboard!`,
      });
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
            {generatedMeetingCode 
              ? "Meeting scheduled successfully!" 
              : !showTimePicker 
              ? "Enter meeting details and select a date" 
              : "Select a time"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {generatedMeetingCode ? (
            <div className="space-y-4">
              <div className="p-4 bg-accent rounded-lg space-y-2">
                <div>
                  <Label className="text-sm text-muted-foreground">Meeting Title</Label>
                  <p className="font-semibold">{title}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Date & Time</Label>
                  <p className="font-semibold">{date?.toLocaleDateString()} at {time}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Room ID</Label>
                  <p className="font-mono font-bold text-primary">{generatedMeetingCode}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Meeting Link</Label>
                  <p className="text-sm break-all text-muted-foreground">
                    {window.location.origin}/meeting/{generatedMeetingCode}
                  </p>
                </div>
              </div>
              <Button 
                onClick={() => {
                  onOpenChange(false);
                  setShowTimePicker(false);
                  setDate(new Date());
                  setTime("09:00");
                  setTitle("");
                  setGeneratedMeetingCode("");
                  if (onMeetingScheduled) {
                    onMeetingScheduled();
                  }
                }} 
                className="w-full h-12" 
                size="lg"
              >
                Done
              </Button>
            </div>
          ) : !showTimePicker ? (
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
              <Button onClick={handleSchedule} className="w-full h-12" size="lg" disabled={loading}>
                {loading ? "Scheduling..." : "Continue"}
              </Button>
            </>
          ) : (
            <>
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
              <Button onClick={handleSchedule} className="w-full h-12" size="lg" disabled={loading}>
                {loading ? "Scheduling..." : "Confirm Schedule"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ScheduleMeetingModal;
