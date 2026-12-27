import React, { useEffect, useRef } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  MessageSquare,
  Maximize2,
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
    isSpeakerOn,
    isMinimized,
    setIsMinimized,
    openMessageFromCall,
    duration,
    statusLabel,
    localStream,
    remoteStream,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    setAudioMode,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState, isMinimized]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState, isMinimized]);

  // Apply audio output routing when browser supports setSinkId (Chrome/Edge desktop & Android)
  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;

    const applyOutput = async () => {
      try {
        if (typeof audioEl.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const outputs = devices.filter((d) => d.kind === 'audiooutput');
          if (outputs.length > 1) {
            const preferred = isSpeakerOn
              ? outputs.find((d) => /speaker/i.test(d.label)) || outputs[0]
              : outputs.find((d) => /earpiece|handset|phone|receiver/i.test(d.label)) || outputs[outputs.length - 1];
            if (preferred?.deviceId) {
              await audioEl.setSinkId(preferred.deviceId);
            }
          }
        }
        // Subtle volume balance: speaker full volume, phone mode softer
        audioEl.volume = isSpeakerOn ? 1.0 : 0.6;
      } catch (_err) {
        // Browsers without setSinkId handle hardware routing natively
      }
    };

    applyOutput();
  }, [isSpeakerOn, callState]);

  if (callState === 'idle') return null;

  const isVideo = callType === 'video';
  const isIncoming = callState === 'incoming';
  const isActive = callState === 'active';

  // Minimized floating call pill while user opens chat messages
  if (!isIncoming && isMinimized) {
    return (
      <>
        <audio ref={remoteAudioRef} autoPlay playsInline />
        <div
          className="fixed top-2.5 left-2.5 right-2.5 sm:left-auto sm:right-4 sm:w-[360px] z-50 rounded-2xl bg-[#091522]/95 backdrop-blur-md border border-[#3a3f50] shadow-2xl px-3.5 py-2.5 flex items-center gap-3 text-white"
          role="region"
          aria-label="Active call bar"
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
          >
            <Avatar user={peer} size="sm" online />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{peer?.name || 'Unknown'}</p>
              <p className="text-[11px] text-[#e4acfb] font-medium">
                {isActive ? formatDuration(duration) : statusLabel || 'Calling...'} · Tap to return
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className={`p-2 rounded-full transition shrink-0 ${
              isMuted ? 'bg-[#e4acfb] text-[#04111e]' : 'bg-[#3a3f50] text-white hover:bg-[#8c648c]/70'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="p-2 rounded-full bg-[#3a3f50] text-white hover:bg-[#0e6ddd] transition shrink-0"
            title="Expand call"
            aria-label="Expand call"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={endCall}
            className="p-2 rounded-full bg-[#f43f5e] text-white hover:bg-rose-600 transition shrink-0"
            title="End call"
            aria-label="End call"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </>
    );
  }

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
              <span className="p-4 rounded-full bg-theme-danger hover:bg-rose-600 flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                <PhoneOff className="w-6 h-6 text-white" />
              </span>
              <span className="text-xs text-theme-muted">Decline</span>
            </button>

            <button type="button" onClick={acceptCall} className="flex flex-col items-center gap-2 group">
              <span className="p-4 rounded-full bg-theme-primary hover:bg-theme-primaryHover flex items-center justify-center transition transform group-hover:scale-105 shadow-lg">
                {isVideo ? <Video className="w-6 h-6 text-white" /> : <Phone className="w-6 h-6 text-white" />}
              </span>
              <span className="text-xs text-theme-muted">Accept</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative w-full h-[100dvh] sm:h-[82vh] sm:max-w-4xl sm:max-h-[680px] sm:rounded-3xl bg-[#04111e] text-white overflow-hidden shadow-2xl border-0 sm:border border-[#3a3f50] flex flex-col">
          {/* Remote Media Area */}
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
                  <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                    <Avatar user={peer} size="2xl" />
                    <p className="mt-4 text-lg font-semibold">{peer?.name}</p>
                    <p className="text-sm text-[#c1a4d1] mt-1">{statusLabel || 'Connecting...'}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center px-6 text-center">
                <div className={isActive ? '' : 'animate-ring-pulse rounded-full'}>
                  <Avatar user={peer} size="2xl" />
                </div>
                <h2 className="mt-6 text-2xl font-semibold">{peer?.name || 'Unknown User'}</h2>
                {peer?.username && <p className="text-sm text-[#c1a4d1] mt-1">@{peer.username}</p>}
                <p className="mt-3 text-sm font-semibold text-[#e4acfb]">
                  {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                </p>
                <p className="mt-1.5 text-[11px] text-[#c1a4d1]/80 uppercase tracking-wider">
                  {isSpeakerOn ? 'Speaker Audio' : 'Phone Earpiece'}
                </p>
              </div>
            )}

            {/* Video header */}
            {isVideo && (
              <div className="absolute top-0 left-0 right-0 pt-safe px-5 py-4 bg-gradient-to-b from-[#04111e]/85 to-transparent flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar user={peer} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{peer?.name}</p>
                    <p className="text-xs text-[#e4acfb]">
                      {isActive ? formatDuration(duration) : statusLabel || 'Calling...'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Local PiP preview */}
            {isVideo && (
              <div className="absolute bottom-4 right-4 w-28 h-40 sm:w-44 sm:h-32 rounded-2xl overflow-hidden bg-[#0b1929] border-2 border-[#e4acfb]/40 shadow-xl">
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
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#3a3f50] text-[#c1a4d1]">
                    <VideoOff className="w-6 h-6" />
                    <span className="text-[11px] mt-1">Camera off</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Controls Bar: Mute | Speaker | Phone | Camera (video) | Message | End */}
          <div className="px-3 sm:px-6 pt-4 pb-safe bg-[#091522]/95 border-t border-[#252d3e]">
            <div className="flex items-center justify-center flex-wrap gap-3 sm:gap-5 max-w-xl mx-auto">
              {/* Mute */}
              <button
                type="button"
                onClick={toggleMute}
                className="flex flex-col items-center gap-1.5 min-w-[54px]"
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                <span
                  className={`p-3.5 rounded-full transition flex items-center justify-center ${
                    isMuted
                      ? 'bg-[#e4acfb] text-[#04111e]'
                      : 'bg-[#3a3f50] hover:bg-[#8c648c]/70 text-white'
                  }`}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </span>
                <span className="text-[10.5px] text-[#c1a4d1]">{isMuted ? 'Unmute' : 'Mute'}</span>
              </button>

              {/* Speaker */}
              <button
                type="button"
                onClick={() => setAudioMode('speaker')}
                className="flex flex-col items-center gap-1.5 min-w-[54px]"
                aria-label="Speaker mode"
              >
                <span
                  className={`p-3.5 rounded-full transition flex items-center justify-center ${
                    isSpeakerOn
                      ? 'bg-[#0e6ddd] text-white shadow-md'
                      : 'bg-[#3a3f50] hover:bg-[#8c648c]/70 text-white'
                  }`}
                >
                  <Volume2 className="w-5 h-5" />
                </span>
                <span
                  className={`text-[10.5px] ${
                    isSpeakerOn ? 'text-[#e4acfb] font-semibold' : 'text-[#c1a4d1]'
                  }`}
                >
                  Speaker
                </span>
              </button>

              {/* Phone (Earpiece) */}
              <button
                type="button"
                onClick={() => setAudioMode('phone')}
                className="flex flex-col items-center gap-1.5 min-w-[54px]"
                aria-label="Phone earpiece mode"
              >
                <span
                  className={`p-3.5 rounded-full transition flex items-center justify-center ${
                    !isSpeakerOn
                      ? 'bg-[#0e6ddd] text-white shadow-md'
                      : 'bg-[#3a3f50] hover:bg-[#8c648c]/70 text-white'
                  }`}
                >
                  <Phone className="w-5 h-5" />
                </span>
                <span
                  className={`text-[10.5px] ${
                    !isSpeakerOn ? 'text-[#e4acfb] font-semibold' : 'text-[#c1a4d1]'
                  }`}
                >
                  Phone
                </span>
              </button>

              {/* Camera (video calls only) */}
              {isVideo && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  className="flex flex-col items-center gap-1.5 min-w-[54px]"
                  aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                >
                  <span
                    className={`p-3.5 rounded-full transition flex items-center justify-center ${
                      isCameraOff
                        ? 'bg-[#e4acfb] text-[#04111e]'
                        : 'bg-[#3a3f50] hover:bg-[#8c648c]/70 text-white'
                    }`}
                  >
                    {isCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </span>
                  <span className="text-[10.5px] text-[#c1a4d1]">
                    {isCameraOff ? 'Cam On' : 'Camera'}
                  </span>
                </button>
              )}

              {/* Open Message */}
              <button
                type="button"
                onClick={openMessageFromCall}
                className="flex flex-col items-center gap-1.5 min-w-[54px]"
                aria-label="Open chat message"
              >
                <span className="p-3.5 rounded-full bg-[#3a3f50] hover:bg-[#0e6ddd] text-[#e4acfb] hover:text-white transition flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </span>
                <span className="text-[10.5px] text-[#c1a4d1]">Message</span>
              </button>

              {/* End Call */}
              <button
                type="button"
                onClick={endCall}
                className="flex flex-col items-center gap-1.5 min-w-[54px]"
                aria-label="End call"
              >
                <span className="p-3.5 rounded-full bg-[#f43f5e] hover:bg-rose-600 text-white transition shadow-lg flex items-center justify-center">
                  <PhoneOff className="w-5 h-5" />
                </span>
                <span className="text-[10.5px] text-[#fda4af]">End</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallModal;
