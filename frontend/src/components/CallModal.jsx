import React, { useEffect, useRef } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { useCall } from '../context/CallContext';
import Avatar from './Avatar';
import { formatDuration } from '../utils/format';

const CallModal = () => {
  const {
    callState,
    callType,
    peer,
    isMuted,
    isCameraOff,
    duration,
    statusLabel,
    localStream,
    remoteStream,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState]);

  if (callState === 'idle') return null;

  const isVideo = callType === 'video';
  const isIncoming = callState === 'incoming';
  const isActive = callState === 'active';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      {/* Hidden audio element ensures voice call audio plays reliably */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {isIncoming ? (
        /* Incoming Call Modal */
        <div className="w-full max-w-sm rounded-2xl bg-[#111b21] text-white p-8 shadow-2xl border border-white/10 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-wa-green mb-6">
            <Volume2 className="w-4 h-4 animate-pulse" />
            <span>Incoming {isVideo ? 'Video' : 'Voice'} Call</span>
          </div>

          <div className="rounded-full animate-ring-pulse">
            <Avatar user={peer} size="2xl" />
          </div>

          <h2 className="mt-6 text-xl font-semibold">{peer?.name || 'Unknown User'}</h2>
          {peer?.username && <p className="text-sm text-white/60 mt-0.5">@{peer.username}</p>}

          <div className="mt-8 flex items-center justify-center gap-8">
            <button
              type="button"
              onClick={declineCall}
              className="flex flex-col items-center gap-2 group"
            >
              <span className="w-14 h-14 rounded-full bg-wa-danger hover:bg-red-600 flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                <PhoneOff className="w-6 h-6 text-white" />
              </span>
              <span className="text-xs text-white/80">Decline</span>
            </button>

            <button
              type="button"
              onClick={acceptCall}
              className="flex flex-col items-center gap-2 group"
            >
              <span className="w-14 h-14 rounded-full bg-wa-green hover:bg-emerald-500 flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                {isVideo ? (
                  <Video className="w-6 h-6 text-white" />
                ) : (
                  <Phone className="w-6 h-6 text-white" />
                )}
              </span>
              <span className="text-xs text-white/80">Accept</span>
            </button>
          </div>
        </div>
      ) : (
        /* Active / Outgoing / Connecting Call Screen */
        <div className="relative w-full max-w-4xl h-[82vh] max-h-[680px] rounded-2xl bg-[#0b141a] text-white overflow-hidden shadow-2xl border border-white/10 flex flex-col">
          {/* Remote Media Area */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#16232b] to-[#0b141a]">
            {isVideo ? (
              <>
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className={`w-full h-full object-cover ${
                    remoteStream?.getVideoTracks().length ? 'opacity-100' : 'opacity-0'
                  } transition-opacity`}
                />
                {!remoteStream?.getVideoTracks().length && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <Avatar user={peer} size="2xl" />
                    <p className="mt-4 text-lg font-semibold">{peer?.name}</p>
                    <p className="text-sm text-white/60 mt-1">{statusLabel || 'Connecting...'}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center">
                <div className={isActive ? '' : 'animate-ring-pulse rounded-full'}>
                  <Avatar user={peer} size="2xl" />
                </div>
                <h2 className="mt-6 text-2xl font-semibold">{peer?.name || 'Unknown User'}</h2>
                {peer?.username && <p className="text-sm text-white/60 mt-1">@{peer.username}</p>}
                <p className="mt-3 text-sm font-medium text-wa-green">
                  {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                </p>
              </div>
            )}

            {/* Top call header overlay for video */}
            {isVideo && (
              <div className="absolute top-0 left-0 right-0 px-5 py-4 bg-gradient-to-b from-black/70 to-transparent flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar user={peer} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{peer?.name}</p>
                    <p className="text-xs text-white/75">
                      {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Local Picture-in-Picture preview for video calls */}
            {isVideo && (
              <div className="absolute bottom-4 right-4 w-36 h-48 sm:w-44 sm:h-32 rounded-xl overflow-hidden bg-black/80 border-2 border-white/20 shadow-xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover scale-x-[-1] ${
                    isCameraOff ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                {isCameraOff && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#1c2a33] text-white/70">
                    <VideoOff className="w-6 h-6" />
                    <span className="text-[11px] mt-1">Camera off</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Controls Bar */}
          <div className="px-6 py-5 bg-[#111b21]/95 border-t border-white/10 flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={toggleMute}
              className={`w-13 h-13 p-3.5 rounded-full transition flex items-center justify-center ${
                isMuted
                  ? 'bg-white text-[#111b21]'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
              title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={toggleCamera}
                className={`p-3.5 rounded-full transition flex items-center justify-center ${
                  isCameraOff
                    ? 'bg-white text-[#111b21]'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
                title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
              >
                {isCameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
              </button>
            )}

            <button
              type="button"
              onClick={endCall}
              className="p-3.5 rounded-full bg-wa-danger hover:bg-red-600 text-white transition shadow-lg"
              title="End call"
              aria-label="End call"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallModal;
