import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { GraduationCap, Briefcase, User, Users, Mic } from "lucide-react";
import { toast } from "sonner";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { VoiceIndicator } from "@/components/VoiceIndicator";
import { auth, db } from "@/firebaseConfig";
import { doc, setDoc, getDoc } from "firebase/firestore";

type UserType = "student" | "employee" | "teacher" | "other";
type Disability = "hearing" | "speech" | "visual" | "motor" | "cognitive";

const Onboarding = () => {
  const navigate = useNavigate();
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const [step, setStep] = useState(1);
  const [userType, setUserType] = useState<UserType | null>(null);
  const [hasDisability, setHasDisability] = useState<string>("");
  const [selectedDisabilities, setSelectedDisabilities] = useState<Disability[]>([]);
  const voiceProcessedRef = useRef(false);

  // Check if user is logged in
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        navigate("/login");
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const userTypeOptions = [
    { value: "student" as UserType, label: "Student", icon: GraduationCap, emoji: "🎓" },
    { value: "employee" as UserType, label: "Employee", icon: Briefcase, emoji: "💼" },
    { value: "teacher" as UserType, label: "Teacher", icon: Users, emoji: "👩‍🏫" },
    { value: "other" as UserType, label: "Other", icon: User, emoji: "👤" },
  ];

  const disabilityOptions = [
    { value: "hearing" as Disability, label: "Hearing Impairment", emoji: "🎧", description: "Enable captions and sign interpretation" },
    { value: "speech" as Disability, label: "Speech Impairment", emoji: "🗣️", description: "Enable text-to-speech" },
    { value: "visual" as Disability, label: "Visual Impairment", emoji: "👁️", description: "Screen reader and voice shortcuts" },
    { value: "motor" as Disability, label: "Motor Disability", emoji: "🦾", description: "Large buttons and voice commands" },
    { value: "cognitive" as Disability, label: "Cognitive Disability", emoji: "💭", description: "Simplified interface with tooltips" },
  ];

  const handleNext = async () => {
    if (step === 1 && !userType) {
      toast.error("Please select your role");
      await speak("Please select your role to continue");
      return;
    }
    if (step === 2 && !hasDisability) {
      toast.error("Please select an option");
      await speak("Please select an option to continue");
      return;
    }
    if (step === 3 && hasDisability === "yes" && selectedDisabilities.length === 0) {
      toast.error("Please select at least one accessibility need");
      await speak("Please select at least one accessibility need to continue");
      return;
    }

    if (step === 2 && hasDisability === "no") {
      handleComplete();
      return;
    }

    if (step < (hasDisability === "yes" ? 4 : 3)) {
      // Speak next step instructions
      const nextStep = step + 1;
      if (nextStep === 2) {
        await speak("Next step: Do you need any accessibility features? Please select Yes or No.");
      } else if (nextStep === 3) {
        await speak("Next step: Please select your accessibility needs from the available options.");
      } else if (nextStep === 4) {
        await speak("Final step: Review your preferences and complete setup.");
      }
      setStep(nextStep);
    } else {
      handleComplete();
    }
  };

  const handleComplete = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        toast.error("Please log in first");
        navigate("/login");
        return;
      }

      const preferences = {
        userType,
        hasDisability: hasDisability === "yes",
        disabilities: selectedDisabilities,
        onboardingComplete: true,
      };

      console.log("Saving preferences:", preferences);
      
      // Save to Firestore
      await setDoc(doc(db, "users", user.uid), {
        ...preferences,
        email: user.email,
        displayName: user.displayName || "",
        createdAt: new Date().toISOString(),
      }, { merge: true });

      console.log("Preferences saved to Firestore");

      // Verify the document was saved by reading it back
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists() || !userDoc.data().onboardingComplete) {
        throw new Error("Failed to verify onboarding completion");
      }

      // Also save to localStorage for backward compatibility
      localStorage.setItem("userPreferences", JSON.stringify(preferences));
      
      console.log("Navigating to home page...");
      toast.success("Preferences saved! Welcome to EquiLink");
      
      // Navigate immediately
      navigate("/home", { replace: true });
    } catch (error: any) {
      console.error("Error saving preferences:", error);
      toast.error(`Failed to save preferences: ${error.message}`);
      
      // Navigate anyway if it's just a save error
      console.log("Attempting navigation despite error...");
      navigate("/home", { replace: true });
    }
  };

  const toggleDisability = (disability: Disability) => {
    setSelectedDisabilities(prev =>
      prev.includes(disability)
        ? prev.filter(d => d !== disability)
        : [...prev, disability]
    );
  };

  // Normalize spoken text to match options
  const normalizeSpokenText = (text: string): string => {
    return text.toLowerCase().trim();
  };

  // Map spoken answer to user type
  const mapSpokenToUserType = (spokenText: string): UserType | null => {
    const normalized = normalizeSpokenText(spokenText);
    if (normalized.includes("student")) return "student";
    if (normalized.includes("employee")) return "employee";
    if (normalized.includes("teacher")) return "teacher";
    if (normalized.includes("other")) return "other";
    return null;
  };

  // Map spoken answer to yes/no
  const mapSpokenToYesNo = (spokenText: string): string | null => {
    const normalized = normalizeSpokenText(spokenText);
    if (normalized.includes("yes") || normalized.includes("yeah") || normalized.includes("yep")) return "yes";
    if (normalized.includes("no") || normalized.includes("nope") || normalized.includes("nah")) return "no";
    return null;
  };

  // Map spoken answer to disabilities
  const mapSpokenToDisabilities = (spokenText: string): Disability[] => {
    const normalized = normalizeSpokenText(spokenText);
    const found: Disability[] = [];
    
    if (normalized.includes("hearing")) found.push("hearing");
    if (normalized.includes("speech")) found.push("speech");
    if (normalized.includes("visual") || normalized.includes("vision") || normalized.includes("sight")) found.push("visual");
    if (normalized.includes("motor") || normalized.includes("mobility") || normalized.includes("movement")) found.push("motor");
    if (normalized.includes("cognitive") || normalized.includes("cognition")) found.push("cognitive");
    
    return found;
  };

  // Handle voice input for step 1
  useEffect(() => {
    if (step === 1 && !voiceProcessedRef.current) {
      voiceProcessedRef.current = true;
      
      const processStep1 = async () => {
        try {
          await speak("Who are you? Please say Student, Employee, Teacher, or Other.");
          
          const answer = await listen({ timeout: 10000 });
          const mappedType = mapSpokenToUserType(answer);
          
          if (mappedType) {
            setUserType(mappedType);
            toast.success(`Selected: ${mappedType}`);
            // Auto proceed after a short delay
            setTimeout(() => {
              voiceProcessedRef.current = false;
              setStep(2);
            }, 1000);
          } else {
            toast.error("I didn't understand. Please try again.");
            voiceProcessedRef.current = false;
          }
        } catch (error: any) {
          console.error("Voice recognition error:", error);
          // Only show error if it's not a timeout or "no speech" error
          if (error.message && !error.message.includes("No speech detected") && !error.message.includes("timeout")) {
            toast.error("Voice recognition failed. Please use the form instead.");
          }
          voiceProcessedRef.current = false;
        }
      };
      
      processStep1();
    }
  }, [step, speak, listen]);

  // Handle voice input for step 2
  useEffect(() => {
    if (step === 2 && !voiceProcessedRef.current && userType) {
      voiceProcessedRef.current = true;
      
      const processStep2 = async () => {
        try {
          await speak("Do you have any disability? Please say Yes or No.");
          
          const answer = await listen({ timeout: 10000 });
          const mappedYesNo = mapSpokenToYesNo(answer);
          
          if (mappedYesNo) {
            setHasDisability(mappedYesNo);
            toast.success(`Selected: ${mappedYesNo}`);
            
            setTimeout(() => {
              voiceProcessedRef.current = false;
              if (mappedYesNo === "yes") {
                setStep(3);
              } else {
                // Call handleComplete directly for users with no disability
                const user = auth.currentUser;
                if (user) {
                  const preferences = {
                    userType,
                    hasDisability: false,
                    disabilities: [],
                    onboardingComplete: true,
                  };
                  
                  setDoc(doc(db, "users", user.uid), {
                    ...preferences,
                    email: user.email,
                    displayName: user.displayName || "",
                    createdAt: new Date().toISOString(),
                  }).then(async () => {
                    // Verify the document was saved
                    const userDoc = await getDoc(doc(db, "users", user.uid));
                    if (userDoc.exists() && userDoc.data().onboardingComplete) {
                      localStorage.setItem("userPreferences", JSON.stringify(preferences));
                      toast.success("Preferences saved! Welcome to InclusiveMeet");
                      setTimeout(() => {
                        navigate("/home");
                      }, 100);
                    } else {
                      throw new Error("Failed to verify onboarding completion");
                    }
                  }).catch((error) => {
                    console.error("Error saving preferences:", error);
                    toast.error("Failed to save preferences. Please try again.");
                  });
                } else {
                  navigate("/login");
                }
              }
            }, 1000);
          } else {
            toast.error("I didn't understand. Please say Yes or No.");
            voiceProcessedRef.current = false;
          }
        } catch (error: any) {
          console.error("Voice recognition error:", error);
          // Only show error if it's not a timeout or "no speech" error
          if (error.message && !error.message.includes("No speech detected") && !error.message.includes("timeout")) {
            toast.error("Voice recognition failed. Please use the form instead.");
          }
          voiceProcessedRef.current = false;
        }
      };
      
      processStep2();
    }
  }, [step, userType, speak, listen, navigate]);

  // Handle voice input for step 3
  useEffect(() => {
    if (step === 3 && !voiceProcessedRef.current && hasDisability === "yes") {
      voiceProcessedRef.current = true;
      
      const processStep3 = async () => {
        try {
          await speak("What are your accessibility needs? You can say one or more: Hearing, Speech, Visual, Motor, or Cognitive. For example, say 'hearing and visual'.");
          
          const answer = await listen({ timeout: 15000 });
          const mappedDisabilities = mapSpokenToDisabilities(answer);
          
          if (mappedDisabilities.length > 0) {
            setSelectedDisabilities(mappedDisabilities);
            toast.success(`Selected: ${mappedDisabilities.join(", ")}`);
            
            setTimeout(() => {
              voiceProcessedRef.current = false;
              setStep(4);
            }, 1000);
          } else {
            toast.error("I didn't understand. Please try again.");
            voiceProcessedRef.current = false;
          }
        } catch (error: any) {
          console.error("Voice recognition error:", error);
          // Only show error if it's not a timeout or "no speech" error
          if (error.message && !error.message.includes("No speech detected") && !error.message.includes("timeout")) {
            toast.error("Voice recognition failed. Please use the form instead.");
          }
          voiceProcessedRef.current = false;
        }
      };
      
      processStep3();
    }
  }, [step, speak, listen]);

  // Handle voice input for step 4
  useEffect(() => {
    if (step === 4 && !voiceProcessedRef.current) {
      voiceProcessedRef.current = true;
      
      const processStep4 = async () => {
        try {
          const summaryText = `Setup complete. Your role is ${userType}. ${
            selectedDisabilities.length > 0 
              ? `Your accessibility needs are: ${selectedDisabilities.join(", ")}.`
              : "No specific accessibility needs selected."
          } Say 'complete' or 'continue' or click the button to go to the home page.`;
          
          await speak(summaryText);
          
          const answer = await listen({ timeout: 10000 });
          const normalized = normalizeSpokenText(answer);
          
          if (normalized.includes("complete") || normalized.includes("continue") || 
              normalized.includes("home") || normalized.includes("finish") || 
              normalized.includes("done")) {
            await handleComplete();
          } else {
            toast.info("Say 'complete' or 'continue' to proceed, or click the button.");
            voiceProcessedRef.current = false;
          }
        } catch (error: any) {
          console.error("Voice recognition error:", error);
          // Only show error if it's not a timeout or "no speech" error
          if (error.message && !error.message.includes("No speech detected") && !error.message.includes("timeout")) {
            toast.error("Voice recognition failed. Please use the form instead.");
          }
          voiceProcessedRef.current = false;
        }
      };
      
      processStep4();
    }
  }, [step, userType, selectedDisabilities, speak, listen, handleComplete]);

  // Reset voice processed flag when step changes
  useEffect(() => {
    voiceProcessedRef.current = false;
  }, [step]);

  // Manual trigger for listening
  const handleManualListen = async () => {
    stopListening();
    voiceProcessedRef.current = false;
    
    try {
      if (step === 1) {
        const answer = await listen({ timeout: 10000 });
        const mappedType = mapSpokenToUserType(answer);
        if (mappedType) {
          setUserType(mappedType);
          toast.success(`Selected: ${mappedType}`);
          setTimeout(() => setStep(2), 1000);
        }
      } else if (step === 2) {
        const answer = await listen({ timeout: 10000 });
        const mappedYesNo = mapSpokenToYesNo(answer);
        if (mappedYesNo) {
          setHasDisability(mappedYesNo);
          if (mappedYesNo === "yes") {
            setTimeout(() => setStep(3), 1000);
          } else {
            handleComplete();
          }
        }
      } else if (step === 3) {
        const answer = await listen({ timeout: 15000 });
        const mappedDisabilities = mapSpokenToDisabilities(answer);
        if (mappedDisabilities.length > 0) {
          setSelectedDisabilities(mappedDisabilities);
          setTimeout(() => setStep(4), 1000);
        }
      } else if (step === 4) {
        const answer = await listen({ timeout: 10000 });
        const normalized = normalizeSpokenText(answer);
        if (normalized.includes("complete") || normalized.includes("continue") || 
            normalized.includes("home") || normalized.includes("finish") || 
            normalized.includes("done")) {
          await handleComplete();
        } else {
          toast.error("Please say 'complete' or 'continue' to proceed.");
        }
      }
    } catch (error: any) {
      console.error("Voice recognition error:", error);
      // Only show error if it's not a timeout or "no speech" error
      if (error.message && !error.message.includes("No speech detected") && !error.message.includes("timeout")) {
        toast.error("Voice recognition failed. Please use the form instead.");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-accent/10 to-background">
      <div className="w-full max-w-2xl">
        {/* Voice Indicator */}
        <div className="mb-4 flex justify-center">
          <VoiceIndicator isListening={isListening} isSpeaking={isSpeaking} />
        </div>
        
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5 }}
            >
              <Card className="p-8 shadow-[var(--shadow-elegant)]">
                <h1 className="text-3xl font-bold text-center mb-2 text-foreground">
                  Welcome to EquiLink! 👋
                </h1>
                <p className="text-center text-muted-foreground mb-8">
                  Let's personalize your experience
                </p>

                <h2 className="text-xl font-semibold mb-6 text-center">Who are you?</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                  {userTypeOptions.map((option) => (
                    <motion.div
                      key={option.value}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Card
                        className={`p-6 cursor-pointer transition-all ${
                          userType === option.value
                            ? "border-primary shadow-[var(--shadow-glow)] bg-accent"
                            : "hover:border-primary/50"
                        }`}
                        onClick={() => setUserType(option.value)}
                      >
                        <div className="flex flex-col items-center gap-3">
                          <span className="text-4xl">{option.emoji}</span>
                          <span className="font-semibold text-foreground">{option.label}</span>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={handleNext}
                    className="flex-1 h-12 text-lg"
                    size="lg"
                  >
                    Continue
                  </Button>
                  <Button
                    onClick={handleManualListen}
                    variant="outline"
                    className="h-12 px-4"
                    size="lg"
                    aria-label="Use voice input"
                  >
                    <Mic className={`w-5 h-5 ${isListening ? "text-primary" : ""}`} />
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5 }}
            >
              <Card className="p-8 shadow-[var(--shadow-elegant)]">
                <h2 className="text-2xl font-bold text-center mb-8 text-foreground">
                  Do you have any disability?
                </h2>

                <RadioGroup value={hasDisability} onValueChange={setHasDisability} className="space-y-4 mb-8">
                  <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                    <Card className={`p-6 cursor-pointer transition-all ${hasDisability === "yes" ? "border-primary shadow-[var(--shadow-glow)] bg-accent" : ""}`}>
                      <div className="flex items-center space-x-3">
                        <RadioGroupItem value="yes" id="yes" />
                        <Label htmlFor="yes" className="cursor-pointer text-lg flex-1">Yes</Label>
                      </div>
                    </Card>
                  </motion.div>

                  <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                    <Card className={`p-6 cursor-pointer transition-all ${hasDisability === "no" ? "border-primary shadow-[var(--shadow-glow)] bg-accent" : ""}`}>
                      <div className="flex items-center space-x-3">
                        <RadioGroupItem value="no" id="no" />
                        <Label htmlFor="no" className="cursor-pointer text-lg flex-1">No</Label>
                      </div>
                    </Card>
                  </motion.div>
                </RadioGroup>

                <div className="flex gap-3">
                  <Button onClick={handleNext} className="flex-1 h-12 text-lg" size="lg">
                    Continue
                  </Button>
                  <Button
                    onClick={handleManualListen}
                    variant="outline"
                    className="h-12 px-4"
                    size="lg"
                    aria-label="Use voice input"
                  >
                    <Mic className={`w-5 h-5 ${isListening ? "text-primary" : ""}`} />
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {step === 3 && hasDisability === "yes" && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5 }}
            >
              <Card className="p-8 shadow-[var(--shadow-elegant)]">
                <h2 className="text-2xl font-bold text-center mb-2 text-foreground">
                  Select your accessibility needs
                </h2>
                <p className="text-center text-muted-foreground mb-6">
                  Choose all that apply
                </p>

                <div className="space-y-3 mb-8">
                  {disabilityOptions.map((option) => (
                    <motion.div
                      key={option.value}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <Card
                        className={`p-5 cursor-pointer transition-all ${
                          selectedDisabilities.includes(option.value)
                            ? "border-primary shadow-[var(--shadow-glow)] bg-accent"
                            : "hover:border-primary/50"
                        }`}
                        onClick={() => toggleDisability(option.value)}
                      >
                        <div className="flex items-start gap-4">
                          <Checkbox
                            checked={selectedDisabilities.includes(option.value)}
                            onCheckedChange={() => toggleDisability(option.value)}
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-2xl">{option.emoji}</span>
                              <span className="font-semibold text-foreground">{option.label}</span>
                            </div>
                            <p className="text-sm text-muted-foreground">{option.description}</p>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>

                <div className="flex gap-3">
                  <Button onClick={handleNext} className="flex-1 h-12 text-lg" size="lg">
                    Continue
                  </Button>
                  <Button
                    onClick={handleManualListen}
                    variant="outline"
                    className="h-12 px-4"
                    size="lg"
                    aria-label="Use voice input"
                  >
                    <Mic className={`w-5 h-5 ${isListening ? "text-primary" : ""}`} />
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              <Card className="p-8 shadow-[var(--shadow-elegant)]">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring" }}
                  className="text-6xl text-center mb-6"
                >
                  ✨
                </motion.div>
                
                <h2 className="text-2xl font-bold text-center mb-4 text-foreground">
                  All Set!
                </h2>
                
                <div className="bg-accent/50 rounded-lg p-6 mb-6">
                  <h3 className="font-semibold mb-3 text-foreground">Your Preferences:</h3>
                  <div className="space-y-2 text-sm">
                    <p><strong>Role:</strong> {userType}</p>
                    {selectedDisabilities.length > 0 && (
                      <div>
                        <strong>Accessibility Features:</strong>
                        <ul className="list-disc list-inside mt-1 text-muted-foreground">
                          {selectedDisabilities.map(d => (
                            <li key={d}>{disabilityOptions.find(o => o.value === d)?.label}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                <Button 
                  onClick={() => {
                    console.log("Complete button clicked - saving and navigating");
                    handleComplete();
                  }} 
                  className="w-full h-12 text-lg" 
                  size="lg"
                >
                  Complete
                </Button>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex justify-center gap-2 mt-6">
          {[1, 2, hasDisability === "yes" ? 3 : null, hasDisability === "yes" ? 4 : null]
            .filter(Boolean)
            .map((s, i) => (
              <div
                key={i}
                className={`h-2 rounded-full transition-all ${
                  step === s ? "w-8 bg-primary" : "w-2 bg-primary/30"
                }`}
              />
            ))}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
