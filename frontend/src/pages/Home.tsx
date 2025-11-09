import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Video, UserPlus, Calendar, LogOut, Mic, Settings, CalendarDays, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { signOut } from "firebase/auth";
import { auth, db } from "@/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import JoinMeetingModal from "@/components/JoinMeetingModal";
import ScheduleMeetingModal from "@/components/ScheduleMeetingModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const Home = () => {
  const navigate = useNavigate();
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const [user, setUser] = useState<any>(null);
  const [voiceAssistantEnabled, setVoiceAssistantEnabled] = useState(true);
  const voiceProcessedRef = useRef(false);
  const autoStartedRef = useRef(false);
  const voiceEnabledRef = useRef(true); // Ref to track enabled state for loop

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        navigate("/login");
        return;
      }

      // Check if onboarding is complete
      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        
        // If document doesn't exist or onboarding is not complete, redirect to onboarding
        if (!userDoc.exists() || !userDoc.data()?.onboardingComplete) {
          navigate("/onboarding");
          return;
        }
        
        // Onboarding is complete, set user
        setUser(user);
      } catch (error) {
        console.error("Error checking onboarding status:", error);
        // On error, redirect to onboarding to be safe
        navigate("/onboarding");
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully");
      navigate("/");
    } catch (error: any) {
      toast.error(error.message || "Failed to logout");
    }
  };

  const handleStartMeeting = () => {
    const meetingId = Math.random().toString(36).substring(7);
    toast.success("Meeting started!", {
      description: `Meeting ID: ${meetingId}`,
    });
    navigator.clipboard.writeText(`${window.location.origin}/meeting/${meetingId}`);
    navigate(`/meeting/${meetingId}`);
  };

  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showScheduledMeetings, setShowScheduledMeetings] = useState(false);
  const [scheduledMeetings, setScheduledMeetings] = useState<any[]>([]);

  const handleJoinMeeting = () => {
    setShowJoinModal(true);
  };

  const handleScheduleMeeting = () => {
    setShowScheduleModal(true);
  };

  const loadScheduledMeetings = async () => {
    if (!user) return;
    
    try {
      // For now, we'll use localStorage 
      // In production, this would load from Firestore/Supabase
      const saved = localStorage.getItem(`scheduledMeetings_${user.uid}`);
      if (saved) {
        setScheduledMeetings(JSON.parse(saved));
      }
    } catch (error) {
      console.error("Error loading scheduled meetings:", error);
    }
  };

  const handleViewScheduledMeetings = () => {
    loadScheduledMeetings();
    setShowScheduledMeetings(true);
  };

  const handleMeetingScheduled = () => {
    loadScheduledMeetings();
  };

  // Normalize spoken text
  const normalizeSpokenText = (text: string): string => {
    return text.toLowerCase().trim();
  };

  // Map spoken command to action
  const mapSpokenToAction = (spokenText: string): string | null => {
    const normalized = normalizeSpokenText(spokenText);
    if (normalized.includes("start") && normalized.includes("meeting")) return "start";
    if (normalized.includes("join") && normalized.includes("meeting")) return "join";
    if (normalized.includes("schedule") && normalized.includes("meeting")) return "schedule";
    if (normalized.includes("start")) return "start";
    if (normalized.includes("join")) return "join";
    if (normalized.includes("schedule")) return "schedule";
    return null;
  };

  // Auto-start voice assistant on page load
  useEffect(() => {
    const startVoiceAssistant = async () => {
      if (user && !autoStartedRef.current && voiceAssistantEnabled) {
        autoStartedRef.current = true;
        voiceEnabledRef.current = true; // Sync ref with state
        
        setTimeout(async () => {
          try {
            await speak("Welcome to EquiLink. You can say Start a Meeting, Join a Meeting, or Schedule a Meeting. You can disable voice assistance using the voice toggle button.");
            
            // Start listening only if still enabled
            if (voiceEnabledRef.current) {
              handleVoiceCommands();
            }
          } catch (error) {
            console.error("Voice assistant auto-start error:", error);
          }
        }, 1000);
      }
    };

    startVoiceAssistant();
  }, [user, voiceAssistantEnabled]);

  // Voice command listener loop
  const handleVoiceCommands = async () => {
    if (!voiceEnabledRef.current) {
      console.log('Voice assistant disabled, stopping loop');
      return;
    }

    try {
      const answer = await listen({ timeout: 10000 });
      const action = mapSpokenToAction(answer);
      
      if (action === "start") {
        await speak("Starting a new meeting");
        handleStartMeeting();
      } else if (action === "join") {
        await speak("Opening join meeting dialog");
        handleJoinMeeting();
      } else if (action === "schedule") {
        await speak("Opening schedule meeting dialog");
        handleScheduleMeeting();
      } else if (answer.toLowerCase().includes("logout") || answer.toLowerCase().includes("log out")) {
        await speak("Logging out");
        handleLogout();
      } else if (answer.toLowerCase().includes("stop") || answer.toLowerCase().includes("disable")) {
        voiceEnabledRef.current = false;
        setVoiceAssistantEnabled(false);
        stopListening();
        await speak("Voice assistance disabled");
        return; // Exit loop
      } else {
        await speak("Say Start a Meeting, Join a Meeting, or Schedule a Meeting");
        // Continue listening only if still enabled
        if (voiceEnabledRef.current) {
          setTimeout(() => handleVoiceCommands(), 500);
        }
      }
    } catch (error) {
      // Timeout or error - restart listening if voice assistant is still enabled
      if (voiceEnabledRef.current) {
        setTimeout(() => handleVoiceCommands(), 1000);
      }
    }
  };

  // Toggle voice assistant
  const toggleVoiceAssistant = async () => {
    const newState = !voiceAssistantEnabled;
    
    // Update both state and ref
    setVoiceAssistantEnabled(newState);
    voiceEnabledRef.current = newState;

    if (newState) {
      console.log('Enabling voice assistant');
      await speak("Voice assistance enabled. Say Start a Meeting, Join a Meeting, or Schedule a Meeting.");
      handleVoiceCommands();
    } else {
      console.log('Disabling voice assistant');
      // Stop all voice activity
      stopListening();
      window.speechSynthesis.cancel();
      
      // Speak after a small delay to ensure previous operations are stopped
      setTimeout(async () => {
        await speak("Voice assistance disabled. Click the button to re-enable.");
      }, 100);
    }
  };

  const actionCards = [
    {
      icon: Video,
      title: "Start a Meeting",
      description: "Create a new meeting instantly",
      action: handleStartMeeting,
      gradient: "from-primary to-primary/80",
    },
    {
      icon: UserPlus,
      title: "Join a Meeting",
      description: "Enter a meeting code to join",
      action: handleJoinMeeting,
      gradient: "from-secondary to-secondary/80",
    },
    {
      icon: Calendar,
      title: "Schedule a Meeting",
      description: "Plan a meeting for later",
      action: handleScheduleMeeting,
      gradient: "from-accent-foreground to-accent-foreground/80",
    },
  ];

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-accent/10 to-background">
      <nav className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            EquiLink
          </h1>
          <div className="flex items-center gap-3">
            {/* Voice Assistant Toggle */}
            <Button
              onClick={toggleVoiceAssistant}
              size="sm"
              variant={voiceAssistantEnabled ? "default" : "outline"}
              className="gap-2"
              aria-label={voiceAssistantEnabled ? "Disable voice assistant" : "Enable voice assistant"}
            >
              {voiceAssistantEnabled ? (
                <>
                  <Volume2 className={`w-4 h-4 ${isListening ? "animate-pulse" : ""}`} />
                  <span className="hidden sm:inline">Voice ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span className="hidden sm:inline">Voice OFF</span>
                </>
              )}
            </Button>
            
            {/* Profile Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar>
                    <AvatarFallback className="bg-primary/10">
                      <svg className="w-5 h-5 text-primary" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => navigate("/onboarding")} className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Preferences</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleViewScheduledMeetings} className="cursor-pointer">
                  <CalendarDays className="mr-2 h-4 w-4" />
                  <span>Scheduled Meetings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-4 text-foreground">
            Welcome back! 👋
          </h2>
          <p className="text-lg text-muted-foreground">
            Connect with anyone, anywhere, accessibly
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {actionCards.map((card, index) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <Card
                className="p-8 cursor-pointer group hover:shadow-[var(--shadow-elegant)] transition-all duration-300 relative overflow-hidden h-full"
                onClick={card.action}
              >
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex flex-col items-center text-center gap-4"
                >
                  <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${card.gradient} flex items-center justify-center group-hover:animate-bounce-subtle`}>
                    <card.icon className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold mb-2 text-foreground">{card.title}</h3>
                    <p className="text-muted-foreground">{card.description}</p>
                  </div>
                </motion.div>
              </Card>
            </motion.div>
          ))}
        </div>
      </main>

      <JoinMeetingModal open={showJoinModal} onOpenChange={setShowJoinModal} />
      <ScheduleMeetingModal 
        open={showScheduleModal} 
        onOpenChange={setShowScheduleModal}
        onMeetingScheduled={handleMeetingScheduled}
      />

      {/* Scheduled Meetings Dialog */}
      {showScheduledMeetings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card rounded-lg shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
          >
            <div className="p-6 border-b">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Scheduled Meetings</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowScheduledMeetings(false)}
                >
                  ✕
                </Button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {scheduledMeetings.length === 0 ? (
                <div className="text-center py-12">
                  <CalendarDays className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                  <p className="text-lg text-muted-foreground">No scheduled meetings yet</p>
                  <Button
                    onClick={() => {
                      setShowScheduledMeetings(false);
                      setShowScheduleModal(true);
                    }}
                    className="mt-4"
                  >
                    Schedule a Meeting
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {scheduledMeetings.map((meeting, index) => (
                    <Card key={index} className="p-4 hover:shadow-lg transition-shadow">
                      <div className="flex justify-between items-start">
                        <div className="space-y-2 flex-1">
                          <h3 className="font-semibold text-lg">{meeting.title}</h3>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            <span>{new Date(meeting.scheduled_at).toLocaleString()}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Room ID:</span>
                            <code className="font-mono text-sm bg-accent px-2 py-1 rounded">
                              {meeting.meeting_code}
                            </code>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `${window.location.origin}/meeting/${meeting.meeting_code}`
                            );
                            toast.success("Meeting link copied!");
                          }}
                        >
                          Copy Link
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Home;

