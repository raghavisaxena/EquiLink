import { createContext, useContext, useState, ReactNode } from "react";

interface Participant {
  id: string;
  stream: MediaStream;
  name: string;
  isMuted: boolean;
  isVideoOff: boolean;
}

interface MeetingContextType {
  meetingId: string | null;
  localStream: MediaStream | null;
  participants: Participant[];
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  showChat: boolean;
  showParticipants: boolean;
  captions: string[];
  showCaptions: boolean;
  textToSpeechEnabled: boolean;
  signLanguageEnabled: boolean;
  setMeetingId: (id: string | null) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setParticipants: (participants: Participant[]) => void;
  addParticipant: (participant: Participant) => void;
  removeParticipant: (id: string) => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  toggleScreenShare: () => void;
  toggleChat: () => void;
  toggleParticipants: () => void;
  addCaption: (text: string) => void;
  clearCaptions: () => void;
  toggleCaptions: () => void;
  toggleTextToSpeech: () => void;
  toggleSignLanguage: () => void;
}

const MeetingContext = createContext<MeetingContextType | undefined>(undefined);

export const MeetingProvider = ({ children }: { children: ReactNode }) => {
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [captions, setCaptions] = useState<string[]>([]);
  const [showCaptions, setShowCaptions] = useState(false);
  const [textToSpeechEnabled, setTextToSpeechEnabled] = useState(false);
  const [signLanguageEnabled, setSignLanguageEnabled] = useState(false);

  const addParticipant = (participant: Participant) => {
    setParticipants((prev) => {
      if (prev.find((p) => p.id === participant.id)) {
        return prev;
      }
      return [...prev, participant];
    });
  };

  const removeParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  const toggleVideo = () => {
    setIsVideoOff((prev) => !prev);
  };

  const toggleScreenShare = () => {
    setIsScreenSharing((prev) => !prev);
  };

  const toggleChat = () => {
    setShowChat((prev) => !prev);
  };

  const toggleParticipants = () => {
    setShowParticipants((prev) => !prev);
  };

  const addCaption = (text: string) => {
    // Keep last 3 captions for history, but display only the latest
    setCaptions((prev) => {
      const newCaptions = [...prev, text];
      return newCaptions.slice(-3); // Keep last 3 for reference
    });
  };

  const clearCaptions = () => {
    setCaptions([]);
  };

  const toggleCaptions = () => {
    setShowCaptions((prev) => !prev);
  };

  const toggleTextToSpeech = () => {
    setTextToSpeechEnabled((prev) => !prev);
  };

  const toggleSignLanguage = () => {
    setSignLanguageEnabled((prev) => !prev);
  };

  return (
    <MeetingContext.Provider
      value={{
        meetingId,
        localStream,
        participants,
        isMuted,
        isVideoOff,
        isScreenSharing,
        showChat,
        showParticipants,
        captions,
        showCaptions,
        textToSpeechEnabled,
        signLanguageEnabled,
        setMeetingId,
        setLocalStream,
        setParticipants,
        addParticipant,
        removeParticipant,
        toggleMute,
        toggleVideo,
        toggleScreenShare,
        toggleChat,
        toggleParticipants,
        addCaption,
        clearCaptions,
        toggleCaptions,
        toggleTextToSpeech,
        toggleSignLanguage,
      }}
    >
      {children}
    </MeetingContext.Provider>
  );
};

export const useMeeting = () => {
  const context = useContext(MeetingContext);
  if (!context) {
    throw new Error("useMeeting must be used within a MeetingProvider");
  }
  return context;
};

