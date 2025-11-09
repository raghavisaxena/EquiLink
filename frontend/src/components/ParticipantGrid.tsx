import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Mic, MicOff, Video, VideoOff, User } from "lucide-react";

interface ParticipantGridProps {
  localRef: React.RefObject<HTMLVideoElement>;
  remoteStreams: MediaStream[];
  localStream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
}

export const ParticipantGrid = ({
  localRef,
  remoteStreams,
  localStream,
  isMuted,
  isVideoOff,
}: ParticipantGridProps) => {
  const remoteVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  useEffect(() => {
    remoteStreams.forEach((stream) => {
      const videoElement = remoteVideoRefs.current.get(stream.id);
      if (videoElement && videoElement.srcObject !== stream) {
        videoElement.srcObject = stream;
      }
    });
  }, [remoteStreams]);

  const setRemoteVideoRef = (streamId: string, element: HTMLVideoElement | null) => {
    if (element) {
      remoteVideoRefs.current.set(streamId, element);
      const stream = remoteStreams.find((s) => s.id === streamId);
      if (stream) {
        element.srcObject = stream;
      }
    } else {
      remoteVideoRefs.current.delete(streamId);
    }
  };

  const totalParticipants = 1 + remoteStreams.length;
  
  // Professional grid layout based on participant count
  const getGridClasses = () => {
    if (totalParticipants === 1) {
      return "grid-cols-1 max-w-4xl mx-auto";
    } else if (totalParticipants === 2) {
      return "grid-cols-1 md:grid-cols-2 max-w-7xl mx-auto";
    } else if (totalParticipants <= 4) {
      return "grid-cols-1 sm:grid-cols-2 max-w-7xl mx-auto";
    } else if (totalParticipants <= 6) {
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-7xl mx-auto";
    } else {
      return "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 max-w-[1400px] mx-auto";
    }
  };

  return (
    <div className="flex-1 p-3 sm:p-4 md:p-6 overflow-auto bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      <div className={`grid gap-3 sm:gap-4 md:gap-6 h-full items-center justify-center ${getGridClasses()}`}>
        {/* Local Video */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="relative w-full h-full min-h-[200px] sm:min-h-[300px] md:min-h-[400px]"
        >
          <Card className="relative overflow-hidden bg-gray-950/50 border-2 border-gray-800/50 shadow-2xl h-full rounded-xl group hover:border-primary/30 transition-all duration-300">
            {isVideoOff ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-950 to-gray-900">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary/20 backdrop-blur-sm flex items-center justify-center border-2 border-primary/30">
                    <User className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
                  </div>
                  <span className="text-sm sm:text-base text-gray-300 font-medium">You</span>
                </div>
              </div>
            ) : (
              <video
                ref={localRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10">
              {isMuted ? (
                <MicOff className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" />
              ) : (
                <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-400" />
              )}
              <span className="text-xs sm:text-sm text-white font-medium">You</span>
            </div>
            <div className="absolute top-2 right-2 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-900 shadow-lg animate-pulse"></div>
          </Card>
        </motion.div>

        {/* Remote Videos */}
        {remoteStreams.map((stream, index) => (
          <motion.div
            key={stream.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: index * 0.1, ease: "easeOut" }}
            className="relative w-full h-full min-h-[200px] sm:min-h-[300px] md:min-h-[400px]"
          >
            <Card className="relative overflow-hidden bg-gray-950/50 border-2 border-gray-800/50 shadow-2xl h-full rounded-xl group hover:border-primary/30 transition-all duration-300">
              <video
                ref={(el) => setRemoteVideoRef(stream.id, el)}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10">
                <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-400" />
                <span className="text-xs sm:text-sm text-white font-medium">Participant {index + 1}</span>
              </div>
              <div className="absolute top-2 right-2 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-900 shadow-lg"></div>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

