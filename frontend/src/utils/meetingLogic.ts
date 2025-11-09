import { ref, onValue, set, off, onDisconnect } from "firebase/database";
import { realtimeDb } from "@/firebaseConfig";
import { auth } from "@/firebaseConfig";

export interface MeetingConfig {
  meetingId: string;
  localVideoRef: React.RefObject<HTMLVideoElement>;
  setRemoteStreams: (streams: MediaStream[]) => void;
  onError?: (error: Error) => void;
}

let localStream: MediaStream | null = null;
let peerConnections: Map<string, RTCPeerConnection> = new Map();
let remoteStreams: MediaStream[] = [];

const iceServers = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export const initializeCall = async (config: MeetingConfig): Promise<MediaStream | null> => {
  const { meetingId, localVideoRef, setRemoteStreams, onError } = config;

  try {
    // Get user media
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }

    // Set up Firebase Realtime Database signaling
    const meetingRef = ref(realtimeDb, `meetings/${meetingId}`);
    const user = auth.currentUser;
    const userId = user?.uid || `user_${Date.now()}`;

    // Listen for new participants
    onValue(meetingRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) return;

      const participants = Object.keys(data.participants || {});
      
      participants.forEach((participantId) => {
        if (participantId !== userId && !peerConnections.has(participantId)) {
          createPeerConnection(participantId, meetingId, setRemoteStreams);
        }
      });
    });

    // Add self to meeting
    await set(ref(realtimeDb, `meetings/${meetingId}/participants/${userId}`), {
      joinedAt: Date.now(),
      name: user?.displayName || "Anonymous",
    });

    // Set up disconnect handler
    onDisconnect(ref(realtimeDb, `meetings/${meetingId}/participants/${userId}`)).remove();

    return localStream;
  } catch (error: any) {
    console.error("Error initializing call:", error);
    onError?.(error);
    return null;
  }
};

const createPeerConnection = async (
  participantId: string,
  meetingId: string,
  setRemoteStreams: (streams: MediaStream[]) => void
) => {
  const pc = new RTCPeerConnection(iceServers);

  // Add local stream tracks
  if (localStream) {
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream!);
    });
  }

  // Handle remote stream
  pc.ontrack = (event) => {
    const remoteStream = event.streams[0];
    if (remoteStream && !remoteStreams.find((s) => s.id === remoteStream.id)) {
      remoteStreams.push(remoteStream);
      setRemoteStreams([...remoteStreams]);
    }
  };

  // Handle ICE candidates
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      const user = auth.currentUser;
      const userId = user?.uid || `user_${Date.now()}`;
      set(
        ref(
          realtimeDb,
          `meetings/${meetingId}/signals/${participantId}/ice/${userId}`
        ),
        event.candidate.toJSON()
      );
    }
  };

  // Create offer
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const user = auth.currentUser;
  const userId = user?.uid || `user_${Date.now()}`;

  // Send offer
  await set(
    ref(realtimeDb, `meetings/${meetingId}/signals/${participantId}/offer/${userId}`),
    offer.toJSON()
  );

  // Listen for answer
  const answerRef = ref(
    realtimeDb,
    `meetings/${meetingId}/signals/${userId}/answer/${participantId}`
  );
  onValue(answerRef, (snapshot) => {
    const answer = snapshot.val();
    if (answer) {
      pc.setRemoteDescription(new RTCSessionDescription(answer));
      off(answerRef);
    }
  });

  // Listen for ICE candidates
  const iceRef = ref(
    realtimeDb,
    `meetings/${meetingId}/signals/${userId}/ice/${participantId}`
  );
  onValue(iceRef, (snapshot) => {
    const candidate = snapshot.val();
    if (candidate) {
      pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
  });

  peerConnections.set(participantId, pc);
};

export const endCall = () => {
  // Stop local stream
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
  }

  // Close all peer connections
  peerConnections.forEach((pc) => {
    pc.close();
  });
  peerConnections.clear();

  // Clear remote streams
  remoteStreams = [];

  // Remove from Firebase
  const user = auth.currentUser;
  if (user) {
    // This will be handled by onDisconnect
  }
};

export const toggleMute = (muted: boolean) => {
  if (localStream) {
    localStream.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }
};

export const toggleVideo = (videoOff: boolean) => {
  if (localStream) {
    localStream.getVideoTracks().forEach((track) => {
      track.enabled = !videoOff;
    });
  }
};

export const startScreenShare = async (
  localVideoRef: React.RefObject<HTMLVideoElement>
): Promise<MediaStream> => {
  try {
    const screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = screenStream;
    }

    // Replace video track in all peer connections
    peerConnections.forEach((pc) => {
      const videoTrack = screenStream.getVideoTracks()[0];
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && videoTrack) {
        sender.replaceTrack(videoTrack);
      }
    });

    return screenStream;
  } catch (error) {
    console.error("Error starting screen share:", error);
    throw error;
  }
};

export const stopScreenShare = async (
  localVideoRef: React.RefObject<HTMLVideoElement>
) => {
  try {
    // Get user media again
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    // Replace video track in all peer connections
    peerConnections.forEach((pc) => {
      const videoTrack = stream.getVideoTracks()[0];
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && videoTrack) {
        sender.replaceTrack(videoTrack);
      }
    });

    localStream = stream;
  } catch (error) {
    console.error("Error stopping screen share:", error);
    throw error;
  }
};

