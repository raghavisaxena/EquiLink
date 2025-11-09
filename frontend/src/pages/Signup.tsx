import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate, Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "@/firebaseConfig";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { Volume2 } from "lucide-react";

const Signup = () => {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Voice assistant
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);

  // Voice assistant for signup
  const handleListenInstructions = async () => {
    try {
      // Step 1: Name input
      await speak("Enter your name");
      nameInputRef.current?.focus();
      const nameText = await listen();
      if (nameText) {
        setName(nameText);
      }
      
      // Step 2: Email input
      await speak("Enter your email address");
      emailInputRef.current?.focus();
      const emailText = await listen();
      if (emailText) {
        setEmail(emailText);
      }
      
      // Step 3: Password input
      await speak("Enter your password. Remember, it must be at least 6 characters long.");
      passwordInputRef.current?.focus();
      const passwordText = await listen();
      if (passwordText) {
        setPassword(passwordText);
      }
      
      // Step 4: Confirm password input
      await speak("Confirm your password");
      confirmPasswordInputRef.current?.focus();
      const confirmPasswordText = await listen();
      if (confirmPasswordText) {
        setConfirmPassword(confirmPasswordText);
      }
      
      // Step 5: Submit instruction
      await speak("Say 'Submit' or 'Create Account' to complete registration");
      const command = await listen();
      if (command && (command.toLowerCase().includes("submit") || command.toLowerCase().includes("create"))) {
        handleSubmit(new Event("submit") as any);
      }
    } catch (error) {
      console.error("Voice assistant error:", error);
      toast.error("Voice assistant error. Please try again.");
    }
  };

  // Auto-start voice assistance on page load (with user interaction check)
  useEffect(() => {
    const autoStartVoice = async () => {
      // Wait for user interaction before attempting speech
      const handleUserInteraction = async () => {
        try {
          await speak("Voice assistance activated. Registration page. Press Alt plus Enter to register with voice assistance.");
        } catch (error) {
          console.error("Voice auto-start error:", error);
          // Silently fail - user can still use Alt+Enter
        }
        // Remove listeners after first interaction
        document.removeEventListener('click', handleUserInteraction);
        document.removeEventListener('keypress', handleUserInteraction);
      };

      // Try immediate speech (works if user already interacted)
      setTimeout(async () => {
        try {
          await speak("Voice assistance activated. Registration page. Press Alt plus Enter to register with voice assistance.");
        } catch (error) {
          // If fails, wait for user interaction
          console.log("Waiting for user interaction to enable voice...");
          document.addEventListener('click', handleUserInteraction, { once: true });
          document.addEventListener('keypress', handleUserInteraction, { once: true });
        }
      }, 800);
    };

    autoStartVoice();

    // Cleanup on unmount
    return () => {
      stopListening();
      window.speechSynthesis.cancel();
    };
  }, []);

  // Listen for Alt+Enter shortcut
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "Enter") {
        e.preventDefault();
        handleListenInstructions();
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !email || !password || !confirmPassword) {
      toast.error("Please fill in all fields");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update user profile with display name
      await updateProfile(userCredential.user, {
        displayName: name,
      });

      toast.success("Account created successfully!");
      navigate("/onboarding");
    } catch (error: any) {
      console.error("Signup error:", error);
      
      // Map Firebase error codes to user-friendly messages
      let errorMessage = "Failed to create account. Please try again.";
      
      if (error.code === "auth/email-already-in-use") {
        errorMessage = "This email is already registered. Please login instead.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Invalid email address. Please enter a valid email.";
      } else if (error.code === "auth/weak-password") {
        errorMessage = "Password is too weak. Please use at least 6 characters.";
      } else if (error.code === "auth/operation-not-allowed") {
        errorMessage = "Email/password accounts are not enabled. Please contact support.";
      } else if (error.code === "auth/network-request-failed") {
        errorMessage = "Network error. Please check your internet connection.";
      }
      
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-accent/10 to-background relative overflow-hidden">
      {/* Animated background shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(3)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-primary/10 blur-3xl"
            style={{
              width: `${150 + i * 80}px`,
              height: `${150 + i * 80}px`,
              left: `${30 + i * 20}%`,
              top: `${20 + i * 15}%`,
            }}
            animate={{
              x: [0, 30, 0],
              y: [0, 20, 0],
            }}
            transition={{
              duration: 8 + i * 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <Card className="p-8 shadow-[var(--shadow-elegant)]">
          <div className="text-center mb-8">
            <motion.h1
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent mb-2"
            >
              Create Account
            </motion.h1>
            <p className="text-muted-foreground">
              Join InclusiveMeet today
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="space-y-2"
            >
              <Label htmlFor="name">Name</Label>
              <Input
                ref={nameInputRef}
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-12"
                required
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="space-y-2"
            >
              <Label htmlFor="email">Email</Label>
              <Input
                ref={emailInputRef}
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12"
                required
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="space-y-2"
            >
              <Label htmlFor="password">Password</Label>
              <Input
                ref={passwordInputRef}
                id="password"
                type="password"
                placeholder="Create a password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12"
                required
                minLength={6}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="space-y-2"
            >
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                ref={confirmPasswordInputRef}
                id="confirmPassword"
                type="password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-12"
                required
                minLength={6}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="space-y-3"
            >
              <Button
                type="submit"
                className="w-full h-12 text-lg"
                size="lg"
                disabled={loading}
              >
                {loading ? "Creating Account..." : "Create Account"}
              </Button>
              
              <Button
                type="button"
                onClick={handleListenInstructions}
                variant="outline"
                className={`w-full h-12 text-sm flex items-center justify-center gap-2 ${isListening || isSpeaking ? "animate-pulse bg-primary/10" : ""}`}
                disabled={loading || isListening || isSpeaking}
              >
                <Volume2 className="w-4 h-4" />
                {isSpeaking ? "Speaking..." : isListening ? "Listening..." : "🎧 Listen Instructions (Alt+Space)"}
              </Button>
            </motion.div>
          </form>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.7 }}
            className="mt-6 text-center"
          >
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                to="/login"
                className="text-primary hover:underline font-semibold"
              >
                Sign in
              </Link>
            </p>
          </motion.div>
        </Card>
      </motion.div>
    </div>
  );
};

export default Signup;

