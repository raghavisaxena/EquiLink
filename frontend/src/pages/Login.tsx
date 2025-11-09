import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate, Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/firebaseConfig";
import { useVoiceAssistant } from "@/hooks/useVoiceAssistant";
import { Volume2 } from "lucide-react";

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isAlreadyLoggedIn, setIsAlreadyLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const { speak, listen, isListening, isSpeaking, stopListening } = useVoiceAssistant();
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Check if user is already logged in
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        console.log("User already logged in:", user.email);
        setIsAlreadyLoggedIn(true);
        setCurrentUser(user);
      } else {
        setIsAlreadyLoggedIn(false);
        setCurrentUser(null);
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleContinueAsLoggedIn = async () => {
    if (currentUser) {
      setLoading(true);
      try {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists() && userDoc.data().onboardingComplete) {
          navigate("/home");
        } else {
          navigate("/onboarding");
        }
      } catch (error) {
        console.error("Error checking user data:", error);
        navigate("/onboarding");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      toast.error("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // Check if onboarding is complete
      const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
      
      if (userDoc.exists() && userDoc.data().onboardingComplete) {
        toast.success("Welcome back!");
        navigate("/home");
      } else {
        toast.success("Welcome! Let's complete your setup.");
        navigate("/onboarding");
      }
    } catch (error: any) {
      console.error("Login error:", error);
      
      // Map Firebase error codes to user-friendly messages
      let errorMessage = "Failed to sign in. Please try again.";
      
      if (error.code === "auth/invalid-credential") {
        errorMessage = "Invalid email or password. Please check your credentials.";
      } else if (error.code === "auth/user-not-found") {
        errorMessage = "No account found with this email. Please sign up first.";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Incorrect password. Please try again.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Invalid email address. Please enter a valid email.";
      } else if (error.code === "auth/user-disabled") {
        errorMessage = "This account has been disabled. Please contact support.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage = "Too many failed login attempts. Please try again later.";
      } else if (error.code === "auth/network-request-failed") {
        errorMessage = "Network error. Please check your internet connection.";
      }
      
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Auto-start voice assistance on page load (with user interaction check)
  useEffect(() => {
    const autoStartVoice = async () => {
      // Wait for user interaction before attempting speech
      const handleUserInteraction = async () => {
        try {
          await speak("Voice assistance activated. Login page. Press Alt plus Space to enter your credentials with voice assistance.");
        } catch (error) {
          console.error("Voice auto-start error:", error);
          // Silently fail - user can still use Alt+Space
        }
        // Remove listeners after first interaction
        document.removeEventListener('click', handleUserInteraction);
        document.removeEventListener('keypress', handleUserInteraction);
      };

      // Try immediate speech (works if user already interacted)
      setTimeout(async () => {
        try {
          await speak("Voice assistance activated. Login page. Press Alt plus Space to enter your credentials with voice assistance.");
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

  // Voice Assistant - Alt+Spacebar shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.code === 'Space') {
        event.preventDefault();
        handleListenInstructions();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleListenInstructions = async () => {
    if (isListening || isSpeaking) {
      stopListening();
      window.speechSynthesis.cancel();
      return;
    }

    try {
      await speak("Login page. Enter email.");
      emailInputRef.current?.focus();
      
      const emailInput = await listen({ timeout: 15000 });
      setEmail(emailInput.trim());
      await speak("Enter password.");
      passwordInputRef.current?.focus();
      
      const passwordInput = await listen({ timeout: 15000 });
      setPassword(passwordInput.trim());
      
      await speak("Say Submit or press Enter to login.");
      const command = await listen({ timeout: 10000 });
      
      if (command.toLowerCase().includes("submit")) {
        handleSubmit(new Event('submit') as any);
      }
    } catch (error) {
      console.error("Voice assistant error:", error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-accent/10 to-background relative overflow-hidden">
      {/* Animated background shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(3)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-secondary/10 blur-3xl"
            style={{
              width: `${150 + i * 80}px`,
              height: `${150 + i * 80}px`,
              right: `${30 + i * 20}%`,
              top: `${20 + i * 15}%`,
            }}
            animate={{
              x: [0, -30, 0],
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
              Welcome Back
            </motion.h1>
            <p className="text-muted-foreground">
              Sign in to your account
            </p>
          </div>

          {isAlreadyLoggedIn && currentUser && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 bg-accent/50 rounded-lg border border-primary/20"
            >
              <p className="text-sm text-center mb-3">
                You're already logged in as <strong>{currentUser.email}</strong>
              </p>
              <Button
                onClick={handleContinueAsLoggedIn}
                className="w-full"
                variant="default"
                disabled={loading}
              >
                {loading ? "Loading..." : "Continue to App"}
              </Button>
              <p className="text-xs text-center mt-3 text-muted-foreground">
                Or sign in with a different account below
              </p>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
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
              transition={{ duration: 0.5, delay: 0.3 }}
              className="space-y-2"
            >
              <Label htmlFor="password">Password</Label>
              <Input
                ref={passwordInputRef}
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12"
                required
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <Button
                type="submit"
                className="w-full h-12 text-lg"
                size="lg"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Login"}
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              <Button
                type="button"
                variant="outline"
                onClick={handleListenInstructions}
                className={`w-full h-12 gap-2 ${isListening || isSpeaking ? "animate-pulse bg-primary/10" : ""}`}
                aria-label="Listen to instructions (Alt+Space)"
              >
                <Volume2 className={`w-5 h-5 ${isListening ? "animate-bounce" : ""}`} />
                🎧 Listen Instructions (Alt+Space)
              </Button>
            </motion.div>
          </form>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.6 }}
            className="mt-6 text-center"
          >
            <p className="text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Link
                to="/signup"
                className="text-primary hover:underline font-semibold"
              >
                Sign up
              </Link>
            </p>
          </motion.div>
        </Card>
      </motion.div>
    </div>
  );
};

export default Login;

