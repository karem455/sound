import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Mic, X } from "lucide-react";
import {
  DEFAULT_EN_RAW_SCRIPT,
  DEFAULT_EN_VOICE_DIRECTION,
  DEFAULT_RAW_SCRIPT,
  DEFAULT_VOICE_DIRECTION,
  parseScriptToSegments,
  stripBreakTagsForSingleTake,
  type NarrationLanguage,
  type ScriptSegment,
} from "./data/defaultScript";
import { WaveformDeck, type TimelineEntry } from "./components/WaveformDeck";
import {
  SegmentList,
  type SynthesizedSegmentAudio,
} from "./components/SegmentList";
import { VoiceSpecPanel } from "./components/VoiceSpecPanel";

function base64ToBlobUrl(base64: string, mimeType = "audio/wav"): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

interface MasterTrackState {
  audioUrl: string | null;
  totalDurationSec: number;
  waveformPeaks: number[];
  timeline: TimelineEntry[];
}

const EMPTY_MASTER_TRACK: MasterTrackState = {
  audioUrl: null,
  totalDurationSec: 0,
  waveformPeaks: [],
  timeline: [],
};

export default function App() {
  const [language, setLanguage] = useState<NarrationLanguage>("ar");
  const [scriptsByLang, setScriptsByLang] = useState<
    Record<NarrationLanguage, string>
  >({
    ar: DEFAULT_RAW_SCRIPT,
    en: DEFAULT_EN_RAW_SCRIPT,
  });
  const [directionsByLang, setDirectionsByLang] = useState<
    Record<NarrationLanguage, string>
  >({
    ar: DEFAULT_VOICE_DIRECTION,
    en: DEFAULT_EN_VOICE_DIRECTION,
  });

  const [voiceName, setVoiceName] = useState("Charon");
  const [synthesisMode, setSynthesisMode] = useState<"segmented" | "continuous">(
    "continuous"
  );

  const [synthesizedByLang, setSynthesizedByLang] = useState<
    Record<NarrationLanguage, Record<string, SynthesizedSegmentAudio>>
  >({
    ar: {},
    en: {},
  });
  const [masterByLang, setMasterByLang] = useState<
    Record<NarrationLanguage, MasterTrackState>
  >({
    ar: EMPTY_MASTER_TRACK,
    en: EMPTY_MASTER_TRACK,
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<{
    completed: number;
    total: number;
    currentLabel: string;
  } | null>(null);
  const [regeneratingSegmentId, setRegeneratingSegmentId] = useState<string | null>(
    null
  );
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [seekRequestSec, setSeekRequestSec] = useState<{
    time: number;
    nonce: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevUrlsRef = useRef<Record<NarrationLanguage, string | null>>({
    ar: null,
    en: null,
  });

  useEffect(() => {
    const urls = prevUrlsRef.current;
    return () => {
      if (urls.ar) URL.revokeObjectURL(urls.ar);
      if (urls.en) URL.revokeObjectURL(urls.en);
    };
  }, []);

  const updateMasterTrack = useCallback(
    (
      lang: NarrationLanguage,
      base64: string,
      totalDurationSec: number,
      waveformPeaks: number[],
      timeline: TimelineEntry[]
    ) => {
      const nextUrl = base64ToBlobUrl(base64, "audio/wav");
      if (prevUrlsRef.current[lang]) {
        URL.revokeObjectURL(prevUrlsRef.current[lang]!);
      }
      prevUrlsRef.current[lang] = nextUrl;

      setMasterByLang((prev) => ({
        ...prev,
        [lang]: {
          audioUrl: nextUrl,
          totalDurationSec,
          waveformPeaks,
          timeline,
        },
      }));
    },
    []
  );

  const rawScript = scriptsByLang[language];
  const voiceDirection = directionsByLang[language];
  const synthesizedMap = synthesizedByLang[language];
  const currentMaster = masterByLang[language];

  const segments = useMemo(
    () => parseScriptToSegments(rawScript, language),
    [rawScript, language]
  );

  const stitchSegments = useCallback(
    async (
      lang: NarrationLanguage,
      orderedSegments: ScriptSegment[],
      audioMap: Record<string, SynthesizedSegmentAudio>
    ) => {
      const payloadSegments = orderedSegments
        .filter((s) => Boolean(audioMap[s.id]))
        .map((s) => ({
          id: s.id,
          audioBase64: audioMap[s.id].audioBase64,
          breakAfterSec: s.breakAfterSec,
        }));

      if (payloadSegments.length === 0) return;

      const stitchRes = await fetch("/api/tts/stitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ segments: payloadSegments }),
      });

      const stitchData = await stitchRes.json();
      if (!stitchRes.ok) {
        throw new Error(stitchData.error || "Failed to assemble master WAV track.");
      }

      updateMasterTrack(
        lang,
        stitchData.masterAudioBase64,
        stitchData.totalDurationSec,
        stitchData.waveformPeaks || [],
        stitchData.timeline || []
      );
    },
    [updateMasterTrack]
  );

  const synthesizeSingleSegment = useCallback(
    async (
      text: string,
      style: string,
      cue?: string
    ): Promise<SynthesizedSegmentAudio> => {
      const res = await fetch("/api/tts/segment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          style,
          voiceName,
          segmentCue: cue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Speech synthesis failed.");
      }
      return {
        audioBase64: data.audioBase64,
        durationSec: data.durationSec,
        waveformPeaks: data.waveformPeaks || [],
      };
    },
    [voiceName]
  );

  const handleGenerateAll = async () => {
    if (isGenerating) return;
    const targetLang = language;
    const targetScript = scriptsByLang[targetLang];
    const targetDirection = directionsByLang[targetLang];
    const targetSegments = parseScriptToSegments(targetScript, targetLang);

    if (targetSegments.length === 0) {
      setErrorMessage("Script cannot be empty.");
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      if (synthesisMode === "continuous") {
        setGenerationProgress({
          completed: 0,
          total: 1,
          currentLabel: "Full Continuous Narration",
        });

        const fullText = stripBreakTagsForSingleTake(targetScript);
        const continuousCue =
          targetLang === "en"
            ? "Deliver the entire English scientific documentary script smoothly in one continuous take with natural short pauses between sentences and calm pacing."
            : "Deliver the entire Egyptian Arabic documentary script smoothly in one continuous take with natural short pauses between sentences and calm pacing.";

        const result = await synthesizeSingleSegment(
          fullText,
          targetDirection,
          continuousCue
        );

        setGenerationProgress({
          completed: 1,
          total: 1,
          currentLabel: "Finalizing Master WAV",
        });

        updateMasterTrack(
          targetLang,
          result.audioBase64,
          result.durationSec,
          result.waveformPeaks,
          []
        );
      } else {
        const nextMap: Record<string, SynthesizedSegmentAudio> = {};
        setSynthesizedByLang((prev) => ({ ...prev, [targetLang]: {} }));

        for (let i = 0; i < targetSegments.length; i++) {
          const seg = targetSegments[i];
          setGenerationProgress({
            completed: i,
            total: targetSegments.length,
            currentLabel: `${String(i + 1).padStart(2, "0")}. ${seg.label}`,
          });

          const audio = await synthesizeSingleSegment(
            seg.text,
            targetDirection,
            seg.cue
          );
          nextMap[seg.id] = audio;
          setSynthesizedByLang((prev) => ({
            ...prev,
            [targetLang]: { ...nextMap },
          }));
        }

        setGenerationProgress({
          completed: targetSegments.length,
          total: targetSegments.length,
          currentLabel: "Splicing Break Silences & Master WAV",
        });

        await stitchSegments(targetLang, targetSegments, nextMap);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate narration.";
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
      setGenerationProgress(null);
    }
  };

  const handleRegenerateSegment = async (segment: ScriptSegment) => {
    if (isGenerating || regeneratingSegmentId) return;
    const targetLang = language;
    const targetDirection = directionsByLang[targetLang];
    const targetSegments = parseScriptToSegments(
      scriptsByLang[targetLang],
      targetLang
    );

    setErrorMessage(null);
    setRegeneratingSegmentId(segment.id);

    try {
      const audio = await synthesizeSingleSegment(
        segment.text,
        targetDirection,
        segment.cue
      );
      const nextMap = {
        ...synthesizedByLang[targetLang],
        [segment.id]: audio,
      };
      setSynthesizedByLang((prev) => ({
        ...prev,
        [targetLang]: nextMap,
      }));

      const allReady = targetSegments.every((s) => Boolean(nextMap[s.id]));
      if (allReady) {
        await stitchSegments(targetLang, targetSegments, nextMap);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to regenerate segment.";
      setErrorMessage(msg);
    } finally {
      setRegeneratingSegmentId(null);
    }
  };

  const handleSeekToSegment = (segmentId: string) => {
    const entry = currentMaster.timeline.find((item) => item.id === segmentId);
    if (!entry) return;
    setActiveSegmentId(segmentId);
    setSeekRequestSec({ time: entry.startSec, nonce: Date.now() });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Sard Studio
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#master-track"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Master Track
            </a>
            <a
              href="#script"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Script
            </a>
            <a
              href="#voice-spec"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Voice Spec
            </a>
            <a
              href="#study-data"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Study Data
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              <Mic className="w-3.5 h-3.5" />
              {isGenerating ? "Synthesizing..." : "Generate Narration"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-[1440px] mx-auto px-6 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              {language === "ar"
                ? "Egyptian Arabic Scientific Documentary Voiceover"
                : "English Scientific Documentary Voiceover"}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5">
              <span>
                {language === "ar"
                  ? "Natural Cairo Accent"
                  : "General American English"}
              </span>
              <span aria-hidden="true">·</span>
              <span>Male 25–35 Narrator</span>
              <span aria-hidden="true">·</span>
              <span>Type 2 Diabetes Remission Script</span>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-start justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
          <VoiceSpecPanel
            language={language}
            onChangeLanguage={(nextLang) => {
              setLanguage(nextLang);
              setActiveSegmentId(null);
            }}
            voiceName={voiceName}
            onChangeVoice={setVoiceName}
            synthesisMode={synthesisMode}
            onChangeSynthesisMode={setSynthesisMode}
            voiceDirection={voiceDirection}
            onChangeVoiceDirection={(nextDir) =>
              setDirectionsByLang((prev) => ({
                ...prev,
                [language]: nextDir,
              }))
            }
            onResetVoiceDirection={() =>
              setDirectionsByLang((prev) => ({
                ...prev,
                [language]:
                  language === "ar"
                    ? DEFAULT_VOICE_DIRECTION
                    : DEFAULT_EN_VOICE_DIRECTION,
              }))
            }
          />

          <div className="space-y-6 min-w-0">
            <WaveformDeck
              narrationTitle={
                language === "ar"
                  ? "Egyptian Arabic Documentary Narration"
                  : "English Documentary Narration"
              }
              downloadFilename={
                language === "ar"
                  ? "egyptian_diabetes_remission_narration.wav"
                  : "english_diabetes_remission_narration.wav"
              }
              masterAudioUrl={currentMaster.audioUrl}
              totalDurationSec={currentMaster.totalDurationSec}
              waveformPeaks={currentMaster.waveformPeaks}
              timeline={currentMaster.timeline}
              isGenerating={isGenerating}
              generationProgress={generationProgress}
              onGenerate={handleGenerateAll}
              activeSegmentId={activeSegmentId}
              onSelectTimeSegment={setActiveSegmentId}
              seekRequestSec={seekRequestSec}
            />

            <SegmentList
              language={language}
              rawScript={rawScript}
              onChangeRawScript={(nextScript) =>
                setScriptsByLang((prev) => ({
                  ...prev,
                  [language]: nextScript,
                }))
              }
              onResetScript={() =>
                setScriptsByLang((prev) => ({
                  ...prev,
                  [language]:
                    language === "ar"
                      ? DEFAULT_RAW_SCRIPT
                      : DEFAULT_EN_RAW_SCRIPT,
                }))
              }
              segments={segments}
              synthesizedMap={synthesizedMap}
              timeline={currentMaster.timeline}
              activeSegmentId={activeSegmentId}
              regeneratingSegmentId={regeneratingSegmentId}
              isGeneratingAll={isGenerating}
              onRegenerateSegment={handleRegenerateSegment}
              onSeekToSegment={handleSeekToSegment}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
