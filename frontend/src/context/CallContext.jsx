import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
} from 'react';
import { useSocket } from './SocketContext';
import { ringtone } from '../utils/ringtone';
import { showLocalNotification } from '../utils/notifications';

const CallContext = createContext(null);

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * Call states:
 *   idle | outgoing | incoming | connecting | active
 */
export const CallProvider = ({ children, onToast }) => {
  const { socket } = useSocket();

  const [callState, setCallState] = useState('idle');
  const [callType, setCallType] = useState('audio'); // 'audio' | 'video'
  const [peer, setPeer] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [chatRequest, setChatRequest] = useState(null);
  const [duration, setDuration] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const peerIdRef = useRef(null);
  const durationTimerRef = useRef(null);
  const callStateRef = useRef('idle');

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const stopTimer = () => {
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    setDuration(0);
    durationTimerRef.current = setInterval(() => {
      setDuration((prev) => prev + 1);
    }, 1000);
  };

  const cleanupMediaAndPeer = useCallback(() => {
    ringtone.stop();
    stopTimer();

    if (pcRef.current) {
      try {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch (_e) {
        // ignore
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    peerIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsSpeakerOn(true);
    setIsMinimized(false);
    setDuration(0);
    setStatusLabel('');
    setPeer(null);
    setCallState('idle');
  }, []);

  const acquireMedia = async (type) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Your browser does not support voice/video calls.');
    }
    const constraints = {
      audio: true,
      video: type === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
    };
    return navigator.mediaDevices.getUserMedia(constraints);
  };

  const flushPendingCandidates = async (pc) => {
    if (!pc.remoteDescription) return;
    while (pendingCandidatesRef.current.length > 0) {
      const candidate = pendingCandidatesRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn('Error adding queued ICE candidate:', err);
      }
    }
  };

  const createPeerConnection = useCallback(
    (targetUserId, stream) => {
      const pc = new RTCPeerConnection(ICE_CONFIG);

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      const incomingStream = new MediaStream();
      setRemoteStream(incomingStream);

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          incomingStream.addTrack(track);
        });
        setRemoteStream(new MediaStream(incomingStream.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('call:ice-candidate', {
            to: targetUserId,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          ringtone.stop();
          setCallState('active');
          setStatusLabel('Connected');
          startTimer();
        } else if (state === 'connecting') {
          setStatusLabel('Connecting...');
        } else if (state === 'failed') {
          onToast?.('Call connection failed. Please try again.', 'error');
          cleanupMediaAndPeer();
        } else if (state === 'disconnected') {
          setStatusLabel('Reconnecting...');
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [socket, cleanupMediaAndPeer, onToast]
  );

  // Start outgoing audio/video call
  const startCall = useCallback(
    async (targetUser, type = 'audio') => {
      if (!socket || !targetUser?._id) return;
      if (callStateRef.current !== 'idle') {
        onToast?.('You are already in a call.', 'info');
        return;
      }

      try {
        setPeer(targetUser);
        setCallType(type);
        setCallState('outgoing');
        setStatusLabel('Requesting microphone/camera...');
        peerIdRef.current = targetUser._id;

        const stream = await acquireMedia(type);
        localStreamRef.current = stream;
        setLocalStream(stream);

        const pc = createPeerConnection(targetUser._id, stream);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        setStatusLabel('Ringing...');
        ringtone.startOutgoing();

        socket.emit(
          'call:offer',
          { to: targetUser._id, offer, callType: type },
          (res) => {
            if (!res?.ok) {
              onToast?.(res?.message || 'Unable to place call.', 'error');
              cleanupMediaAndPeer();
            }
          }
        );
      } catch (err) {
        console.error('startCall error:', err);
        const msg =
          err.name === 'NotAllowedError'
            ? 'Microphone or camera permission was denied.'
            : err.message || 'Could not start call.';
        onToast?.(msg, 'error');
        cleanupMediaAndPeer();
      }
    },
    [socket, createPeerConnection, cleanupMediaAndPeer, onToast]
  );

  // Accept incoming call
  const acceptCall = useCallback(async () => {
    if (!socket || !peerIdRef.current || !pendingOfferRef.current) return;

    try {
      ringtone.stop();
      setCallState('connecting');
      setStatusLabel('Connecting...');

      const stream = await acquireMedia(callType);
      localStreamRef.current = stream;
      setLocalStream(stream);

      const pc = createPeerConnection(peerIdRef.current, stream);
      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
      pendingOfferRef.current = null;

      await flushPendingCandidates(pc);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('call:answer', { to: peerIdRef.current, answer }, (res) => {
        if (!res?.ok) {
          onToast?.(res?.message || 'Call could not be connected.', 'error');
          cleanupMediaAndPeer();
        }
      });
    } catch (err) {
      console.error('acceptCall error:', err);
      const msg =
        err.name === 'NotAllowedError'
          ? 'Microphone or camera permission was denied.'
          : err.message || 'Could not accept call.';
      onToast?.(msg, 'error');
      socket.emit('call:decline', { to: peerIdRef.current, reason: 'media_error' });
      cleanupMediaAndPeer();
    }
  }, [socket, callType, createPeerConnection, cleanupMediaAndPeer, onToast]);

  // Decline incoming call
  const declineCall = useCallback(() => {
    if (socket && peerIdRef.current) {
      socket.emit('call:decline', { to: peerIdRef.current, reason: 'declined' });
    }
    cleanupMediaAndPeer();
  }, [socket, cleanupMediaAndPeer]);

  // End active/outgoing call
  const endCall = useCallback(() => {
    if (socket && peerIdRef.current) {
      socket.emit('call:end', { to: peerIdRef.current, reason: 'ended' });
    }
    cleanupMediaAndPeer();
  }, [socket, cleanupMediaAndPeer]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !isCameraOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  const setAudioMode = useCallback((mode) => {
    const wantSpeaker = mode === 'speaker';
    setIsSpeakerOn(wantSpeaker);
    onToast?.(
      wantSpeaker ? 'Speaker mode on' : 'Phone earpiece mode on',
      'info'
    );
  }, [onToast]);

  const toggleSpeaker = useCallback(() => {
    setAudioMode(isSpeakerOn ? 'phone' : 'speaker');
  }, [isSpeakerOn, setAudioMode]);

  const openMessageFromCall = useCallback(() => {
    if (!peer?._id) return;
    setIsMinimized(true);
    setChatRequest({ peer, ts: Date.now() });
  }, [peer]);

  const clearChatRequest = useCallback(() => setChatRequest(null), []);

  // Listen to WebRTC signaling events on Socket.io
  useEffect(() => {
    if (!socket) return undefined;

    const handleIncoming = ({ from, caller, offer, callType: incomingType }) => {
      if (callStateRef.current !== 'idle') {
        socket.emit('call:decline', { to: from, reason: 'busy' });
        return;
      }
      pendingOfferRef.current = offer;
      pendingCandidatesRef.current = [];
      peerIdRef.current = from;
      setPeer(caller || { _id: from, name: 'Unknown User' });
      setCallType(incomingType === 'video' ? 'video' : 'audio');
      setCallState('incoming');
      setStatusLabel(`Incoming ${incomingType === 'video' ? 'video' : 'voice'} call`);
      ringtone.startIncoming();

      if (document.hidden) {
        showLocalNotification(
          `Incoming ${incomingType === 'video' ? 'Video' : 'Voice'} Call`,
          `${caller?.name || 'Someone'} is calling you...`,
          true
        );
      }
    };

    const handleAnswered = async ({ answer }) => {
      ringtone.stop();
      if (!pcRef.current) return;
      try {
        setCallState('connecting');
        setStatusLabel('Connecting...');
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingCandidates(pcRef.current);
      } catch (err) {
        console.error('Error setting remote answer:', err);
        cleanupMediaAndPeer();
      }
    };

    const handleCandidate = async ({ candidate }) => {
      if (!candidate) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.warn('addIceCandidate error:', err);
        }
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const handleDeclined = ({ reason }) => {
      const msg = reason === 'busy' ? 'User is busy on another call.' : 'Call declined.';
      onToast?.(msg, 'info');
      cleanupMediaAndPeer();
    };

    const handleEnded = ({ message }) => {
      if (callStateRef.current !== 'idle') {
        onToast?.(message || 'Call ended.', message?.includes('Follow') ? 'error' : 'info');
      }
      cleanupMediaAndPeer();
    };

    const handleError = ({ message }) => {
      onToast?.(message || 'Call error.', 'error');
      cleanupMediaAndPeer();
    };

    socket.on('call:incoming', handleIncoming);
    socket.on('call:answered', handleAnswered);
    socket.on('call:ice-candidate', handleCandidate);
    socket.on('call:declined', handleDeclined);
    socket.on('call:ended', handleEnded);
    socket.on('call:error', handleError);

    return () => {
      socket.off('call:incoming', handleIncoming);
      socket.off('call:answered', handleAnswered);
      socket.off('call:ice-candidate', handleCandidate);
      socket.off('call:declined', handleDeclined);
      socket.off('call:ended', handleEnded);
      socket.off('call:error', handleError);
    };
  }, [socket, cleanupMediaAndPeer, onToast]);

  // Cleanup on unmount
  useEffect(() => () => cleanupMediaAndPeer(), [cleanupMediaAndPeer]);

  return (
    <CallContext.Provider
      value={{
        callState,
        callType,
        peer,
        isMuted,
        isCameraOff,
        isSpeakerOn,
        isMinimized,
        setIsMinimized,
        chatRequest,
        clearChatRequest,
        openMessageFromCall,
        duration,
        statusLabel,
        localStream,
        remoteStream,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleCamera,
        toggleSpeaker,
        setAudioMode,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};

export const useCall = () => {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used inside CallProvider');
  return ctx;
};
