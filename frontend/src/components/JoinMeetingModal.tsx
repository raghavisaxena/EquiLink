import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface JoinMeetingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const JoinMeetingModal = ({ open, onOpenChange }: JoinMeetingModalProps) => {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");

  const handleJoin = () => {
    let code = meetingCode.trim();
    
    // Extract meeting ID from URL if pasted
    if (code.includes("/meeting/")) {
      code = code.split("/meeting/")[1].split("?")[0].split("#")[0];
    }
    
    if (!code) {
      toast.error("Please enter a meeting code");
      return;
    }
    
    toast.success("Joining meeting...", {
      description: `Code: ${code}`,
    });
    onOpenChange(false);
    setMeetingCode("");
    navigate(`/meeting/${code}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Join a Meeting</DialogTitle>
          <DialogDescription>
            Enter the meeting code or link to join
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Input
            placeholder="Enter meeting code"
            value={meetingCode}
            onChange={(e) => setMeetingCode(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && handleJoin()}
            className="h-12"
            autoFocus
          />
          <Button onClick={handleJoin} className="w-full h-12" size="lg">
            Join Meeting
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default JoinMeetingModal;
