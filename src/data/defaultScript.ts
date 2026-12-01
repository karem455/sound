export type NarrationLanguage = "ar" | "en";

export interface ScriptSegment {
  id: string;
  index: number;
  label: string;
  text: string;
  breakAfterSec: number;
  cue: string;
}

export interface VoiceOption {
  id: string;
  name: string;
  profile: string;
  recommended?: boolean;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Charon",
    name: "Charon",
    profile: "Warm, grounded baritone (25–35)",
    recommended: true,
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    profile: "Confident, crisp documentary male",
  },
  {
    id: "Puck",
    name: "Puck",
    profile: "Conversational, agile creator tone",
  },
];

export const DEFAULT_RAW_SCRIPT = `هَلْ مُمْكِنْ مَرِيض السُّكَّر مِنَ النَّوْع التَّانِي يِوصَلْ لِسُكَّر تَرَاكُمِي أَقَلّ مِنْ 6.5% مِنْ غَيْر أَدْوِيَة؟ <break time="0.6s"/>

فِي دِرَاسَة نُشِرَتْ فِي مَجَلَّة The Lancet Regional Health، شَارَكْ فِيهَا 96 شَخْص عَنْدَهُمْ سُكَّر مِنَ النَّوْع التَّانِي وَسِمْنَة، أَعْمَارُهُمْ مِنْ 18 لِـ 45 سَنَة. <break time="0.5s"/>

البَاحِثِين قَسَّمُوهُمْ لِمَجْمُوعْتِين: مَجْمُوعَة اتَّبَعِتْ بَرْنَامِج غِذَائِي مُنْخَفِض السُّعْرَات مَعَ رِيَاضَة تَحْت إِشْرَاف مُتَخَصِّصِين، وَمَجْمُوعَة كَمَّلِتْ عَلَى الرِّعَايَة الطِّبِّيَّة المُعْتَادَة. <break time="0.5s"/>

بَعْد 24 أُسْبُوع، 54% مِنَ المَجْمُوعَة الأُولَى وِصْلُوا لِسُكَّر تَرَاكُمِي أَقَلّ مِنْ 6.5% مِنْ غَيْر أَدْوِيَة خَفْض السُّكَّر لِمُدَّة 3 شُهُور عَلَى الأَقَلّ، <break time="0.3s"/> مُقَابِل 4% بَسّ مِنَ المَجْمُوعَة التَّانْيَة. <break time="0.6s"/>

الحَالَة دِي بِيْسَمِّيهَا البَاحِثِين هَدْأَة السُّكَّرِي، وَهِيَّ مِشْ مَعْنَاهَا الشِّفَاء النِّهَائِي، وَوَقْف الأَدْوِيَة فِي الدِّرَاسَة كَانْ تَحْت إِشْرَاف طِبِّي. <break time="0.4s"/>

تَفَاصِيل الدِّرَاسَة كَامْلَة فِي المَصْدَر اللِّي فِي وَصْف الفِيدْيُو.`;

export const DEFAULT_EN_RAW_SCRIPT = `Can someone with type 2 diabetes reach an HbA1c below 6.5% without medication? <break time="0.6s"/>

In a study published in The Lancet Regional Health, 96 participants with type 2 diabetes and obesity took part, aged 18 to 45. <break time="0.5s"/>

Researchers split them into two groups: one followed a low-calorie nutrition program paired with supervised exercise, while the other continued with standard medical care. <break time="0.5s"/>

After 24 weeks, 54% of the first group achieved an HbA1c below 6.5% without glucose-lowering medication for at least 3 months, <break time="0.3s"/> compared to just 4% in the control group. <break time="0.6s"/>

Researchers call this state diabetes remission—it doesn't mean a permanent cure, and stopping medication in the study happened strictly under medical supervision. <break time="0.4s"/>

You can find the full study details linked in the video description.`;

export const DEFAULT_VOICE_DIRECTION = `Speak in authentic, native Egyptian Arabic, specifically a natural Cairo accent.
Use a warm, confident male voice, aged around 25–35, with a modern scientific documentary narration style.
Sound like a real Egyptian content creator explaining an interesting scientific discovery, not a news presenter or a doctor.
- Natural conversational pronunciation.
- Medium speaking pace.
- Clear pronunciation of scientific terms and numbers.
- Short, natural pauses between sentences.
- Slight emphasis on surprising statistics.
- Engaging opening and calm ending.
- No exaggerated emotions.
- No Modern Standard Arabic accent.
- Read the provided script exactly without adding or changing any information.`;

export const DEFAULT_EN_VOICE_DIRECTION = `Speak in authentic, natural General American English.
Use a warm, confident male voice, aged around 25–35, with a modern scientific documentary narration style.
Sound like an engaging science YouTube creator explaining a fascinating clinical finding, not a rigid news anchor or textbook narrator.
- Natural, conversational phrasing without sounding overly casual or theatrical.
- Medium, steady speaking pace.
- Clear articulation of medical terms, percentages, and numbers (such as HbA1c, 6.5%, and The Lancet Regional Health).
- Short, natural pauses between clauses and sentences.
- Subtle, grounded emphasis on surprising statistics (54% vs 4%).
- Curious, engaging opening hook and calm, measured closing.
- No melodrama or exaggerated hype.
- Read the provided script word-for-word without adding, skipping, or altering any information.`;

const SEGMENT_META_AR: Array<{ label: string; cue: string }> = [
  {
    label: "Opening Hook",
    cue: "Engaging opening question in natural Cairo Egyptian Arabic; warm, curious documentary creator tone; clear pronunciation of 6.5%.",
  },
  {
    label: "Cohort & Journal",
    cue: 'Blend the English journal name "The Lancet Regional Health" naturally into Cairo Egyptian speech; pronounce 96, 18, and 45 clearly.',
  },
  {
    label: "Study Arms",
    cue: "Steady medium conversational pace explaining the two study groups cleanly without sounding like a formal news anchor.",
  },
  {
    label: "Primary Finding",
    cue: "Slight, measured emphasis on the surprising 54% result and 6.5% threshold; confident yet grounded without theatrical exaggeration.",
  },
  {
    label: "Control Contrast",
    cue: 'Crisp natural contrast emphasis on "4% بَسّ" in authentic Cairo Egyptian dialect.',
  },
  {
    label: "Clinical Context",
    cue: "Calm, responsible scientific clarification explaining diabetes remission and medical supervision.",
  },
  {
    label: "Closing Reference",
    cue: "Calm, unhurried, warm documentary ending directing viewers to the source link.",
  },
];

const SEGMENT_META_EN: Array<{ label: string; cue: string }> = [
  {
    label: "Opening Hook",
    cue: "Engaging, curious opening question in natural American English; warm modern science creator tone; crisp pronunciation of HbA1c and 6.5%.",
  },
  {
    label: "Cohort & Journal",
    cue: 'Clear, natural pronunciation of "The Lancet Regional Health" and numbers 96, 18, and 45 at a steady medium pace.',
  },
  {
    label: "Study Arms",
    cue: "Conversational, clear documentary pacing contrasting the two study arms without sounding like a news broadcast.",
  },
  {
    label: "Primary Finding",
    cue: "Slight, grounded emphasis on 24 weeks, 54%, and below 6.5% without exaggerated hype.",
  },
  {
    label: "Control Contrast",
    cue: 'Measured contrast emphasis on "just 4%" followed by a clean pause.',
  },
  {
    label: "Clinical Context",
    cue: "Calm, responsible scientific nuance clarifying diabetes remission and strict medical supervision.",
  },
  {
    label: "Closing Reference",
    cue: "Calm, warm, unhurried documentary outro pointing listeners to the video description.",
  },
];

export function parseScriptToSegments(
  rawScript: string,
  language: NarrationLanguage = "ar"
): ScriptSegment[] {
  const breakRegex = /<break\s+time=["']([\d.]+)\s*(ms|s)?["']\s*\/?>/gi;
  const segments: ScriptSegment[] = [];
  const metaList = language === "en" ? SEGMENT_META_EN : SEGMENT_META_AR;
  const fallbackCue =
    language === "en"
      ? "Natural General American English scientific documentary delivery, medium pace, word-for-word reading."
      : "Natural Cairo Egyptian Arabic scientific documentary delivery, medium pace, exact reading.";

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let segIndex = 0;

  while ((match = breakRegex.exec(rawScript)) !== null) {
    const textChunk = rawScript.slice(lastIndex, match.index).trim();
    const rawValue = parseFloat(match[1]);
    const unit = (match[2] || "s").toLowerCase();
    const breakSec = Number.isFinite(rawValue)
      ? unit === "ms"
        ? rawValue / 1000
        : rawValue
      : 0;

    if (textChunk.length > 0) {
      const meta = metaList[segIndex] ?? {
        label: `Segment ${String(segIndex + 1).padStart(2, "0")}`,
        cue: fallbackCue,
      };
      segments.push({
        id: `${language}-seg-${segIndex + 1}`,
        index: segIndex,
        label: meta.label,
        text: textChunk,
        breakAfterSec: Number(breakSec.toFixed(2)),
        cue: meta.cue,
      });
      segIndex += 1;
    } else if (segments.length > 0) {
      segments[segments.length - 1].breakAfterSec = Number(
        (segments[segments.length - 1].breakAfterSec + breakSec).toFixed(2)
      );
    }

    lastIndex = breakRegex.lastIndex;
  }

  const trailingText = rawScript.slice(lastIndex).trim();
  if (trailingText.length > 0) {
    const meta = metaList[segIndex] ?? {
      label: `Segment ${String(segIndex + 1).padStart(2, "0")}`,
      cue:
        language === "en"
          ? "Calm, natural documentary ending in General American English."
          : "Calm, natural documentary ending in Cairo Egyptian Arabic.",
    };
    segments.push({
      id: `${language}-seg-${segIndex + 1}`,
      index: segIndex,
      label: meta.label,
      text: trailingText,
      breakAfterSec: 0,
      cue: meta.cue,
    });
  }

  return segments;
}

export function stripBreakTagsForSingleTake(rawScript: string): string {
  return rawScript
    .replace(/<break\s+time=["'][\d.]+\s*(?:ms|s)?["']\s*\/?>/gi, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
