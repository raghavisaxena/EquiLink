import { useState, useRef, useCallback } from "react";

// Type definitions for Speech Recognition API
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
  onend: ((this: SpeechRecognition, ev: Event) => any) | null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface UseVoiceAssistantReturn {
  speak: (text: string, options?: { rate?: number; pitch?: number; volume?: number }) => Promise<void>;
  listen: (options?: { timeout?: number; continuous?: boolean }) => Promise<string>;
  isListening: boolean;
  isSpeaking: boolean;
  stopListening: () => void;
  stopSpeaking: () => void;
}

export const useVoiceAssistant = (): UseVoiceAssistantReturn => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthesisRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Get Speech Recognition API (handle browser differences)
  const getSpeechRecognition = (): SpeechRecognition | null => {
    if (typeof window === "undefined") return null;
    
    const SpeechRecognitionConstructor = 
      (window as any).SpeechRecognition || 
      (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognitionConstructor) {
      console.warn("Speech Recognition API not supported in this browser");
      return null;
    }
    
    return new SpeechRecognitionConstructor() as SpeechRecognition;
  };

  const speak = useCallback(
    async (
      text: string,
      options: { rate?: number; pitch?: number; volume?: number } = {}
    ): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (typeof window === "undefined" || !window.speechSynthesis) {
          reject(new Error("Speech Synthesis not supported"));
          return;
        }

        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = options.rate ?? 1.0;
        utterance.pitch = options.pitch ?? 1.0;
        utterance.volume = options.volume ?? 1.0;
        utterance.lang = "en-US";

        utterance.onstart = () => {
          setIsSpeaking(true);
        };

        utterance.onend = () => {
          setIsSpeaking(false);
          resolve();
        };

        utterance.onerror = (error) => {
          setIsSpeaking(false);
          reject(error);
        };

        synthesisRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      });
    },
    []
  );

  const listen = useCallback(
    async (
      options: { timeout?: number; continuous?: boolean } = {}
    ): Promise<string> => {
      return new Promise((resolve, reject) => {
        const recognition = getSpeechRecognition();
        
        if (!recognition) {
          reject(new Error("Speech Recognition not supported"));
          return;
        }

        // Stop any existing recognition
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }

        recognitionRef.current = recognition;
        
        recognition.continuous = options.continuous ?? false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        let finalTranscript = "";
        let timeoutId: NodeJS.Timeout | null = null;

        recognition.onstart = () => {
          setIsListening(true);
          
          // Set timeout if provided
          if (options.timeout) {
            timeoutId = setTimeout(() => {
              recognition.stop();
            }, options.timeout);
          }
        };

        recognition.onresult = (event) => {
          let interimTranscript = "";
          
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript + " ";
            } else {
              interimTranscript += transcript;
            }
          }

          // If we have a final result, stop recognition
          if (finalTranscript.trim()) {
            if (timeoutId) clearTimeout(timeoutId);
            recognition.stop();
          }
        };

        recognition.onend = () => {
          setIsListening(false);
          if (timeoutId) clearTimeout(timeoutId);
          
          const normalizedText = finalTranscript.trim().toLowerCase();
          if (normalizedText) {
            resolve(normalizedText);
          } else {
            reject(new Error("No speech detected"));
          }
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (timeoutId) clearTimeout(timeoutId);
          
          if (event.error === "no-speech") {
            reject(new Error("No speech detected"));
          } else {
            reject(new Error(`Recognition error: ${event.error}`));
          }
        };

        try {
          recognition.start();
        } catch (error) {
          setIsListening(false);
          reject(error);
        }
      });
    },
    []
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  return {
    speak,
    listen,
    isListening,
    isSpeaking,
    stopListening,
    stopSpeaking,
  };
};

