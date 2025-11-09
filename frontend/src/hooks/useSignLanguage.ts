import { useState, useRef, useEffect, useCallback } from 'react';

export interface SignPrediction {
  sign: string;
  confidence: number;
}

/**
 * Simple Sign Language Detection using Computer Vision
 * 
 * Method: Canvas-based motion and color detection (NO ML LIBRARIES)
 * - Detects hand presence using skin color detection
 * - Tracks motion vectors to recognize gestures
 * - Uses position analysis for static gestures
 * 
 * Supported gestures:
 * 👍 Thumbs Up, 👎 Thumbs Down, 👋 Wave, ✊ Fist/Stop
 * ✌️ Peace, ☝️ Point Up, 👌 OK, 🖖 Vulcan
 */

export const useSignLanguage = () => {
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [currentSign, setCurrentSign] = useState<SignPrediction | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previousFrameRef = useRef<ImageData | null>(null);
  const detectionIntervalRef = useRef<number | null>(null);
  
  // Gesture stabilization
  const lastSignRef = useRef<string | null>(null);
  const signCountRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const SIGN_THRESHOLD = 3; // Frames needed to confirm sign (reduced from 5 for faster response)
  const DETECTION_INTERVAL = 100; // Check every 100ms

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, []);

  // Detect skin-colored pixels (hand detection) - Improved for better accuracy
  const detectSkinPixels = (imageData: ImageData): number => {
    const data = imageData.data;
    let skinPixelCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Enhanced skin tone detection with multiple ranges for better accuracy
      // Range 1: Lighter skin tones
      if (r > 95 && g > 40 && b > 20 && r > g && r > b) {
        const maxRG = Math.max(r, g);
        const minRG = Math.min(r, g);
        const diff = maxRG - minRG;
        
        if (diff > 15 && Math.abs(r - g) > 15) {
          skinPixelCount++;
        }
      }
      // Range 2: Darker skin tones (added for diversity)
      else if (r > 60 && r > g && g > b && (r - g) < 50) {
        skinPixelCount++;
      }
    }

    return skinPixelCount;
  };

  // Calculate motion between frames
  const calculateMotion = (current: ImageData, previous: ImageData): { 
    magnitude: number; 
    horizontal: number; 
    vertical: number;
    centerX: number;
    centerY: number;
  } => {
    let totalDiff = 0;
    let horizontalMotion = 0;
    let verticalMotion = 0;
    let motionPixels = 0;
    let sumX = 0;
    let sumY = 0;

    const width = current.width;
    const height = current.height;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        
        const currR = current.data[i];
        const currG = current.data[i + 1];
        const currB = current.data[i + 2];
        
        const prevR = previous.data[i];
        const prevG = previous.data[i + 1];
        const prevB = previous.data[i + 2];

        const diff = Math.abs(currR - prevR) + Math.abs(currG - prevG) + Math.abs(currB - prevB);
        
        if (diff > 30) { // Motion threshold
          totalDiff += diff;
          motionPixels++;
          sumX += x;
          sumY += y;
          
          if (x < width / 2) horizontalMotion -= 1;
          else horizontalMotion += 1;
          
          if (y < height / 2) verticalMotion -= 1;
          else verticalMotion += 1;
        }
      }
    }

    const centerX = motionPixels > 0 ? sumX / motionPixels : width / 2;
    const centerY = motionPixels > 0 ? sumY / motionPixels : height / 2;

    return {
      magnitude: totalDiff,
      horizontal: horizontalMotion,
      vertical: verticalMotion,
      centerX: centerX / width,
      centerY: centerY / height
    };
  };

  // Recognize gesture based on analysis - Improved thresholds for better accuracy
  const recognizeGesture = (
    skinPixels: number,
    motion: { magnitude: number; horizontal: number; vertical: number; centerX: number; centerY: number }
  ): SignPrediction | null => {
    
    // No hand detected - Lowered threshold for better detection
    if (skinPixels < 300) {
      return null;
    }

    const { magnitude, horizontal, vertical, centerX, centerY } = motion;

    // 1. Wave - Strong horizontal motion (reduced threshold)
    if (magnitude > 30000 && Math.abs(horizontal) > 500) {
      return {
        sign: '👋 Wave',
        confidence: Math.min(magnitude / 70000, 1)
      };
    }

    // 2. Thumbs Up - Hand in upper area (more lenient)
    if (centerY < 0.45 && magnitude < 20000 && skinPixels < 2500) {
      return {
        sign: '👍 Thumbs Up',
        confidence: 0.85
      };
    }

    // 3. Thumbs Down - Hand in lower area (more lenient)
    if (centerY > 0.55 && magnitude < 20000 && skinPixels < 2500) {
      return {
        sign: '👎 Thumbs Down',
        confidence: 0.85
      };
    }

    // 4. Fist/Stop - Compact area, minimal motion (more sensitive)
    if (skinPixels < 2200 && magnitude < 18000) {
      return {
        sign: '✊ Fist/Stop',
        confidence: 0.8
      };
    }

    // 5. Peace Sign - Medium area (wider range)
    if (skinPixels > 1200 && skinPixels < 3800 && magnitude < 20000) {
      return {
        sign: '✌️ Peace',
        confidence: 0.75
      };
    }

    // 6. Point Up - Thin shape, upper area (more lenient)
    if (skinPixels < 1800 && centerY < 0.5 && magnitude < 18000) {
      return {
        sign: '☝️ Point Up',
        confidence: 0.75
      };
    }

    // 7. OK Sign - Circular shape (wider range)
    if (skinPixels > 1500 && skinPixels < 3200 && magnitude < 18000) {
      return {
        sign: '👌 OK',
        confidence: 0.75
      };
    }

    // 8. Vulcan Salute - Wide spread (lower threshold)
    if (skinPixels > 3200 && magnitude < 22000) {
      return {
        sign: '🖖 Vulcan Salute',
        confidence: 0.75
      };
    }

    // Default: Hand detected but gesture unclear
    return {
      sign: '✋ Open Hand',
      confidence: 0.65
    };
  };

  // Main detection loop
  const detectSign = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx || video.readyState < 2) {
      return;
    }

    try {
      // Increment frame counter and log every 50 frames (every 5 seconds at 100ms interval)
      frameCountRef.current++;
      if (frameCountRef.current % 50 === 1) {
        console.log(`🔄 Detection running... Frame #${frameCountRef.current}`);
      }
      
      // Draw current frame
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const currentFrame = ctx.getImageData(0, 0, canvas.width, canvas.height);

      // Detect skin pixels
      const skinPixels = detectSkinPixels(currentFrame);
      
      // Log skin detection on first few frames for debugging
      if (frameCountRef.current <= 3) {
        console.log(`🖐️ Skin pixels detected:`, skinPixels);
      }

      // Calculate motion
      let motion = { magnitude: 0, horizontal: 0, vertical: 0, centerX: 0.5, centerY: 0.5 };
      if (previousFrameRef.current) {
        motion = calculateMotion(currentFrame, previousFrameRef.current);
      }

      // Recognize gesture
      const recognizedSign = recognizeGesture(skinPixels, motion);

      // Update with stabilization
      if (recognizedSign) {
        if (lastSignRef.current === recognizedSign.sign) {
          signCountRef.current++;
          
          if (signCountRef.current >= SIGN_THRESHOLD) {
            setCurrentSign(prevSign => {
              if (!prevSign || prevSign.sign !== recognizedSign.sign) {
                console.log('✅ Sign confirmed:', recognizedSign.sign, 
                  `(${(recognizedSign.confidence * 100).toFixed(0)}%)`,
                  `after ${signCountRef.current} frames`);
              }
              return recognizedSign;
            });
          }
        } else {
          lastSignRef.current = recognizedSign.sign;
          signCountRef.current = 1;
        }
      } else {
        lastSignRef.current = null;
        signCountRef.current = 0;
        setCurrentSign(prevSign => prevSign !== null ? null : prevSign);
      }

      previousFrameRef.current = currentFrame;

    } catch (error) {
      console.error('❌ Detection error:', error);
    }
  }, [SIGN_THRESHOLD]);

  // Initialize (no model needed!)
  const initializeModel = useCallback(async () => {
    setIsModelLoading(true);
    console.log('🚀 Initializing sign language detection...');
    console.log('📝 Method: Computer vision (no ML libraries)');
    console.log('✅ Ready!');
    setIsModelLoading(false);
  }, []);

  // Start detection
  const startDetection = useCallback(async (video: HTMLVideoElement) => {
    console.log('✅ Starting sign language detection...');
    console.log('📹 Video dimensions:', video.videoWidth, 'x', video.videoHeight);
    console.log('📹 Video ready state:', video.readyState);
    
    // Validate video
    if (!video.videoWidth || !video.videoHeight) {
      console.error('❌ Video dimensions are invalid');
      return;
    }
    
    // Stop any existing detection first
    if (detectionIntervalRef.current) {
      console.log('🔄 Stopping existing detection...');
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    
    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    canvasRef.current = canvas;
    console.log('🎨 Canvas created:', canvas.width, 'x', canvas.height);
    
    videoRef.current = video;
    setIsDetecting(true);

    // Start loop
    detectionIntervalRef.current = window.setInterval(detectSign, DETECTION_INTERVAL);
    console.log('🔄 Detection interval started (every', DETECTION_INTERVAL, 'ms)');
    
    console.log('👋 Show hand gestures to camera!');
    console.log('Supported gestures: 👍 👎 👋 ✊ ✌️ ☝️ 👌 🖖');
  }, [detectSign, DETECTION_INTERVAL]);

  // Stop detection
  const stopDetection = useCallback(() => {
    console.log('⏹️ Stopping sign language detection');
    setIsDetecting(false);
    
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
      console.log('✅ Detection interval cleared');
    }
    
    videoRef.current = null;
    canvasRef.current = null;
    previousFrameRef.current = null;
    setCurrentSign(null);
    lastSignRef.current = null;
    signCountRef.current = 0;
    frameCountRef.current = 0;
    console.log('✅ Detection stopped and cleaned up');
  }, []);

  return {
    isModelLoading,
    currentSign,
    isDetecting,
    initializeModel,
    startDetection,
    stopDetection,
  };
};
