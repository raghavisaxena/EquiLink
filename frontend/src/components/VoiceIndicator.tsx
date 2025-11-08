import { motion } from "framer-motion";
import { Mic, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface VoiceIndicatorProps {
  isListening: boolean;
  isSpeaking: boolean;
  className?: string;
}

export const VoiceIndicator = ({ isListening, isSpeaking, className }: VoiceIndicatorProps) => {
  if (!isListening && !isSpeaking) return null;

  return (
    <div 
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg transition-colors",
        isListening && "bg-primary/20 border-2 border-primary",
        isSpeaking && "bg-secondary/20 border-2 border-secondary",
        className
      )}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {isListening && (
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [1, 0.7, 1],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="relative"
        >
          <div className="absolute inset-0 rounded-full bg-primary/30 animate-ping" />
          <Mic className="w-5 h-5 text-primary relative z-10" aria-hidden="true" />
        </motion.div>
      )}
      
      {isSpeaking && (
        <motion.div
          animate={{
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <Volume2 className="w-5 h-5 text-secondary" aria-hidden="true" />
        </motion.div>
      )}
      
      <span className={cn(
        "text-sm font-semibold",
        isListening && "text-primary",
        isSpeaking && "text-secondary"
      )}>
        {isListening && "Listening..."}
        {isSpeaking && "Speaking..."}
      </span>
    </div>
  );
};

