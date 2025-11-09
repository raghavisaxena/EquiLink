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

  // Convert spoken punctuation/symbols to actual characters
  const convertSpokenToSymbols = (text: string): string => {
    const replacements: { [key: string]: string } = {
      // Email symbols
      ' at ': '@',
      ' dot ': '.',
      ' underscore ': '_',
      ' dash ': '-',
      ' hyphen ': '-',
      
      // Common punctuation
      ' period ': '.',
      ' comma ': ',',
      ' question mark ': '?',
      ' exclamation mark ': '!',
      ' exclamation point ': '!',
      ' colon ': ':',
      ' semicolon ': ';',
      ' apostrophe ': "'",
      ' quote ': '"',
      ' quotation mark ': '"',
      
      // Special characters
      ' hash ': '#',
      ' hashtag ': '#',
      ' dollar ': '$',
      ' dollar sign ': '$',
      ' percent ': '%',
      ' ampersand ': '&',
      ' asterisk ': '*',
      ' star ': '*',
      ' plus ': '+',
      ' equals ': '=',
      ' slash ': '/',
      ' backslash ': '\\',
      ' pipe ': '|',
      
      // Brackets
      ' open parenthesis ': '(',
      ' close parenthesis ': ')',
      ' left parenthesis ': '(',
      ' right parenthesis ': ')',
      ' open bracket ': '[',
      ' close bracket ': ']',
      ' left bracket ': '[',
      ' right bracket ': ']',
      ' open brace ': '{',
      ' close brace ': '}',
      ' left brace ': '{',
      ' right brace ': '}',
    };

    let result = ` ${text} `; // Add spaces for boundary matching
    
    // Apply all replacements
    for (const [spoken, symbol] of Object.entries(replacements)) {
      const regex = new RegExp(spoken, 'gi');
      result = result.replace(regex, symbol);
    }
    
    return result.trim();
  };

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
          
          const normalizedText = finalTranscript.trim();
          if (normalizedText) {
            // Convert spoken punctuation to symbols
            const convertedText = convertSpokenToSymbols(normalizedText);
            resolve(convertedText);
          } else {
            reject(new Error("No speech detected"));
          }
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (timeoutId) clearTimeout(timeoutId);
          
          // Don't throw error for no-speech, just log it
          if (event.error === "no-speech") {
            console.log("⚠️ No speech detected, please try again");
            resolve(""); // Return empty string instead of rejecting
          } else if (event.error === "aborted") {
            console.log("⚠️ Speech recognition aborted");
            resolve(""); // Return empty string instead of rejecting
          } else {
            console.error("❌ Recognition error:", event.error);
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

