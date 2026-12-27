import React, { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, Volume2 } from 'lucide-react';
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
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
  }, [localStream, callState]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) remoteVideoRef.current.srcObject = remoteStream;
    if (remoteAudioRef.current && remoteStream) remoteAudioRef.current.srcObject = remoteStream;
  }, [remoteStream, callState]);

  if (callState === 'idle') return null;

  const isVideo = callType === 'video';
  const isIncoming = callState === 'incoming';
  const isActive = callState === 'active';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-theme-canvas/90 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {isIncoming ? (
        <div className="w-[92%] max-w-sm rounded-3xl bg-theme-surface text-theme-text p-8 shadow-2xl border border-theme-borderStrong flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-theme-accent mb-6">
            <Volume2 className="w-4 h-4 animate-pulse" />
            <span>Incoming {isVideo ? 'Video' : 'Voice'} Call</span>
          </div>

          <div className="rounded-full animate-ring-pulse">
            <Avatar user={peer} size="2xl" />
          </div>

          <h2 className="mt-6 text-xl font-semibold">{peer?.name || 'Unknown User'}</h2>
          {peer?.username && <p className="text-sm text-theme-muted mt-0.5">@{peer.username}</p>}

          <div className="mt-8 flex items-center justify-center gap-10">
            <button type="button" onClick={declineCall} className="flex flex-col items-center gap-2 group">
              <span className="w-15 h-15 p-4 rounded-full bg-theme-danger hover:bg-rose-600 flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                <PhoneOff className="w-6 h-6 text-white" />
              </span>
              <span className="text-xs text-theme-muted">Decline</span>
            </button>

            <button type="button" onClick={acceptCall} className="flex flex-col items-center gap-2 group">
              <span className="w-15 h-15 p-4 rounded-full bg-theme-primary hover:bg-theme-primaryHover flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                {isVideo ? <Video className="w-6 h-6 text-white" /> : <Phone className="w-6 h-6 text-white" />}
              </span>
              <span className="text-xs text-theme-muted">Accept</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative w-full h-[100dvh] sm:h-[82vh] sm:max-w-4xl sm:max-h-[680px] sm:rounded-3xl bg-theme-canvas text-theme-text overflow-hidden shadow-2xl border-0 sm:border border-theme-borderStrong flex flex-col">
          <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,_#112236_0%,_#04111e_75%)]">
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
                    <p className="text-sm text-theme-muted mt-1">{statusLabel || 'Connecting...'}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center px-6 text-center">
                <div className={isActive ? '' : 'animate-ring-pulse rounded-full'}>
                  <Avatar user={peer} size="2xl" />
                </div>
                <h2 className="mt-6 text-2xl font-semibold">{peer?.name || 'Unknown User'}</h2>
                {peer?.username && <p className="text-sm text-theme-muted mt-1">@{peer.username}</p>}
                <p className="mt-3 text-sm font-semibold text-theme-accent">
                  {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                </p>
              </div>
            )}

            {isVideo && (
              <div className="absolute top-0 left-0 right-0 pt-safe px-5 py-4 bg-gradient-to-b from-[#04111e]/85 to-transparent flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar user={peer} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{peer?.name}</p>
                    <p className="text-xs text-theme-accent">
                      {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {isVideo && (
              <div className="absolute bottom-4 right-4 w-28 h-40 sm:w-44 sm:h-32 rounded-2xl overflow-hidden bg-theme-surface border-2 border-theme-accent/40 shadow-xl">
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
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-theme-hover text-theme-muted">
                    <VideoOff className="w-6 h-6" />
                    <span className="text-[11px] mt-1">Camera off</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-6 py-5 pb-safe bg-theme-header/95 border-t border-theme-border flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={toggleMute}
              className={`p-4 rounded-full transition flex items-center justify-center ${
                isMuted
                  ? 'bg-theme-accent text-theme-canvas'
                  : 'bg-theme-hover hover:bg-theme-secondary/70 text-white'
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
                className={`p-4 rounded-full transition flex items-center justify-center ${
                  isCameraOff
                    ? 'bg-theme-accent text-theme-canvas'
                    : 'bg-theme-hover hover:bg-theme-secondary/70 text-white'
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
              className="p-4 rounded-full bg-theme-danger hover:bg-rose-600 text-white transition shadow-lg"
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
