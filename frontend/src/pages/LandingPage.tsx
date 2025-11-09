import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Mic, Eye, Brain, ArrowRight, Volume2, VolumeX } from "lucide-react";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";

const LandingPage = () => {
  const navigate = useNavigate();
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const [voiceAssistantEnabled, setVoiceAssistantEnabled] = useState(true);
  const voiceProcessedRef = useRef(false);
  const autoStartedRef = useRef(false);
  const voiceEnabledRef = useRef(true); // Ref to track enabled state for loop

  const features = [
    {
      icon: Mic,
      title: "Accessible Communication",
      description: "Voice, captions, and sign language support for everyone",
      gradient: "from-primary to-primary/80",
      details: [
        "Real-time voice assistance that automatically reads content and responds to your commands",
        "Live captions with continuous speech recognition for hearing-impaired participants",
        "Sign language detection using computer vision to interpret hand gestures",
        "Text-to-speech chat for seamless communication across different abilities"
      ]
    },
    {
      icon: Eye,
      title: "Adaptive Interface",
      description: "Customized for visual, hearing, or motor disabilities",
      gradient: "from-secondary to-secondary/80",
      details: [
        "Voice-first navigation eliminates the need for complex mouse movements",
        "High-contrast themes and adjustable font sizes for visual accessibility",
        "Keyboard shortcuts and voice commands for users with motor disabilities",
        "Personalized settings saved to your profile for consistent experience"
      ]
    },
    {
      icon: Brain,
      title: "Real-Time Inclusivity",
      description: "AI-powered translation and accessibility support",
      gradient: "from-accent-foreground to-accent-foreground/80",
      details: [
        "AI-powered meeting summaries automatically generated from conversations",
        "Smart gesture recognition without requiring heavy ML libraries",
        "Automatic speaker identification in transcripts for better context",
        "Professional text formatting that converts casual speech to polished notes"
      ]
    },
  ];

  // Auto-start voice assistant on page load
  useEffect(() => {
    const startVoiceAssistant = async () => {
      if (!autoStartedRef.current && voiceAssistantEnabled) {
        autoStartedRef.current = true;
        voiceEnabledRef.current = true; // Sync ref with state
        
        // Small delay to ensure page is loaded
        setTimeout(async () => {
          try {
            // First announce voice assistance activation
            await speak("Voice assistance activated."); 
            
            // Short pause
            await new Promise(resolve => setTimeout(resolve, 800));
            
            // Full platform overview
            await speak(
              "Welcome to EquiLink! EquiLink is an adaptive video conferencing platform that enables barrier-free communication for persons with disabilities. " +
              "It offers smart voice assistance, real-time captions, sign language interpretation, text-to-speech chat, and AI meeting summaries to make every meeting truly inclusive."
            );
            
            // Another pause
            await new Promise(resolve => setTimeout(resolve, 800));
            
            // Voice command options
            await speak(
              "You can use the following voice commands on this page: " +
              "Say 'Login' to sign in to your account. " +
              "Say 'Get Started' or 'Register' to create a new account. " +
              "Say 'Features' to hear about our accessibility features. " +
              "Say 'How it works' to understand the process. " +
              "Say 'Continue to app' or 'Start now' to get started. " +
              "You can disable voice assistance anytime using the toggle button at the top right corner."
            );

            // Start listening for commands only if still enabled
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
    
    // Cleanup: Stop voice assistance when component unmounts
    return () => {
      voiceEnabledRef.current = false;
      stopListening();
      window.speechSynthesis.cancel();
    };
  }, []);

  // Voice command listener loop
  const handleVoiceCommands = async () => {
    if (!voiceEnabledRef.current) {
      console.log('Voice assistant disabled, stopping loop');
      return;
    }

    try {
      const response = await listen({ timeout: 10000 });
      const normalized = response.toLowerCase().trim();

      if (normalized.includes("login") || normalized.includes("sign in")) {
        // Stop voice assistance before navigation
        voiceEnabledRef.current = false;
        setVoiceAssistantEnabled(false);
        stopListening();
        window.speechSynthesis.cancel();
        
        await speak("Navigating to login page");
        navigate("/login");
        return; // Exit loop
      } 
      else if (normalized.includes("get started") || normalized.includes("signup") || normalized.includes("sign up") || normalized.includes("register") || normalized.includes("continue") || normalized.includes("start now")) {
        // Stop voice assistance before navigation
        voiceEnabledRef.current = false;
        setVoiceAssistantEnabled(false);
        stopListening();
        window.speechSynthesis.cancel();
        
        await speak("Navigating to registration page");
        navigate("/signup");
        return; // Exit loop
      }
      else if (normalized.includes("feature")) {
        await speak(
          "EquiLink offers three main features: " +
          "First, Accessible Communication with voice assistance, live captions, sign language detection, and text-to-speech chat. " +
          "Second, Smart Integration with seamless video calls, screen sharing, and real-time collaboration tools. " +
          "Third, AI-Powered Assistance with automated meeting summaries, smart captions, and gesture recognition. " +
          "Say Login or Get Started to continue."
        );
        if (voiceEnabledRef.current) {
          setTimeout(() => handleVoiceCommands(), 500);
        }
      }
      else if (normalized.includes("how it work") || normalized.includes("process")) {
        await speak(
          "Here's how EquiLink works: " +
          "Step 1: Sign up and tell us about your accessibility needs during onboarding. " +
          "Step 2: Start or join a meeting with all adaptive features automatically enabled. " +
          "Step 3: Communicate freely using voice, captions, sign language, or any method that works for you. " +
          "Say Login or Get Started to continue."
        );
        if (voiceEnabledRef.current) {
          setTimeout(() => handleVoiceCommands(), 500);
        }
      }
      else if (normalized.includes("stop") || normalized.includes("disable") || normalized.includes("turn off")) {
        voiceEnabledRef.current = false;
        setVoiceAssistantEnabled(false);
        stopListening();
        await speak("Voice assistance disabled");
        return; // Exit loop
      } 
      else {
        await speak("Say Login to sign in, Get Started to register, Features to hear about features, or How it works to learn more.");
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
      await speak("Voice assistance enabled. Say Login or Get Started to continue.");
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

  // Keyboard shortcut for toggling voice assistant
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.code === 'Space') {
        event.preventDefault();
        toggleVoiceAssistant();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [voiceAssistantEnabled]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-accent/10 to-background relative overflow-hidden">
      {/* Voice Assistant Toggle - Top Right Corner */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="fixed top-6 right-6 z-50"
      >
        <Button
          onClick={toggleVoiceAssistant}
          size="lg"
          variant={voiceAssistantEnabled ? "default" : "outline"}
          className={`gap-2 shadow-lg ${voiceAssistantEnabled ? "bg-primary hover:bg-primary/90" : "bg-background/80 backdrop-blur-sm"}`}
          aria-label={voiceAssistantEnabled ? "Disable voice assistant (Alt+Space)" : "Enable voice assistant (Alt+Space)"}
        >
          {voiceAssistantEnabled ? (
            <>
              <Volume2 className={`w-5 h-5 ${isListening ? "animate-pulse" : ""}`} />
              <span className="hidden sm:inline">Voice ON</span>
            </>
          ) : (
            <>
              <VolumeX className="w-5 h-5" />
              <span className="hidden sm:inline">Voice OFF</span>
            </>
          )}
        </Button>
      </motion.div>

      {/* Animated background shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-primary/10 blur-3xl"
            style={{
              width: `${200 + i * 100}px`,
              height: `${200 + i * 100}px`,
              left: `${20 + i * 15}%`,
              top: `${10 + i * 20}%`,
            }}
            animate={{
              x: [0, 50, 0],
              y: [0, 30, 0],
              scale: [1, 1.1, 1],
            }}
            transition={{
              duration: 10 + i * 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      <div className="relative z-10">
        {/* Hero Section */}
        <main className="container mx-auto px-4 py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <motion.h1
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text text-transparent"
            >
              EquiLink — Where Everyone Connects Equally 🤝
            </motion.h1>
            
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="text-xl md:text-2xl text-muted-foreground mb-12 max-w-3xl mx-auto"
            >
              A voice, a gesture, or a click — however you communicate, EquiLink adapts to you.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.6 }}
              className="flex flex-col sm:flex-row gap-4 justify-center items-center"
            >
              <Button
                size="lg"
                className="h-14 px-8 text-lg group"
                onClick={() => navigate("/signup")}
              >
                Get Started
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              
              <Button
                size="lg"
                variant="outline"
                className="h-14 px-8 text-lg"
                onClick={() => navigate("/login")}
              >
                Login
              </Button>
            </motion.div>

            {/* Voice Assistant Status */}
            {voiceAssistantEnabled && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.8 }}
                className="mt-8 flex items-center justify-center gap-2 text-primary"
              >
                <Volume2 className={`w-5 h-5 ${isListening ? "animate-pulse" : isSpeaking ? "animate-bounce" : ""}`} />
                <span className="text-sm font-medium">
                  {isListening ? "🎤 Listening..." : isSpeaking ? "🔊 Speaking..." : "🎧 Voice Assistant Active"}
                </span>
              </motion.div>
            )}
          </motion.div>

          {/* Features Overview Section */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="mb-20"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-4 text-foreground">
              Why EquiLink?
            </h2>
            <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
              Experience truly inclusive video conferencing with features designed for everyone
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {features.map((feature, index) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.9 + index * 0.1 }}
                  whileHover={{ y: -5 }}
                >
                  <Card className="p-8 h-full hover:shadow-[var(--shadow-elegant)] transition-all duration-300 group">
                    <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                      <feature.icon className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-foreground">{feature.title}</h3>
                    <p className="text-muted-foreground mb-4">{feature.description}</p>
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Detailed Features Section */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1.2 }}
            className="mb-20 max-w-6xl mx-auto"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-16 text-foreground">
              Features That Make a Difference
            </h2>
            
            <div className="space-y-20">
              {features.map((feature, index) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-100px" }}
                  transition={{ duration: 0.6, delay: index * 0.2 }}
                  className={`flex flex-col ${index % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'} gap-8 items-center`}
                >
                  {/* Icon Section */}
                  <div className="flex-shrink-0">
                    <div className={`w-24 h-24 rounded-2xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center shadow-lg`}>
                      <feature.icon className="w-12 h-12 text-white" />
                    </div>
                  </div>
                  
                  {/* Content Section */}
                  <Card className="flex-1 p-8 hover:shadow-xl transition-shadow duration-300">
                    <h3 className="text-2xl font-bold mb-4 text-foreground">{feature.title}</h3>
                    <p className="text-lg text-muted-foreground mb-6">{feature.description}</p>
                    <ul className="space-y-3">
                      {feature.details.map((detail, detailIndex) => (
                        <motion.li
                          key={detailIndex}
                          initial={{ opacity: 0, x: -20 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.4, delay: detailIndex * 0.1 }}
                          className="flex items-start gap-3"
                        >
                          <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
                          <span className="text-muted-foreground leading-relaxed">{detail}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* How It Works Section */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 1.4 }}
            className="mb-20 max-w-5xl mx-auto"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-4 text-foreground">
              How It Works
            </h2>
            <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
              Get started in minutes with our simple three-step process
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  step: "1",
                  title: "Create Your Profile",
                  description: "Sign up and set your accessibility preferences during onboarding. Choose voice assistance, captions, sign language, or any combination that works for you.",
                  gradient: "from-blue-500 to-blue-600"
                },
                {
                  step: "2",
                  title: "Start or Join a Meeting",
                  description: "Create instant meetings or join existing ones with a simple meeting ID. Voice commands make navigation effortless - just say what you want to do.",
                  gradient: "from-purple-500 to-purple-600"
                },
                {
                  step: "3",
                  title: "Communicate Freely",
                  description: "Use voice, captions, gestures, or text - whatever feels natural. Our AI adapts to your needs in real-time, ensuring everyone participates equally.",
                  gradient: "from-pink-500 to-pink-600"
                }
              ].map((step, index) => (
                <motion.div
                  key={step.step}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.15 }}
                >
                  <Card className="p-6 h-full hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
                    <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${step.gradient} opacity-10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500`} />
                    <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${step.gradient} flex items-center justify-center mb-4 text-white font-bold text-xl`}>
                      {step.step}
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-foreground">{step.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">{step.description}</p>
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Call to Action Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mb-20 text-center"
          >
            <Card className="p-12 bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/5 border-2 border-primary/20">
              <h2 className="text-3xl md:text-4xl font-bold mb-4 text-foreground">
                Ready to Experience Barrier-Free Communication?
              </h2>
              <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
                Join thousands of users who are already connecting without limits
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  size="lg"
                  className="h-14 px-10 text-lg group"
                  onClick={() => navigate("/signup")}
                >
                  Get Started for Free
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 px-10 text-lg"
                  onClick={() => navigate("/login")}
                >
                  Login to Your Account
                </Button>
              </div>
            </Card>
          </motion.div>
        </main>

        {/* Footer */}
        <footer className="border-t border-border/50 bg-card/50 backdrop-blur-sm">
          <div className="container mx-auto px-4 py-6 text-center">
            <p className="text-muted-foreground">
              Built with ❤️ for inclusion.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default LandingPage;

