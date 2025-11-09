import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  MessageSquare,
  Users,
  PhoneOff,
  Volume2,
  Subtitles,
  Type,
  Hand,
  MoreVertical,
  Share2,
  HandMetal,
  Send,
  X,
} from "lucide-react";
import { useMeeting } from "@/contexts/MeetingContext";
import { toggleMute, toggleVideo, startScreenShare, stopScreenShare } from "@/utils/meetingLogic";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useEffect, useRef, useCallback, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

interface MeetingControlsProps {
  localVideoRef: React.RefObject<HTMLVideoElement>;
  onLeave: () => void;
  preferences?: {
    disabilities?: string[];
    hasDisability?: boolean;
  };
}

export const MeetingControls = ({
  localVideoRef,
  onLeave,
  preferences,
}: MeetingControlsProps) => {
  const {
    isMuted,
    isVideoOff,
    isScreenSharing,
    toggleMute: toggleMuteContext,
    toggleVideo: toggleVideoContext,
    toggleScreenShare,
    toggleChat,
    toggleParticipants,
    addCaption,
    captions,
    showCaptions,
    textToSpeechEnabled,
    signLanguageEnabled,
    toggleCaptions,
    toggleTextToSpeech,
    toggleSignLanguage,
  } = useMeeting();

  const { speak, listen, isListening, stopListening } = useVoiceAssistant();
  const recognitionRef = useRef<any>(null);
  const textToSpeechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [showTTSChat, setShowTTSChat] = useState(false);
  const [ttsMessage, setTtsMessage] = useState("");
  const [ttsMessages, setTtsMessages] = useState<Array<{text: string, sender: string, timestamp: Date}>>([]);
  const [showAISummary, setShowAISummary] = useState(false);
  const [transcripts, setTranscripts] = useState<Array<{speaker: string, text: string, timestamp: Date}>>([]);
  const [summary, setSummary] = useState<{[key: string]: string[]}>({});

  const hasVisualImpairment = preferences?.disabilities?.includes("visual");
  const hasHearingImpairment = preferences?.disabilities?.includes("hearing");
  const hasMotorDisability = preferences?.disabilities?.includes("motor");

  // Initialize speech recognition for captions
  useEffect(() => {
    let recognition: any = null;
    let restartTimeout: NodeJS.Timeout | null = null;
    let isManualStop = false;
    let restartCount = 0;
    const MAX_RESTART_ATTEMPTS = 50;

    const startRecognition = () => {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      
      if (!SpeechRecognition) {
        toast.error("Speech recognition not supported in this browser");
        return;
      }

      if (recognition) {
        try {
          recognition.stop();
          recognition = null;
        } catch (e) {
          // Ignore errors when stopping
        }
      }

      recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true; // Enable interim results for responsiveness
      recognition.lang = "en-US";
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        console.log("✅ Speech recognition started successfully");
        restartCount = 0;
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        
        if (finalTranscript.trim().length > 0) {
          console.log("📝 Final Caption:", finalTranscript.trim());
          addCaption(finalTranscript.trim());
          
          // Add to transcripts for AI summary
          setTranscripts(prev => [...prev, {
            speaker: "You",
            text: finalTranscript.trim(),
            timestamp: new Date()
          }]);
        }
      };

      recognition.onerror = (event: any) => {
        console.error("❌ Speech recognition error:", event.error);
        
        // Ignore certain errors and continue
        if (event.error === 'no-speech' || event.error === 'audio-capture') {
          console.log("⚠️ No speech detected, continuing...");
          return;
        }
        
        // Don't restart on abort
        if (event.error === 'aborted') {
          return;
        }
        
        // Auto-restart on other errors if not manually stopped
        if (!isManualStop && restartCount < MAX_RESTART_ATTEMPTS) {
          restartCount++;
          if (restartTimeout) clearTimeout(restartTimeout);
          restartTimeout = setTimeout(() => {
            if (showCaptions && !isMuted && !isManualStop) {
              console.log(`🔄 Restarting recognition after error (attempt ${restartCount})...`);
              startRecognition();
            }
          }, 500);
        }
      };

      recognition.onend = () => {
        console.log("⏹️ Recognition ended");
        // Always restart if captions are still enabled
        if (showCaptions && !isMuted && !isManualStop && restartCount < MAX_RESTART_ATTEMPTS) {
          restartCount++;
          if (restartTimeout) clearTimeout(restartTimeout);
          restartTimeout = setTimeout(() => {
            console.log(`🔄 Auto-restarting recognition (attempt ${restartCount})...`);
            startRecognition();
          }, 100);
        }
      };

      try {
        recognition.start();
        recognitionRef.current = recognition;
      } catch (error: any) {
        console.error("Failed to start recognition:", error);
        if (error.message && error.message.includes('already started')) {
          // If already started, stop and restart
          recognition.stop();
          setTimeout(startRecognition, 200);
        }
      }
    };

    if (showCaptions && !isMuted) {
      isManualStop = false;
      restartCount = 0;
      startRecognition();
      toast.success("Live captions started - Speak now!");
    } else {
      isManualStop = true;
      if (restartTimeout) {
        clearTimeout(restartTimeout);
        restartTimeout = null;
      }
      if (recognition) {
        try {
          recognition.stop();
          recognition = null;
          if (showCaptions && isMuted) {
            toast.info("Captions paused while muted");
          }
        } catch (error) {
          console.error("Error stopping recognition:", error);
        }
      }
      if (recognitionRef.current) {
        recognitionRef.current = null;
      }
    }

    return () => {
      isManualStop = true;
      if (restartTimeout) {
        clearTimeout(restartTimeout);
      }
      if (recognition) {
        try {
          recognition.stop();
        } catch (error) {
          console.error("Error in cleanup:", error);
        }
      }
    };
  }, [showCaptions, isMuted, addCaption]);

  // Text-to-speech handler
  const handleTextToSpeech = useCallback((text: string) => {
    if (textToSpeechEnabled && 'speechSynthesis' in window) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.lang = "en-US";
      
      textToSpeechRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
  }, [textToSpeechEnabled]);

  // Listen for captions and read them aloud if TTS is enabled
  useEffect(() => {
    if (textToSpeechEnabled && captions.length > 0) {
      const lastCaption = captions[captions.length - 1];
      if (lastCaption) {
        handleTextToSpeech(lastCaption);
      }
    }
  }, [textToSpeechEnabled, captions, handleTextToSpeech]);

  // Auto-update summary when new transcripts arrive and summary is visible
  useEffect(() => {
    if (showAISummary && transcripts.length > 0) {
      // Use timeout to debounce and avoid infinite loops
      const timer = setTimeout(() => {
        generateAISummaryInternal();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [transcripts.length, showAISummary]);

  const generateAISummaryInternal = () => {
    if (transcripts.length === 0) {
      setSummary({});
      return;
    }

    console.log("Generating summary from", transcripts.length, "transcripts");

    // Group transcripts by speaker with name detection
    const summaryByName: {[key: string]: string[]} = {};
    let detectedName: string | null = null;
    
    transcripts.forEach((t, index) => {
      // Detect name patterns in the text
      const namePatterns = [
        /(?:my name is|i am|i'm|this is|call me)\s+([a-zA-Z]+)/i,
        /(?:hi|hello|hey),?\s+(?:i'?m|i am)\s+([a-zA-Z]+)/i,
        /([a-zA-Z]+)\s+(?:here|speaking)/i
      ];
      
      let speaker = t.speaker;
      
      // Check each pattern for name detection
      for (const pattern of namePatterns) {
        const match = t.text.match(pattern);
        if (match && match[1] && match[1].length > 1) {
          detectedName = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
          speaker = detectedName;
          break;
        }
      }
      
      // Use detected name for subsequent entries
      if (detectedName && speaker === "You") {
        speaker = detectedName;
      }
      
      if (!summaryByName[speaker]) {
        summaryByName[speaker] = [];
      }
      
      // Extract key points (complete sentences) and make them professional
      const sentences = t.text.match(/[^.!?]+[.!?]+/g) || [t.text];
      sentences.forEach(sentence => {
        let cleaned = sentence.trim();
        
        // Filter out name introduction sentences from summary
        const isNameIntro = namePatterns.some(pattern => pattern.test(cleaned));
        if (isNameIntro || cleaned.length < 5) {
          return;
        }
        
        // Make text more professional
        // Capitalize first letter
        cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        
        // Ensure proper ending punctuation
        if (!cleaned.match(/[.!?]$/)) {
          cleaned += '.';
        }
        
        // Convert informal phrases to professional ones
        const professionalReplacements = [
          [/\bgonna\b/gi, 'going to'],
          [/\bwanna\b/gi, 'want to'],
          [/\bkinda\b/gi, 'kind of'],
          [/\bsorta\b/gi, 'sort of'],
          [/\byeah\b/gi, 'Yes'],
          [/\bnope\b/gi, 'No'],
          [/\byep\b/gi, 'Yes'],
          [/\bok\b/gi, 'Okay'],
          [/\bbtw\b/gi, 'By the way'],
          [/\basap\b/gi, 'as soon as possible'],
        ];
        
        professionalReplacements.forEach(([pattern, replacement]) => {
          cleaned = cleaned.replace(pattern as RegExp, replacement as string);
        });
        
        // Add action verbs for better clarity
        if (!cleaned.match(/^(I|He|She|They|We|The|This|That|These|Those|My|Our|His|Her)/i)) {
          cleaned = `Discussed: ${cleaned}`;
        }
        
        summaryByName[speaker].push(cleaned);
      });
    });

    // Remove empty summaries
    Object.keys(summaryByName).forEach(key => {
      if (summaryByName[key].length === 0) {
        delete summaryByName[key];
      }
    });

    console.log("Summary generated:", summaryByName);
    setSummary(summaryByName);
  };

  const generateAISummary = () => {
    generateAISummaryInternal();
    toast.success("Summary refreshed");
  };

  const handleMute = () => {
    toggleMuteContext();
    toggleMute(!isMuted);
  };

  const handleVideo = () => {
    toggleVideoContext();
    toggleVideo(!isVideoOff);
  };

  const handleScreenShare = async () => {
    try {
      if (isScreenSharing) {
        await stopScreenShare(localVideoRef);
        toast.success("Screen sharing stopped");
      } else {
        await startScreenShare(localVideoRef);
        toast.success("Screen sharing started");
      }
      toggleScreenShare();
    } catch (error: any) {
      toast.error(error.message || "Failed to toggle screen share");
    }
  };

  const handleRaiseHand = () => {
    setIsHandRaised(!isHandRaised);
    if (!isHandRaised) {
      toast.success("Hand raised ✋");
      // You can add logic here to notify other participants
    } else {
      toast.info("Hand lowered");
    }
  };

  const handleTTSToggle = () => {
    setShowTTSChat(!showTTSChat);
    if (!showTTSChat) {
      toast.success("TTS Chat opened");
    }
  };

  const handleSendTTSMessage = () => {
    if (!ttsMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }

    // Add message to chat history
    const newMessage = {
      text: ttsMessage,
      sender: "You",
      timestamp: new Date()
    };
    setTtsMessages(prev => [...prev, newMessage]);

    // Add to transcripts for AI summary
    setTranscripts(prev => [...prev, {
      speaker: "You",
      text: ttsMessage,
      timestamp: new Date()
    }]);

    // In a real app, this would be sent via WebRTC/Socket to other participants
    // For now, simulate receiving it and speaking it
    toast.success("Message sent and will be spoken to others");

    // Clear input
    setTtsMessage("");

    // Simulate the other person receiving and hearing the message
    setTimeout(() => {
      speakMessage(ttsMessage);
    }, 500);
  };

  const speakMessage = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.lang = "en-US";
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendTTSMessage();
    }
  };

  const handleAISummaryToggle = () => {
    if (!showAISummary && transcripts.length > 0) {
      generateAISummary();
    } else if (!showAISummary) {
      toast.info("Start speaking to generate a summary");
    }
    setShowAISummary(!showAISummary);
  };

  const handleVoiceCommand = async () => {
    stopListening();
    try {
      await speak(
        "Voice command mode activated. You can control the meeting using your voice. " +
        "Say: 'Mute mic' or 'Unmute mic' to control your microphone. " +
        "Say: 'Turn off camera' or 'Turn on camera' to control your video. " +
        "Say: 'Show captions' or 'Hide captions' to toggle live captions. " +
        "Say: 'Enable sign to text' or 'Disable sign to text' to control sign language detection. " +
        "Say: 'Share screen' or 'Stop sharing' to control screen sharing. " +
        "Say: 'Raise hand' or 'Lower hand' to raise or lower your hand. " +
        "Say: 'Show participants' to view meeting participants. " +
        "Say: 'Open chat' or 'Show TTS chat' to open the text-to-speech chat. " +
        "Say: 'Leave meeting' or 'Exit' to end the call. " +
        "What would you like to do?"
      );
      const command = await listen({ timeout: 10000 });
      const normalized = command.toLowerCase().trim();

      // Microphone control
      if (normalized.includes("mute") && !normalized.includes("unmute")) {
        if (!isMuted) {
          handleMute();
          await speak("Microphone muted");
        } else {
          await speak("Microphone is already muted");
        }
      } else if (normalized.includes("unmute")) {
        if (isMuted) {
          handleMute();
          await speak("Microphone unmuted");
        } else {
          await speak("Microphone is already unmuted");
        }
      }
      
      // Camera control
      else if ((normalized.includes("turn off") || normalized.includes("disable") || normalized.includes("stop")) && 
               (normalized.includes("video") || normalized.includes("camera"))) {
        if (!isVideoOff) {
          handleVideo();
          await speak("Camera turned off");
        } else {
          await speak("Camera is already off");
        }
      } else if ((normalized.includes("turn on") || normalized.includes("enable") || normalized.includes("start")) && 
                 (normalized.includes("video") || normalized.includes("camera"))) {
        if (isVideoOff) {
          handleVideo();
          await speak("Camera turned on");
        } else {
          await speak("Camera is already on");
        }
      }
      
      // Captions control
      else if ((normalized.includes("show") || normalized.includes("enable") || normalized.includes("turn on")) && 
               normalized.includes("caption")) {
        if (!showCaptions) {
          toggleCaptions();
          await speak("Captions enabled");
        } else {
          await speak("Captions are already enabled");
        }
      } else if ((normalized.includes("hide") || normalized.includes("disable") || normalized.includes("turn off")) && 
                 normalized.includes("caption")) {
        if (showCaptions) {
          toggleCaptions();
          await speak("Captions disabled");
        } else {
          await speak("Captions are already disabled");
        }
      }
      
      // Sign language control
      else if ((normalized.includes("enable") || normalized.includes("turn on") || normalized.includes("start")) && 
               (normalized.includes("sign") || normalized.includes("gesture"))) {
        if (!signLanguageEnabled) {
          toggleSignLanguage();
          await speak("Sign language detection enabled");
        } else {
          await speak("Sign language detection is already enabled");
        }
      } else if ((normalized.includes("disable") || normalized.includes("turn off") || normalized.includes("stop")) && 
                 (normalized.includes("sign") || normalized.includes("gesture"))) {
        if (signLanguageEnabled) {
          toggleSignLanguage();
          await speak("Sign language detection disabled");
        } else {
          await speak("Sign language detection is already disabled");
        }
      }
      
      // Screen sharing control
      else if ((normalized.includes("share") || normalized.includes("start sharing")) && 
               (normalized.includes("screen") || normalized.includes("display"))) {
        if (!isScreenSharing) {
          handleScreenShare();
          await speak("Screen sharing started");
        } else {
          await speak("Screen is already being shared");
        }
      } else if ((normalized.includes("stop sharing") || normalized.includes("stop screen")) || 
                 (normalized.includes("stop") && normalized.includes("share"))) {
        if (isScreenSharing) {
          handleScreenShare();
          await speak("Screen sharing stopped");
        } else {
          await speak("Screen is not being shared");
        }
      }
      
      // Raise/lower hand
      else if (normalized.includes("raise") && normalized.includes("hand")) {
        if (!isHandRaised) {
          handleRaiseHand();
          await speak("Hand raised");
        } else {
          await speak("Hand is already raised");
        }
      } else if (normalized.includes("lower") && normalized.includes("hand")) {
        if (isHandRaised) {
          handleRaiseHand();
          await speak("Hand lowered");
        } else {
          await speak("Hand is not raised");
        }
      }
      
      // Participants and chat
      else if (normalized.includes("participant")) {
        toggleParticipants();
        await speak("Showing participants");
      } else if (normalized.includes("chat") || normalized.includes("tts")) {
        if (!showTTSChat) {
          handleTTSToggle();
          await speak("TTS chat opened");
        } else {
          await speak("TTS chat is already open");
        }
      }
      
      // Leave meeting
      else if (normalized.includes("leave") || normalized.includes("exit") || normalized.includes("end")) {
        await speak("Leaving meeting");
        setTimeout(() => onLeave(), 1000);
      }
      
      // Command not recognized
      else {
        await speak("Command not recognized. Please try again.");
        toast.info("Command not recognized. Try saying: mute mic, turn off camera, show captions, etc.");
      }
    } catch (error) {
      console.error("Voice command error:", error);
      toast.error("Voice command failed. Please try again.");
    }
  };

  const controls = [
    {
      icon: isMuted ? MicOff : Mic,
      label: "Mic",
      onClick: handleMute,
      variant: isMuted ? "destructive" : "default",
      ariaLabel: isMuted ? "Unmute microphone" : "Mute microphone",
    },
    {
      icon: isVideoOff ? VideoOff : Video,
      label: "Camera",
      onClick: handleVideo,
      variant: isVideoOff ? "destructive" : "default",
      ariaLabel: isVideoOff ? "Turn on camera" : "Turn off camera",
    },
    {
      icon: Subtitles,
      label: "Captions",
      onClick: toggleCaptions,
      variant: showCaptions ? "default" : "outline",
      ariaLabel: showCaptions ? "Hide captions" : "Show captions",
    },
    {
      icon: Hand,
      label: "Sign→Text",
      onClick: toggleSignLanguage,
      variant: signLanguageEnabled ? "default" : "outline",
      ariaLabel: signLanguageEnabled ? "Disable sign language" : "Enable sign language",
    },
    {
      icon: MessageSquare,
      label: "TTS Chat",
      onClick: handleTTSToggle,
      variant: showTTSChat ? "default" : "outline",
      ariaLabel: showTTSChat ? "Close TTS chat" : "Open TTS chat",
    },
    {
      icon: Monitor,
      label: "AI Summary",
      onClick: handleAISummaryToggle,
      variant: showAISummary ? "default" : "outline",
      ariaLabel: showAISummary ? "Close AI summary" : "Open AI summary",
    },
  ];

  return (
    <>
      {/* AI Summary Panel */}
      <AnimatePresence>
        {showAISummary && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-28 left-6 z-40 w-96"
          >
            <Card className="bg-[#2c2f3e]/95 backdrop-blur-xl border-gray-700 shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
                <div className="flex items-center gap-2">
                  <Monitor className="w-5 h-5 text-purple-400" />
                  <h3 className="font-semibold text-white">AI Meeting Summary</h3>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAISummary(false)}
                  className="h-8 w-8 p-0 hover:bg-gray-700/50"
                >
                  <X className="w-4 h-4 text-gray-400" />
                </Button>
              </div>

              {/* Summary Content */}
              <div className="px-4 py-3 max-h-96 overflow-y-auto">
                {Object.keys(summary).length === 0 ? (
                  <div className="text-center py-8">
                    <Monitor className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-400 text-sm mb-2 font-semibold">
                      AI Summary Ready
                    </p>
                    <p className="text-gray-500 text-xs mb-3">
                      {transcripts.length === 0 
                        ? "Enable captions and start speaking, or send TTS messages"
                        : "Processing your transcripts..."}
                    </p>
                    {transcripts.length === 0 && (
                      <div className="text-left bg-gray-800/50 rounded-lg p-3 mt-4 space-y-2">
                        <p className="text-gray-400 text-xs font-semibold">💡 Quick Tips:</p>
                        <ul className="text-gray-500 text-xs space-y-1">
                          <li>• Enable Captions button to start</li>
                          <li>• Introduce yourself: "My name is..."</li>
                          <li>• Or use TTS Chat to type messages</li>
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(summary).map(([speaker, points], index) => (
                      <motion.div
                        key={speaker}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="bg-purple-600/10 rounded-lg p-3 border border-purple-600/30"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 rounded-full bg-purple-600/30 flex items-center justify-center">
                            <span className="text-purple-300 font-bold text-sm">
                              {speaker.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <h4 className="font-semibold text-purple-300">{speaker}</h4>
                        </div>
                        <ul className="space-y-1.5 ml-10">
                          {points.slice(0, 5).map((point, idx) => (
                            <li key={idx} className="text-gray-300 text-sm flex items-start gap-2">
                              <span className="text-purple-400 mt-1">•</span>
                              <span className="flex-1">{point}</span>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-3 border-t border-gray-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <p className="text-gray-500 text-xs">
                    {transcripts.length} transcript{transcripts.length !== 1 ? 's' : ''} • Live
                  </p>
                </div>
                <Button
                  onClick={generateAISummary}
                  size="sm"
                  className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                  disabled={transcripts.length === 0}
                >
                  Refresh
                </Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TTS Chat Interface */}
      <AnimatePresence>
        {showTTSChat && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-28 right-6 z-40 w-96"
          >
          <Card className="bg-[#2c2f3e]/95 backdrop-blur-xl border-gray-700 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-400" />
                <h3 className="font-semibold text-white">Text-to-Speech Chat</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTTSChat(false)}
                className="h-8 w-8 p-0 hover:bg-gray-700/50"
              >
                <X className="w-4 h-4 text-gray-400" />
              </Button>
            </div>

            {/* Messages Area */}
            <div className="px-4 py-3 max-h-64 overflow-y-auto space-y-2">
              {ttsMessages.length === 0 ? (
                <div className="text-center py-8">
                  <Volume2 className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">
                    Type a message to send as voice
                  </p>
                  <p className="text-gray-500 text-xs mt-1">
                    Recipients will hear your message spoken aloud
                  </p>
                </div>
              ) : (
                ttsMessages.map((msg, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-blue-600/20 rounded-lg px-3 py-2 border border-blue-600/30"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-blue-400 text-xs font-semibold">{msg.sender}</span>
                      <span className="text-gray-500 text-xs">
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-white text-sm">{msg.text}</p>
                  </motion.div>
                ))
              )}
            </div>

            {/* Input Area */}
            <div className="px-4 py-3 border-t border-gray-700">
              <div className="flex items-center gap-2">
                <Input
                  value={ttsMessage}
                  onChange={(e) => setTtsMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Type message to speak..."
                  className="flex-1 bg-gray-700/50 border-gray-600 text-white placeholder:text-gray-400 focus:border-blue-500 focus:ring-blue-500"
                />
                <Button
                  onClick={handleSendTTSMessage}
                  size="icon"
                  className="h-10 w-10 bg-blue-600 hover:bg-blue-700 text-white"
                  disabled={!ttsMessage.trim()}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-gray-500 text-xs mt-2">
                💡 Press Enter to send • Your message will be spoken to others
              </p>
            </div>
          </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <TooltipProvider>
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex items-center justify-center gap-3 px-6 py-5 bg-[#2c2f3e]/90 backdrop-blur-xl"
        >
        <div className="flex items-center justify-center gap-3 max-w-7xl w-full">
          {controls.map((control, index) => (
            <Tooltip key={control.label}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="lg"
                  className={`flex flex-col items-center gap-1.5 h-auto py-2 px-4 rounded-lg hover:bg-gray-700/50 transition-all ${
                    control.variant === "default" ? "bg-gray-700/30" : ""
                  } ${control.variant === "destructive" ? "text-red-400 hover:bg-red-500/10" : "text-gray-300"}`}
                  onClick={control.onClick}
                  aria-label={control.ariaLabel}
                >
                  <control.icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{control.label.split(" ")[0]}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-gray-800 text-white border-gray-700">
                <p className="text-sm">{control.label}</p>
              </TooltipContent>
            </Tooltip>
          ))}

          {/* Voice Commands - Available to everyone */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="lg"
                className={`flex flex-col items-center gap-1.5 h-auto py-2 px-4 rounded-lg hover:bg-gray-700/50 transition-all ${
                  isListening ? "bg-blue-600/20 text-blue-400" : "text-gray-300"
                }`}
                onClick={handleVoiceCommand}
                aria-label="Use voice commands"
                disabled={isListening}
              >
                <Volume2 className={`w-5 h-5 ${isListening ? "animate-pulse" : ""}`} />
                <span className="text-xs font-medium">{isListening ? "Listening" : "Voice"}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-gray-800 text-white border-gray-700">
              <p className="text-sm font-semibold mb-1">Voice Commands</p>
              <p className="text-xs text-gray-400">Control meeting with voice</p>
            </TooltipContent>
          </Tooltip>

          {/* Three-dot menu for more options */}
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="lg"
                    className="flex flex-col items-center gap-1.5 h-auto py-2 px-4 rounded-lg hover:bg-gray-700/50 text-gray-300 transition-all"
                    aria-label="More options"
                  >
                    <MoreVertical className="w-5 h-5" />
                    <span className="text-xs font-medium">More</span>
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-gray-800 text-white border-gray-700">
                <p className="text-sm">More Options</p>
              </TooltipContent>
            </Tooltip>
            <DropdownMenuContent 
              align="end" 
              className="bg-[#2c2f3e] border-gray-700 text-white min-w-[200px]"
            >
              <DropdownMenuItem
                onClick={handleScreenShare}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-700/50 focus:bg-gray-700/50"
              >
                {isScreenSharing ? (
                  <>
                    <MonitorOff className="w-5 h-5 text-red-400" />
                    <span>Stop Sharing</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-5 h-5 text-blue-400" />
                    <span>Share Screen</span>
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleRaiseHand}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-700/50 focus:bg-gray-700/50"
              >
                <HandMetal className={`w-5 h-5 ${isHandRaised ? "text-yellow-400" : "text-gray-400"}`} />
                <span>{isHandRaised ? "Lower Hand" : "Raise Hand"}</span>
                {isHandRaised && <span className="ml-auto text-yellow-400">✋</span>}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={toggleParticipants}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-700/50 focus:bg-gray-700/50"
              >
                <Users className="w-5 h-5 text-purple-400" />
                <span>Show Participants</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="lg"
                className="flex flex-col items-center gap-1.5 h-auto py-2 px-4 rounded-lg bg-red-500/90 hover:bg-red-500 text-white transition-all"
                onClick={onLeave}
                aria-label="Leave meeting"
              >
                <PhoneOff className="w-5 h-5" />
                <span className="text-xs font-medium">Leave</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-red-600 text-white border-red-500">
              <p className="text-sm">Leave Meeting</p>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="lg"
                className="flex items-center gap-2 h-auto py-2.5 px-4 rounded-lg border border-gray-600 hover:bg-gray-700/50 text-gray-300 transition-all"
                onClick={async () => {
                  await speak(
                    "Welcome to EquiLink video meeting. All essential features are available with voice commands. " +
                    "To control your microphone, say 'Mute mic' or 'Unmute mic'. " +
                    "To control your camera, say 'Turn off camera' or 'Turn on camera'. " +
                    "To enable live captions for hearing-impaired participants, say 'Show captions' or 'Hide captions'. " +
                    "To enable sign language detection, say 'Enable sign to text' or 'Disable sign to text'. " +
                    "To share your screen, say 'Share screen' or 'Stop sharing'. " +
                    "To raise your hand, say 'Raise hand' or 'Lower hand'. " +
                    "To view participants, say 'Show participants'. " +
                    "To open text-to-speech chat, say 'Open chat' or 'Show TTS chat'. " +
                    "To end the call, say 'Leave meeting' or 'Exit'. " +
                    "You can also use the Voice Commands button to activate voice control mode. " +
                    "All these features ensure barrier-free communication for everyone."
                  );
                }}
                aria-label="Listen to instructions"
              >
                <Volume2 className="w-4 h-4" />
                <span className="text-xs font-medium">Listen Instructions</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-gray-800 text-white border-gray-700">
              <p className="text-sm">Listen to comprehensive voice instructions</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </motion.div>
    </TooltipProvider>
    </>
  );
};

