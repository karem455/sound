import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import type {
  NarrationLanguage,
  ScriptSegment,
} from "../data/defaultScript";
import type { TimelineEntry } from "./WaveformDeck";

export interface SynthesizedSegmentAudio {
  audioBase64: string;
  durationSec: number;
  waveformPeaks: number[];
}

interface SegmentListProps {
  language: NarrationLanguage;
  rawScript: string;
  onChangeRawScript: (next: string) => void;
  onResetScript: () => void;
  segments: ScriptSegment[];
  synthesizedMap: Record<string, SynthesizedSegmentAudio>;
  timeline: TimelineEntry[];
  activeSegmentId: string | null;
  regeneratingSegmentId: string | null;
  isGeneratingAll: boolean;
  onRegenerateSegment: (segment: ScriptSegment) => void;
  onSeekToSegment: (segmentId: string) => void;
}

export const SegmentList: React.FC<SegmentListProps> = ({
  language,
  rawScript,
  onChangeRawScript,
  onResetScript,
  segments,
  synthesizedMap,
  timeline,
  activeSegmentId,
  regeneratingSegmentId,
  isGeneratingAll,
  onRegenerateSegment,
  onSeekToSegment,
}) => {
  const [viewMode, setViewMode] = useState<"timeline" | "raw">("timeline");
  const [playingSegId, setPlayingSegId] = useState<string | null>(null);
  const segAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (segAudioRef.current) {
        segAudioRef.current.pause();
      }
    };
  }, []);

  const handlePlaySegment = (segmentId: string) => {
    const audioData = synthesizedMap[segmentId];
    if (!audioData) return;

    if (playingSegId === segmentId && segAudioRef.current) {
      segAudioRef.current.pause();
      setPlayingSegId(null);
      return;
    }

    if (segAudioRef.current) {
      segAudioRef.current.pause();
    }

    const audio = new Audio(`data:audio/wav;base64,${audioData.audioBase64}`);
    segAudioRef.current = audio;
    setPlayingSegId(segmentId);
    audio.onended = () => setPlayingSegId(null);
    audio.play().catch(() => setPlayingSegId(null));
  };

  return (
    <section
      id="script"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            02. Script & Break Timeline
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
            <span>{segments.length} timed segments</span>
            <span aria-hidden="true">·</span>
            <span>
              {language === "ar"
                ? "Exact Arabic diacritics preserved"
                : "General American English"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {language === "ar" ? "Cairo dialect cues" : "Documentary pacing cues"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === "timeline"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Segment Timeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode("raw")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === "raw"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Raw Script & Breaks
            </button>
          </div>
        </div>
      </div>

      {viewMode === "raw" ? (
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="raw-script-editor"
              className="text-xs font-medium text-slate-600"
            >
              Edit {language === "ar" ? "Arabic" : "English"} narration script or{" "}
              {'<break time="0.5s"/>'} tags
            </label>
            <button
              type="button"
              onClick={onResetScript}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Original Script
            </button>
          </div>
          <textarea
            id="raw-script-editor"
            dir={language === "ar" ? "rtl" : "ltr"}
            rows={14}
            value={rawScript}
            onChange={(e) => onChangeRawScript(e.target.value)}
            className={`w-full text-slate-900 bg-slate-50 border border-slate-200 rounded-lg p-4 focus:outline-none focus:border-sky-600 ${
              language === "ar"
                ? "font-arabic text-base leading-8"
                : "font-sans text-sm leading-7"
            }`}
          />
        </div>
      ) : (
        <div className="divide-y divide-slate-200 mt-2">
          {segments.map((seg) => {
            const audio = synthesizedMap[seg.id];
            const timelineItem = timeline.find((t) => t.id === seg.id);
            const isActive = activeSegmentId === seg.id;
            const isPlayingThis = playingSegId === seg.id;
            const isRegeneratingThis = regeneratingSegmentId === seg.id;

            return (
              <div
                key={seg.id}
                className={`py-5 first:pt-4 last:pb-2 transition-colors ${
                  isActive ? "bg-sky-50/40 -mx-3 px-3 rounded-lg" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {String(seg.index + 1).padStart(2, "0")}.
                    </span>
                    <span className="font-medium text-slate-700">
                      {seg.label}
                    </span>
                    {timelineItem && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onSeekToSegment(seg.id)}
                          className="font-mono tabular-nums text-sky-700 hover:underline cursor-pointer"
                        >
                          {timelineItem.startSec.toFixed(1)}s–{timelineItem.endSec.toFixed(1)}s
                        </button>
                      </>
                    )}
                    {audio && !timelineItem && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {audio.durationSec.toFixed(2)}s speech
                        </span>
                      </>
                    )}
                    {seg.breakAfterSec > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-700">
                          Break {seg.breakAfterSec.toFixed(1)}s
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {audio && (
                      <button
                        type="button"
                        onClick={() => handlePlaySegment(seg.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isPlayingThis ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            Audition
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isGeneratingAll || isRegeneratingThis}
                      onClick={() => onRegenerateSegment(seg)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          isRegeneratingThis ? "animate-spin" : ""
                        }`}
                      />
                      {isRegeneratingThis ? "Synthesizing..." : audio ? "Retake" : "Generate"}
                    </button>
                  </div>
                </div>

                <p
                  dir={language === "ar" ? "rtl" : "ltr"}
                  className={`text-slate-900 font-normal ${
                    language === "ar"
                      ? "font-arabic text-lg leading-9"
                      : "font-sans text-base leading-7"
                  }`}
                >
                  {seg.text}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-500 max-w-2xl">
                    {seg.cue}
                  </p>

                  {audio && audio.waveformPeaks.length > 0 && (
                    <div
                      className="flex items-center gap-[1.5px] h-5 w-36 shrink-0"
                      aria-hidden="true"
                    >
                      {audio.waveformPeaks.slice(0, 36).map((p, idx) => (
                        <span
                          key={idx}
                          className={`flex-1 rounded-xs ${
                            isPlayingThis ? "bg-sky-600" : "bg-slate-300"
                          }`}
                          style={{
                            height: `${Math.max(15, Math.min(100, p * 100))}%`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
