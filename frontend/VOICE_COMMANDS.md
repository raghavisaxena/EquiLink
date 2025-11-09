# Voice Command Feature for Video Calling

## Overview
Added comprehensive voice command functionality to the video calling screen, allowing users to control all meeting features hands-free using natural language commands.

## Features

### Voice-Controlled Meeting Functions

The voice command button (🔊 Voice) in the control bar allows users to control:

1. **Microphone Control**
   - "Mute mic" - Mutes your microphone
   - "Unmute mic" - Unmutes your microphone

2. **Camera Control**
   - "Turn off camera" / "Disable camera" / "Stop camera"
   - "Turn on camera" / "Enable camera" / "Start camera"

3. **Captions Control**
   - "Show captions" / "Enable captions" / "Turn on captions"
   - "Hide captions" / "Disable captions" / "Turn off captions"

4. **Sign Language Detection**
   - "Enable sign to text" / "Turn on sign language" / "Start sign detection"
   - "Disable sign to text" / "Turn off sign language" / "Stop sign detection"

5. **Screen Sharing**
   - "Share screen" / "Start sharing screen"
   - "Stop sharing" / "Stop screen share"

6. **Hand Raising**
   - "Raise hand"
   - "Lower hand"

7. **Participants & Chat**
   - "Show participants"
   - "Open chat" / "Show TTS chat"

8. **Leave Meeting**
   - "Leave meeting" / "Exit meeting" / "End meeting"

## How to Use

### Step 1: Click the Voice Button
- Look for the **🔊 Voice** button in the meeting control bar
- It's located between the main controls and the "More" menu
- Available to all users (not just accessibility users)

### Step 2: Listen for Instructions
- The system will announce all available commands
- Wait for the voice prompt to finish

### Step 3: Speak Your Command
- You have 8 seconds to say your command
- Speak clearly and naturally
- Example: "Turn off camera" or "Show captions"

### Step 4: Receive Confirmation
- The system will confirm the action with voice feedback
- Visual changes will occur immediately (e.g., camera turns off)
- If command not recognized, system will ask you to try again

## Visual Feedback

### Voice Button States

1. **Normal State**
   - Gray icon with "Voice" label
   - Ready to receive commands

2. **Listening State**
   - Blue pulsing icon
   - "Listening" label
   - Button disabled during listening

3. **Speaking State**
   - System provides audio feedback
   - Confirms action taken

## Smart Features

### 1. State Awareness
The system checks current state before executing commands:
- "Mute mic" when already muted → "Microphone is already muted"
- "Turn off camera" when already off → "Camera is already off"
- Prevents unnecessary toggles

### 2. Natural Language Processing
Flexible command recognition:
- "Turn off video" = "Disable camera" = "Stop camera"
- "Show captions" = "Enable captions" = "Turn on captions"
- Works with variations of the same command

### 3. Error Handling
- 8-second timeout for command input
- Clear error messages if command fails
- Suggestions for correct commands

### 4. Accessibility Enhancement
- Originally designed for users with motor/visual disabilities
- Now available to ALL users for convenience
- Voice feedback confirms every action

## Technical Implementation

### File: `MeetingControls.tsx`

```typescript
const handleVoiceCommand = async () => {
  stopListening();
  try {
    // Announce available commands
    await speak("Listening for commands. Say: mute mic, unmute mic...");
    
    // Listen for 8 seconds
    const command = await listen({ timeout: 8000 });
    const normalized = command.toLowerCase().trim();
    
    // Process command with state checking
    if (normalized.includes("mute") && !isMuted) {
      handleMute();
      await speak("Microphone muted");
    }
    // ... more commands
    
  } catch (error) {
    toast.error("Voice command failed. Please try again.");
  }
};
```

### Voice Assistant Hook

Uses `useVoiceAssistant` hook which provides:
- `speak(text)` - Text-to-speech output
- `listen({ timeout })` - Speech recognition input
- `isListening` - Current listening state
- `stopListening()` - Stop listening manually

## Example Usage Scenarios

### Scenario 1: Quick Mute During Meeting
1. Click Voice button
2. Say "Mute mic"
3. Hear "Microphone muted"
4. Continue meeting

### Scenario 2: Enable Multiple Features
1. Click Voice button → "Show captions"
2. Wait for confirmation
3. Click Voice button again → "Enable sign to text"
4. Wait for confirmation
5. Both features now active

### Scenario 3: Screen Sharing
1. Click Voice button
2. Say "Share screen"
3. Select screen/window to share
4. Hear "Screen sharing started"

### Scenario 4: Leave Meeting
1. Click Voice button
2. Say "Leave meeting"
3. Hear "Leaving meeting"
4. Meeting ends after 1 second

## Supported Command Patterns

### Microphone Commands
```
✅ "mute mic"
✅ "mute microphone"
✅ "mute"
✅ "unmute mic"
✅ "unmute"
```

### Camera Commands
```
✅ "turn off camera"
✅ "turn off video"
✅ "disable camera"
✅ "stop camera"
✅ "turn on camera"
✅ "enable camera"
✅ "start camera"
```

### Captions Commands
```
✅ "show captions"
✅ "enable captions"
✅ "turn on captions"
✅ "hide captions"
✅ "disable captions"
✅ "turn off captions"
```

### Sign Language Commands
```
✅ "enable sign to text"
✅ "turn on sign language"
✅ "start sign detection"
✅ "disable sign to text"
✅ "turn off sign language"
✅ "stop sign detection"
```

### Screen Sharing Commands
```
✅ "share screen"
✅ "start sharing screen"
✅ "share display"
✅ "stop sharing"
✅ "stop screen share"
```

### Hand Raising Commands
```
✅ "raise hand"
✅ "lower hand"
```

### Navigation Commands
```
✅ "show participants"
✅ "open chat"
✅ "show TTS chat"
✅ "leave meeting"
✅ "exit meeting"
✅ "end meeting"
```

## Browser Compatibility

### Supported Browsers
- ✅ Chrome/Chromium (Desktop & Mobile)
- ✅ Edge (Desktop)
- ✅ Safari (Desktop & iOS)
- ✅ Firefox (Desktop)

### Required Permissions
- 🎤 Microphone access (for voice commands)
- 🔊 Audio output (for voice feedback)

### Not Supported
- ❌ Internet Explorer
- ❌ Very old browser versions

## Benefits

### For All Users
1. **Hands-Free Control** - No need to click during important moments
2. **Multitasking** - Control meeting while typing or presenting
3. **Quick Access** - Faster than navigating menus
4. **Reduced Clicks** - Single voice command vs multiple clicks

### For Accessibility Users
1. **Motor Disability** - No fine motor control needed
2. **Visual Impairment** - Audio-only interface
3. **Cognitive Load** - Natural language, no memorization

### For Presenters
1. **Stay Focused** - Don't lose train of thought
2. **Professional** - Seamless control transitions
3. **Efficiency** - Quick mute/unmute during Q&A

## Troubleshooting

### Voice Command Not Working
1. **Check Microphone Permission**
   - Browser should request permission on first use
   - Check browser settings → Site permissions

2. **Ensure Quiet Environment**
   - Background noise can interfere
   - Speak clearly and at normal volume

3. **Try Different Phrasing**
   - "Turn off camera" instead of "Camera off"
   - Use full phrases from the supported list

### Command Not Recognized
- Wait for the instruction announcement to complete
- Speak within 8 seconds of the beep/prompt
- Avoid extra words: "Please turn off camera" → Just say "Turn off camera"

### No Voice Feedback
- Check system volume
- Ensure browser has audio permission
- Check if other tabs are playing audio

## Future Enhancements

Potential improvements:
1. **Shorter Commands** - "Camera off" instead of "Turn off camera"
2. **Multi-Command** - "Mute mic and turn off camera"
3. **Custom Phrases** - User-defined command aliases
4. **Hotkey Activation** - Press key to start listening (like "Ctrl+Space")
5. **Visual Waveform** - Show audio input level while listening
6. **Command History** - Review previously used commands

## Testing

To test the voice command feature:

1. Start development server: `npm run dev`
2. Join or create a meeting
3. Grant microphone permission
4. Click the Voice button (🔊)
5. Wait for instruction prompt
6. Say a test command: "Mute mic"
7. Verify:
   - ✅ Action executes (mic mutes)
   - ✅ Voice feedback ("Microphone muted")
   - ✅ Visual update (mic icon changes)

## Code Structure

```
MeetingControls.tsx
├── handleVoiceCommand()
│   ├── speak() - Announce available commands
│   ├── listen() - Capture user command
│   ├── Command Processing
│   │   ├── Microphone control
│   │   ├── Camera control
│   │   ├── Captions control
│   │   ├── Sign language control
│   │   ├── Screen sharing control
│   │   ├── Hand raising control
│   │   ├── Navigation controls
│   │   └── Error handling
│   └── speak() - Confirm action
│
└── Voice Button UI
    ├── Normal state (gray)
    ├── Listening state (blue, pulsing)
    └── Tooltip (command info)
```

## Summary

✅ **Complete voice control** for all meeting features  
✅ **Natural language commands** - speak naturally  
✅ **Smart state checking** - prevents redundant actions  
✅ **Audio feedback** - confirms every action  
✅ **Available to everyone** - not just accessibility users  
✅ **8-second timeout** - enough time to speak clearly  
✅ **Error handling** - graceful failures with suggestions  
✅ **Visual feedback** - button animates while listening  

The voice command feature makes EquiLink meetings more accessible, efficient, and user-friendly for everyone! 🎙️✨
