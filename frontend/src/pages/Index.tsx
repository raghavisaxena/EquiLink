import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Video, UserPlus, Calendar, Volume2, LogOut, Clock, Mic } from "lucide-react";
import { toast } from "sonner";
import JoinMeetingModal from "@/components/JoinMeetingModal";
import ScheduleMeetingModal from "@/components/ScheduleMeetingModal";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { VoiceIndicator } from "@/components/VoiceIndicator";

const Index = () => {
  const navigate = useNavigate();
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const [preferences, setPreferences] = useState<any>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [scheduledMeetings, setScheduledMeetings] = useState<any[]>([]);
  const [pastMeetings, setPastMeetings] = useState<any[]>([]);
  const voiceProcessedRef = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    const saved = localStorage.getItem("userPreferences");
    if (!saved) {
      navigate("/onboarding");
    } else {
      setPreferences(JSON.parse(saved));
    }
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchMeetings();
    }
  }, [user]);

  const fetchMeetings = async () => {
    const { data, error } = await supabase
      .from("meetings")
      .select("*")
      .order("scheduled_at", { ascending: true });

    if (error) {
      console.error("Error fetching meetings:", error);
      return;
    }

    const now = new Date();
    const scheduled = data?.filter(m => new Date(m.scheduled_at) > now) || [];
    const past = data?.filter(m => new Date(m.scheduled_at) <= now) || [];
    
    setScheduledMeetings(scheduled);
    setPastMeetings(past);
  };

  const hasVisualImpairment = preferences?.disabilities?.includes("visual");

  const speakInstructions = () => {
    const utterance = new SpeechSynthesisUtterance(
      "Press Alt plus S to start a meeting. Press Alt plus J to join a meeting. Press Alt plus C to schedule a meeting."
    );
    window.speechSynthesis.speak(utterance);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate("/auth");
  };

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.altKey) {
        switch (e.key.toLowerCase()) {
          case "s":
            handleStartMeeting();
            break;
          case "j":
            setShowJoinModal(true);
            break;
          case "c":
            setShowScheduleModal(true);
            break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, []);

  const handleStartMeeting = () => {
    const meetingId = Math.random().toString(36).substring(7);
    toast.success("Meeting started! Link copied to clipboard", {
      description: `Meeting ID: ${meetingId}`,
    });
    navigator.clipboard.writeText(`https://equilink.app/meet/${meetingId}`);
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

  // Voice automation on mount
  useEffect(() => {
    if (preferences && !voiceProcessedRef.current) {
      voiceProcessedRef.current = true;
      
      const processVoiceWelcome = async () => {
        try {
          await speak("Welcome to InclusiveMeet. You can say Start a Meeting, Join a Meeting, or Schedule a Meeting.");
          
          const answer = await listen({ timeout: 10000 });
          const action = mapSpokenToAction(answer);
          
          if (action === "start") {
            const meetingId = Math.random().toString(36).substring(7);
            toast.success("Meeting started! Link copied to clipboard", {
              description: `Meeting ID: ${meetingId}`,
            });
            navigator.clipboard.writeText(`https://equilink.app/meet/${meetingId}`);
          } else if (action === "join") {
            setShowJoinModal(true);
          } else if (action === "schedule") {
            setShowScheduleModal(true);
          } else {
            toast.info("Say 'Start a Meeting', 'Join a Meeting', or 'Schedule a Meeting'.");
            voiceProcessedRef.current = false;
          }
        } catch (error) {
          console.error("Voice recognition error:", error);
          voiceProcessedRef.current = false;
        }
      };
      
      // Small delay to ensure page is fully loaded
      setTimeout(() => {
        processVoiceWelcome();
      }, 1000);
    }
  }, [preferences, speak, listen, setShowJoinModal, setShowScheduleModal]);

  // Manual voice trigger
  const handleManualListen = async () => {
    stopListening();
    voiceProcessedRef.current = false;
    
    try {
      const answer = await listen({ timeout: 10000 });
      const action = mapSpokenToAction(answer);
      
      if (action === "start") {
        handleStartMeeting();
      } else if (action === "join") {
        setShowJoinModal(true);
      } else if (action === "schedule") {
        setShowScheduleModal(true);
      } else {
        toast.error("I didn't understand. Please try again.");
      }
    } catch (error) {
      console.error("Voice recognition error:", error);
      toast.error("Voice recognition failed. Please try again.");
    }
  };

  const actionCards = [
    {
      icon: Video,
      title: "Start a Meeting",
      description: "Create a new meeting instantly",
      action: handleStartMeeting,
      gradient: "from-primary to-primary/80",
      shortcut: "Alt + S",
    },
    {
      icon: UserPlus,
      title: "Join a Meeting",
      description: "Enter a meeting code to join",
      action: () => setShowJoinModal(true),
      gradient: "from-secondary to-secondary/80",
      shortcut: "Alt + J",
    },
    {
      icon: Calendar,
      title: "Schedule a Meeting",
      description: "Plan a meeting for later",
      action: () => setShowScheduleModal(true),
      gradient: "from-accent-foreground to-accent-foreground/80",
      shortcut: "Alt + C",
    },
  ];

  if (!preferences) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-accent/10 to-background">
      <nav className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            EquiLink
          </h1>
          <div className="flex items-center gap-3">
            {/* Voice Indicator */}
            <VoiceIndicator isListening={isListening} isSpeaking={isSpeaking} />
            
            {/* Manual Voice Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleManualListen}
              className="gap-2"
              aria-label="Use voice commands"
            >
              <Mic className={`w-4 h-4 ${isListening ? "text-primary" : ""}`} />
              Voice
            </Button>
            
            {hasVisualImpairment && (
              <Button
                variant="outline"
                size="sm"
                onClick={speakInstructions}
                className="gap-2"
                aria-label="Listen to keyboard shortcuts"
              >
                <Volume2 className="w-4 h-4" />
                Listen Instructions
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-2"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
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
                  <div className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                    {card.shortcut}
                  </div>
                </motion.div>
              </Card>
            </motion.div>
          ))}
        </div>

        {(scheduledMeetings.length > 0 || pastMeetings.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mt-16 max-w-5xl mx-auto"
          >
            {scheduledMeetings.length > 0 && (
              <div className="mb-12">
                <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-primary" />
                  Scheduled Meetings
                </h3>
                <div className="grid gap-4">
                  {scheduledMeetings.map((meeting) => (
                    <Card key={meeting.id} className="p-6 hover:shadow-[var(--shadow-elegant)] transition-all">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold text-lg">{meeting.title}</h4>
                          <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                            <Clock className="w-4 h-4" />
                            {format(new Date(meeting.scheduled_at), "PPP 'at' p")}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Meeting Code: {meeting.meeting_code}
                          </p>
                        </div>
                        <Button
                          onClick={() => {
                            navigator.clipboard.writeText(meeting.meeting_code);
                            toast.success("Meeting code copied!");
                          }}
                        >
                          Copy Code
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {pastMeetings.length > 0 && (
              <div>
                <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
                  <Clock className="w-6 h-6 text-muted-foreground" />
                  Past Meetings
                </h3>
                <div className="grid gap-4">
                  {pastMeetings.map((meeting) => (
                    <Card key={meeting.id} className="p-6 opacity-75">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold">{meeting.title}</h4>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(meeting.scheduled_at), "PPP 'at' p")}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {preferences.disabilities && preferences.disabilities.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-12 text-center"
          >
            <div className="inline-block bg-accent/50 rounded-lg px-6 py-3">
              <p className="text-sm text-muted-foreground">
                ✨ Accessibility features enabled for your needs
              </p>
            </div>
          </motion.div>
        )}
      </main>

      <JoinMeetingModal open={showJoinModal} onOpenChange={setShowJoinModal} />
      <ScheduleMeetingModal 
        open={showScheduleModal} 
        onOpenChange={setShowScheduleModal}
        onMeetingScheduled={fetchMeetings}
      />
    </div>
  );
};

export default Index;
