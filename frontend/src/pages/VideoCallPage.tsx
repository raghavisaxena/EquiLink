import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, X, VideoOff, MicOff, Users, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { MeetingControls } from "@/components/MeetingControls";
import { ParticipantGrid } from "@/components/ParticipantGrid";
import { useMeeting } from "@/contexts/MeetingContext";
import { initializeCall, endCall } from "@/utils/meetingLogic";
import { auth, db } from "@/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useSignLanguage } from "@/hooks/useSignLanguage";

// Simple sign language conversion (in production, this would use a proper sign language API)
const convertToSignLanguage = (text: string): string => {
  // This is a simplified representation
  // In production, you'd use a sign language translation service or library
  const signMap: { [key: string]: string } = {
    hello: "👋 Wave hand",
    thank: "🙏 Hands together",
    yes: "👍 Thumb up",
    no: "👎 Thumb down",
    please: "🤲 Open hands",
    sorry: "🤝 Handshake",
  };

  const lowerText = text.toLowerCase();
  for (const [word, sign] of Object.entries(signMap)) {
    if (lowerText.includes(word)) {
      return sign;
    }
  }

  return "✋ Sign language interpretation available";
};

const VideoCallPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const [remoteStreams, setRemoteStreams] = useState<MediaStream[]>([]);
  const [preferences, setPreferences] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [participantCount, setParticipantCount] = useState(1); // Track participants
  const {
    setMeetingId,
    setLocalStream,
    localStream,
    isMuted,
    isVideoOff,
    captions,
    showCaptions,
    signLanguageEnabled,
  } = useMeeting();
  
  // Voice assistant
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  
  // Sign language recognition
  const { isModelLoading, currentSign, isDetecting, startDetection, stopDetection, initializeModel } = useSignLanguage();

  // Note: Voice commands for meeting controls are handled by MeetingControls component
  // Users should use the Voice Commands button in the control bar for comprehensive voice control

  // Track participant changes and announce
  useEffect(() => {
    const newCount = remoteStreams.length + 1; // +1 for local user
    
    if (newCount > participantCount) {
      speak("A participant has joined the meeting");
      toast.success("Participant joined");
    } else if (newCount < participantCount && participantCount > 1) {
      speak("A participant has left the meeting");
      toast.info("Participant left");
    }
    
    setParticipantCount(newCount);
  }, [remoteStreams.length]);

  useEffect(() => {
    if (!id) {
      navigate("/home");
      return;
    }

    setMeetingId(id);

    // Load user preferences
    const loadPreferences = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            setPreferences(userDoc.data());
          } else {
            // Fallback to localStorage
            const saved = localStorage.getItem("userPreferences");
            if (saved) {
              setPreferences(JSON.parse(saved));
            }
          }
        } catch (error) {
          console.error("Error loading preferences:", error);
        }
      }
      setLoading(false);
    };

    loadPreferences();

    // Initialize call
    const initCall = async () => {
      try {
        const stream = await initializeCall({
          meetingId: id,
          localVideoRef,
          setRemoteStreams,
          onError: (error) => {
            console.error("Call initialization error:", error);
            toast.error("Failed to initialize call. Please try again.");
            navigate("/home");
          },
        });
        if (stream) {
          setLocalStream(stream);
        }
      } catch (error) {
        console.error("Error initializing call:", error);
        toast.error("Failed to initialize call. Please try again.");
        navigate("/home");
      }
    };

    initCall();

    return () => {
      endCall();
    };
  }, [id, navigate, setMeetingId, setLocalStream]);

  // Initialize model on component mount
  useEffect(() => {
    initializeModel();
  }, [initializeModel]);

  // Start/stop sign language detection when enabled/disabled
  useEffect(() => {
    let isMounted = true;
    let handleLoadedData: (() => void) | null = null;
    let retryTimeout: NodeJS.Timeout | null = null;
    
    const startDetectionWhenReady = async () => {
      if (signLanguageEnabled && localVideoRef.current && !isDetecting) {
        const video = localVideoRef.current;
        
        console.log('🔍 Checking video readiness for sign detection...');
        console.log('  - Video element exists:', !!video);
        console.log('  - Video ready state:', video.readyState);
        console.log('  - Video dimensions:', video.videoWidth, 'x', video.videoHeight);
        console.log('  - Video srcObject:', !!video.srcObject);
        
        if (video.readyState >= 2 && video.videoWidth > 0 && video.srcObject) {
          // Video is loaded and ready
          if (isMounted) {
            console.log('✅ Video ready! Starting sign detection...');
            await startDetection(video);
            toast.success("Sign language detection started - Show hand gestures!");
          }
        } else {
          // Wait for video to load
          console.log('⏳ Waiting for video to be ready...');
          
          // Try again after a short delay
          retryTimeout = setTimeout(() => {
            if (isMounted && signLanguageEnabled && !isDetecting) {
              console.log('🔄 Retrying detection start...');
              startDetectionWhenReady();
            }
          }, 500);
          
          // Also listen for loadeddata event
          handleLoadedData = () => {
            if (isMounted && video.videoWidth > 0 && !isDetecting) {
              console.log('📹 Video loaded event fired! Starting detection...');
              startDetection(video);
              toast.success("Sign language detection started - Show hand gestures!");
            }
            if (handleLoadedData) {
              video.removeEventListener('loadeddata', handleLoadedData);
              handleLoadedData = null;
            }
          };
          video.addEventListener('loadeddata', handleLoadedData);
        }
      } else if (!signLanguageEnabled && isDetecting) {
        if (isMounted) {
          stopDetection();
          toast.info("Sign language detection stopped");
        }
      }
    };

    startDetectionWhenReady();
    
    // Cleanup function
    return () => {
      isMounted = false;
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
      if (handleLoadedData && localVideoRef.current) {
        localVideoRef.current.removeEventListener('loadeddata', handleLoadedData);
      }
    };
  }, [signLanguageEnabled, isDetecting, startDetection, stopDetection]);

  const handleCopyLink = () => {
    const meetingUrl = `${window.location.origin}/meeting/${id}`;
    navigator.clipboard.writeText(meetingUrl);
    toast.success("Meeting link copied to clipboard!");
  };

  const handleLeave = () => {
    endCall();
    toast.success("You left the meeting");
    navigate("/home");
  };

  if (loading) {
    return (
      <div className="h-screen w-full bg-gray-900 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-white text-xl"
        >
          Joining meeting...
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="h-screen w-full bg-[#1a1d29] text-white flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-[#2c2f3e]/80 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              EquiLink
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">Room: <span className="text-white font-semibold">{id}</span></span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
            className="gap-2 text-sm border-gray-600 hover:border-blue-400 bg-blue-400/10"
          >
            <Copy className="w-4 h-4" />
            Copy Link
          </Button>
          {/* Voice commands are available in the meeting control bar below */}
        </div>
      </header>

      {/* Main Content - Video Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 overflow-hidden">
        {/* Local Video */}
        <div className="relative rounded-2xl overflow-hidden bg-gray-900 border border-gray-700/50">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${isVideoOff ? "hidden" : ""}`}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
              <div className="text-center">
                <div className="w-24 h-24 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-4">
                  <VideoOff className="w-12 h-12 text-blue-400" />
                </div>
                <p className="text-gray-400">Camera is off</p>
              </div>
            </div>
          )}
          <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg">
            <span className="text-sm font-semibold text-white">You</span>
          </div>
          {isMuted && (
            <div className="absolute top-4 right-4 bg-red-500/90 backdrop-blur-sm p-2 rounded-lg">
              <MicOff className="w-4 h-4 text-white" />
            </div>
          )}
        </div>

        {/* Remote Video */}
        <div className="relative rounded-2xl overflow-hidden bg-gray-900 border border-gray-700/50">
          {remoteStreams.length > 0 ? (
            <video
              ref={(video) => {
                if (video && remoteStreams[0]) {
                  video.srcObject = remoteStreams[0];
                }
              }}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
              <div className="text-center">
                <div className="w-24 h-24 rounded-full bg-gray-700/50 flex items-center justify-center mx-auto mb-4">
                  <Users className="w-12 h-12 text-gray-500" />
                </div>
                <p className="text-gray-400">Waiting for others to join...</p>
              </div>
            </div>
          )}
          <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg">
            <span className="text-sm font-semibold text-white">Remote</span>
          </div>
        </div>

        {/* Live Captions - Overlay at bottom center */}
        {showCaptions && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-30 max-w-3xl w-[85%] pointer-events-none"
          >
            {captions.length > 0 ? (
              <div className="bg-black/75 backdrop-blur-md px-6 py-3 rounded-full border border-white/10 shadow-2xl">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  <motion.p
                    key={captions[captions.length - 1]}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="text-white text-base font-medium leading-snug flex-1"
                  >
                    {captions[captions.length - 1]}
                  </motion.p>
                </div>
              </div>
            ) : (
              <div className="bg-black/60 backdrop-blur-md px-6 py-3 rounded-full border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-gray-400 rounded-full" />
                  <p className="text-gray-400 text-sm font-medium">
                    Live captions active - Start speaking...
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Sign Language Detection - ML-powered */}
        {signLanguageEnabled && (
          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed top-24 right-6 z-30 max-w-xs pointer-events-none"
          >
            <div className="bg-gradient-to-br from-blue-600/90 to-purple-600/90 backdrop-blur-lg p-4 rounded-2xl border border-white/20 shadow-xl">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">🤟</span>
                <h3 className="text-xs font-semibold text-white uppercase tracking-wide">
                  Sign → Text
                </h3>
                {isDetecting && (
                  <div className="ml-auto flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                    <span className="text-[10px] text-green-200 font-medium">LIVE</span>
                  </div>
                )}
              </div>
              
              {isModelLoading ? (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2" />
                  <p className="text-xs text-white/70">Loading AI model...</p>
                </div>
              ) : currentSign ? (
                <motion.div
                  key={currentSign.sign}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                  className="text-white"
                >
                  <p className="text-3xl mb-2 font-bold">
                    {currentSign.sign}
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-white/20 rounded-full h-2 overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${currentSign.confidence * 100}%` }}
                        transition={{ duration: 0.3 }}
                        className="h-full bg-green-400 rounded-full"
                      />
                    </div>
                    <span className="text-xs text-white/80 font-mono">
                      {Math.round(currentSign.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-[10px] text-white/60 mt-2 uppercase tracking-wide">
                    Confidence Score
                  </p>
                </motion.div>
              ) : isDetecting ? (
                <div className="py-3 space-y-3">
                  <div className="text-center">
                    <p className="text-sm text-white/90 font-medium mb-2">
                      Show a hand gesture
                    </p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-2 space-y-1.5">
                    <p className="text-[10px] text-white/60 uppercase tracking-wide font-semibold mb-1.5">
                      Supported Gestures:
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="flex items-center gap-1">
                        <span className="text-sm">👍</span>
                        <span className="text-white/80">Thumbs Up</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">👎</span>
                        <span className="text-white/80">Thumbs Down</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">👋</span>
                        <span className="text-white/80">Open Hand</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">✊</span>
                        <span className="text-white/80">Fist</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">✌️</span>
                        <span className="text-white/80">Peace/Two</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">☝️</span>
                        <span className="text-white/80">One/Point</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">👌</span>
                        <span className="text-white/80">OK Sign</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">🖖</span>
                        <span className="text-white/80">Three</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-xs text-white/70">
                    Enable Sign→Text from controls to start
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Controls */}
      <MeetingControls
        localVideoRef={localVideoRef}
        onLeave={handleLeave}
        preferences={preferences}
      />
    </motion.div>
  );
};

export default VideoCallPage;

