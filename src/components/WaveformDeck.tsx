import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Volume2 } from "lucide-react";

export interface TimelineEntry {
  id: string;
  startSec: number;
  endSec: number;
  breakEndSec: number;
  speechDurationSec: number;
  breakDurationSec: number;
}

interface WaveformDeckProps {
  narrationTitle: string;
  downloadFilename: string;
  masterAudioUrl: string | null;
  totalDurationSec: number;
  waveformPeaks: number[];
  timeline: TimelineEntry[];
  isGenerating: boolean;
  generationProgress: {
    completed: number;
    total: number;
    currentLabel: string;
  } | null;
  onGenerate: () => void;
  activeSegmentId: string | null;
  onSelectTimeSegment?: (segmentId: string) => void;
  seekRequestSec: { time: number; nonce: number } | null;
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export const WaveformDeck: React.FC<WaveformDeckProps> = ({
  narrationTitle,
  downloadFilename,
  masterAudioUrl,
  totalDurationSec,
  waveformPeaks,
  timeline,
  isGenerating,
  generationProgress,
  onGenerate,
  activeSegmentId,
  onSelectTimeSegment,
  seekRequestSec,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  }, [masterAudioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (!seekRequestSec || !audioRef.current || !masterAudioUrl) return;
    const audio = audioRef.current;
    const clamped = Math.max(0, Math.min(seekRequestSec.time, totalDurationSec || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  }, [seekRequestSec, masterAudioUrl, totalDurationSec]);

  useEffect(() => {
    if (!isPlaying) return;
    let frameId = 0;

    const tick = () => {
      if (audioRef.current) {
        const t = audioRef.current.currentTime;
        setCurrentTime(t);
        if (onSelectTimeSegment && timeline.length > 0) {
          const hit = timeline.find(
            (item) => t >= item.startSec && t <= item.breakEndSec
          );
          if (hit && hit.id !== activeSegmentId) {
            onSelectTimeSegment(hit.id);
          }
        }
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, timeline, activeSegmentId, onSelectTimeSegment]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !masterAudioUrl) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio || !masterAudioUrl) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current || !audioRef.current || !masterAudioUrl || totalDurationSec <= 0) {
      return;
    }
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * totalDurationSec;
    audioRef.current.currentTime = targetSec;
    setCurrentTime(targetSec);
  };

  const progressRatio =
    totalDurationSec > 0 ? Math.min(1, currentTime / totalDurationSec) : 0;

  const displayBars =
    waveformPeaks.length > 0
      ? waveformPeaks
      : Array.from({ length: 120 }, () => 0.08);

  return (
    <section
      id="master-track"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <audio
        ref={audioRef}
        src={masterAudioUrl ?? undefined}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={() => {
          if (audioRef.current && !isPlaying) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            01. Master Acoustic Output
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <h2 className="text-lg font-semibold text-slate-900">
              {narrationTitle}
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              24 kHz · 16-bit PCM WAV
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="font-mono tabular-nums text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <span className="font-semibold text-slate-900">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-slate-400 mx-1.5">/</span>
            <span className="text-slate-500">
              {formatTimecode(totalDurationSec)}
            </span>
          </div>

          {masterAudioUrl && (
            <a
              href={masterAudioUrl}
              download={downloadFilename}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Download className="w-4 h-4" />
              Download WAV
            </a>
          )}
        </div>
      </div>

      <div className="mt-5">
        {isGenerating && generationProgress ? (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-3">
              <span>
                Synthesizing: {generationProgress.currentLabel}
              </span>
              <span className="font-mono tabular-nums text-sky-700">
                {generationProgress.completed} / {generationProgress.total} segments
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-200"
                style={{
                  width: `${
                    generationProgress.total > 0
                      ? Math.max(
                          6,
                          (generationProgress.completed / generationProgress.total) * 100
                        )
                      : 10
                  }%`,
                }}
              />
            </div>
          </div>
        ) : (
          <div
            ref={trackRef}
            onClick={handleScrub}
            role="slider"
            tabIndex={0}
            aria-label="Audio waveform scrub bar"
            aria-valuemin={0}
            aria-valuemax={totalDurationSec}
            aria-valuenow={Number(currentTime.toFixed(1))}
            onKeyDown={(e) => {
              if (!audioRef.current || !masterAudioUrl) return;
              if (e.key === "ArrowRight") {
                audioRef.current.currentTime = Math.min(
                  totalDurationSec,
                  audioRef.current.currentTime + 2
                );
              } else if (e.key === "ArrowLeft") {
                audioRef.current.currentTime = Math.max(
                  0,
                  audioRef.current.currentTime - 2
                );
              }
            }}
            className={`relative h-28 bg-slate-50 border border-slate-200 rounded-lg px-3 flex items-center select-none overflow-hidden ${
              masterAudioUrl ? "cursor-pointer" : "cursor-default"
            }`}
          >
            {/* Break silence region markers */}
            {masterAudioUrl &&
              totalDurationSec > 0 &&
              timeline.map((item) => {
                if (item.breakDurationSec <= 0) return null;
                const leftPct = (item.endSec / totalDurationSec) * 100;
                const widthPct = (item.breakDurationSec / totalDurationSec) * 100;
                return (
                  <div
                    key={`${item.id}-break`}
                    title={`Break ${item.breakDurationSec.toFixed(2)}s`}
                    className="absolute top-0 bottom-0 bg-amber-100/70 border-x border-amber-300/60 pointer-events-none"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                );
              })}

            {/* Waveform bars */}
            <div className="relative z-10 w-full h-20 flex items-center justify-between gap-[2px]">
              {displayBars.map((peak, i) => {
                const barRatio = i / displayBars.length;
                const isPlayed = masterAudioUrl && barRatio <= progressRatio;
                const heightPct = masterAudioUrl
                  ? Math.max(8, Math.min(100, peak * 100))
                  : 12 + ((i * 7) % 18);

                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-xs transition-colors duration-100 ${
                      !masterAudioUrl
                        ? "bg-slate-200"
                        : isPlayed
                        ? "bg-sky-600"
                        : "bg-slate-300"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

            {/* Playhead */}
            {masterAudioUrl && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-sky-700 z-20 pointer-events-none"
                style={{ left: `${progressRatio * 100}%` }}
              />
            )}

            {!masterAudioUrl && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50/75">
                <button
                  type="button"
                  onClick={onGenerate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <Volume2 className="w-4 h-4" />
                  Generate Narration
                </button>
              </div>
            )}
          </div>
        )}

        {/* Transport controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!masterAudioUrl || isGenerating}
              onClick={togglePlay}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  Pause Master
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Play Master
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!masterAudioUrl || isGenerating}
              onClick={handleRestart}
              aria-label="Restart playback"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
          </div>

          <div className="flex items-center gap-4">
            {timeline.length > 0 && (
              <span className="text-xs text-slate-500 hidden sm:inline">
                Amber markers indicate exact silence breaks
              </span>
            )}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[0.9, 1, 1.1].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    playbackRate === rate
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {rate.toFixed(1)}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
