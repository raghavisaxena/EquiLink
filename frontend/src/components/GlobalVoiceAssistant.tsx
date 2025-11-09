import { useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";
import { toast } from "sonner";

interface VoiceCommand {
  keywords: string[];
  action: () => void;
  description: string;
}

interface GlobalVoiceAssistantProps {
  commands?: VoiceCommand[];
  onListenInstructions?: () => void;
}

export const GlobalVoiceAssistant = ({ commands = [], onListenInstructions }: GlobalVoiceAssistantProps) => {
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const location = useLocation();

  // Handle Ctrl+V shortcut to toggle assistant
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === 'v') {
        event.preventDefault();
        handleListenInstructions();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleListenInstructions = useCallback(async () => {
    if (isListening || isSpeaking) {
      stopListening();
      return;
    }

    if (onListenInstructions) {
      onListenInstructions();
    } else {
      // Default instructions based on page
      await speak("Voice assistant activated. Say a command or press Control plus V to deactivate.");
    }
  }, [isListening, isSpeaking, onListenInstructions, speak, stopListening]);

  const handleVoiceCommand = useCallback(async () => {
    try {
      const command = await listen({ timeout: 10000 });
      const normalized = command.toLowerCase().trim();

      // Check custom commands
      for (const cmd of commands) {
        if (cmd.keywords.some(keyword => normalized.includes(keyword))) {
          cmd.action();
          return;
        }
      }

      toast.error("Command not recognized. Please try again.");
    } catch (error) {
      console.error("Voice command error:", error);
    }
  }, [commands, listen]);

  return (
    <Button
      variant="outline"
      size="lg"
      onClick={handleListenInstructions}
      className={`fixed bottom-6 right-6 z-50 rounded-full w-14 h-14 shadow-lg ${
        isListening ? "bg-primary text-primary-foreground animate-pulse" : ""
      } ${isSpeaking ? "bg-secondary text-secondary-foreground" : ""}`}
      aria-label="Voice Assistant - Press Ctrl+V"
      title="Voice Assistant (Ctrl+V)"
    >
      <Volume2 className={`w-6 h-6 ${isListening ? "animate-bounce" : ""}`} />
    </Button>
  );
};

export default GlobalVoiceAssistant;
