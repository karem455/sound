import React from "react";
import { RotateCcw } from "lucide-react";
import {
  VOICE_OPTIONS,
  type NarrationLanguage,
} from "../data/defaultScript";

interface VoiceSpecPanelProps {
  language: NarrationLanguage;
  onChangeLanguage: (lang: NarrationLanguage) => void;
  voiceName: string;
  onChangeVoice: (voiceId: string) => void;
  synthesisMode: "segmented" | "continuous";
  onChangeSynthesisMode: (mode: "segmented" | "continuous") => void;
  voiceDirection: string;
  onChangeVoiceDirection: (next: string) => void;
  onResetVoiceDirection: () => void;
}

export const VoiceSpecPanel: React.FC<VoiceSpecPanelProps> = ({
  language,
  onChangeLanguage,
  voiceName,
  onChangeVoice,
  synthesisMode,
  onChangeSynthesisMode,
  voiceDirection,
  onChangeVoiceDirection,
  onResetVoiceDirection,
}) => {
  return (
    <aside className="space-y-6">
      <section
        id="voice-spec"
        className="bg-white border border-slate-200 rounded-xl p-6"
      >
        <p className="text-xs font-medium text-slate-500">
          03. Voice & Accent Calibration
        </p>
        <h2 className="text-base font-semibold text-slate-900 mt-1">
          {language === "ar"
            ? "Cairo Documentary Persona"
            : "English Documentary Persona"}
        </h2>

        <div className="mt-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Video Language & Direction Preset
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLanguage("ar")}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === "ar"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Egyptian Arabic
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage("en")}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === "en"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Male Voice Timbre
            </label>
            <div className="space-y-2">
              {VOICE_OPTIONS.map((v) => {
                const selected = voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onChangeVoice(v.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? "border-sky-600 bg-sky-50/60"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {v.name}
                      </span>
                      {v.recommended && (
                        <span className="text-xs font-medium text-sky-700">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{v.profile}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Pause & Pacing Strategy
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeSynthesisMode("segmented")}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  synthesisMode === "segmented"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Exact Breaks
              </button>
              <button
                type="button"
                onClick={() => onChangeSynthesisMode("continuous")}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  synthesisMode === "continuous"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Single Take
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {synthesisMode === "segmented"
                ? "Synthesizes each beat and splices exact 0.3s–0.6s digital silence intervals."
                : "Renders the full script in a single continuous pass for uninterrupted prosody."}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="voice-direction-input"
                className="text-xs font-medium text-slate-700"
              >
                Style & Accent Direction
              </label>
              <button
                type="button"
                onClick={onResetVoiceDirection}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
            <textarea
              id="voice-direction-input"
              rows={9}
              value={voiceDirection}
              onChange={(e) => onChangeVoiceDirection(e.target.value)}
              className="w-full text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 focus:outline-none focus:border-sky-600"
            />
          </div>
        </div>
      </section>

      <section
        id="study-data"
        className="bg-white border border-slate-200 rounded-xl p-6"
      >
        <p className="text-xs font-medium text-slate-500">
          04. Cited Clinical Study Data
        </p>
        <h2 className="text-base font-semibold text-slate-900 mt-1">
          The Lancet Regional Health
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Type 2 Diabetes remission trial referenced in narration
        </p>

        <div className="grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-slate-200">
          <div>
            <p className="text-xs text-slate-500">Participants</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              96
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Ages 18–45 yrs
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Trial Horizon</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              24 wks
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              HbA1c &lt; 6.5%
            </p>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 space-y-3">
          <p className="text-xs font-medium text-slate-700">
            Drug-Free Remission ({"\u2265"} 3 months)
          </p>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-700 font-medium">
                Lifestyle + Exercise Group
              </span>
              <span className="font-mono tabular-nums font-semibold text-sky-700">
                54%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-sky-600" style={{ width: "54%" }} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-600">Standard Medical Care</span>
              <span className="font-mono tabular-nums font-semibold text-slate-700">
                4%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-slate-400" style={{ width: "4%" }} />
            </div>
          </div>
        </div>
      </section>
    </aside>
  );
};
