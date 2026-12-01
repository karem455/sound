import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const PORT = 3000;
const DEFAULT_SAMPLE_RATE = 24000;
const DEFAULT_CHANNELS = 1;
const DEFAULT_BITS_PER_SAMPLE = 16;

function createAiClient(): GoogleGenAI {
  const apiKey =
    process.env.ASA?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmData: Buffer;
}

function parseWavBuffer(wavBuffer: Buffer): ParsedWav {
  if (
    wavBuffer.length < 44 ||
    wavBuffer.toString("ascii", 0, 4) !== "RIFF" ||
    wavBuffer.toString("ascii", 8, 12) !== "WAVE"
  ) {
    // Fallback if buffer is raw PCM without RIFF header
    return {
      sampleRate: DEFAULT_SAMPLE_RATE,
      numChannels: DEFAULT_CHANNELS,
      bitsPerSample: DEFAULT_BITS_PER_SAMPLE,
      pcmData: wavBuffer,
    };
  }

  let sampleRate = DEFAULT_SAMPLE_RATE;
  let numChannels = DEFAULT_CHANNELS;
  let bitsPerSample = DEFAULT_BITS_PER_SAMPLE;
  let pcmData: Buffer = wavBuffer.subarray(44);

  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;

    if (chunkId === "fmt " && chunkStart + 16 <= wavBuffer.length) {
      numChannels = wavBuffer.readUInt16LE(chunkStart + 2);
      sampleRate = wavBuffer.readUInt32LE(chunkStart + 4);
      bitsPerSample = wavBuffer.readUInt16LE(chunkStart + 14);
    } else if (chunkId === "data") {
      const end = Math.min(wavBuffer.length, chunkStart + chunkSize);
      pcmData = wavBuffer.subarray(chunkStart, end);
      break;
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  return { sampleRate, numChannels, bitsPerSample, pcmData };
}

function buildWavBuffer(
  pcmData: Buffer,
  sampleRate = DEFAULT_SAMPLE_RATE,
  numChannels = DEFAULT_CHANNELS,
  bitsPerSample = DEFAULT_BITS_PER_SAMPLE
): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8, 4, "ascii");
  header.write("fmt ", 12, 4, "ascii");
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, 4, "ascii");
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

function computeWaveformPeaks(pcmData: Buffer, bins = 64): number[] {
  const totalSamples = Math.floor(pcmData.length / 2);
  if (totalSamples === 0 || bins <= 0) {
    return Array.from({ length: bins }, () => 0);
  }

  const samplesPerBin = Math.max(1, Math.floor(totalSamples / bins));
  const peaks: number[] = [];

  for (let i = 0; i < bins; i++) {
    const startSample = i * samplesPerBin;
    const endSample =
      i === bins - 1
        ? totalSamples
        : Math.min(totalSamples, startSample + samplesPerBin);

    let maxAbs = 0;
    for (let s = startSample; s < endSample; s++) {
      const byteIndex = s * 2;
      if (byteIndex + 1 >= pcmData.length) break;
      const sample = Math.abs(pcmData.readInt16LE(byteIndex));
      if (sample > maxAbs) maxAbs = sample;
    }
    peaks.push(Number((maxAbs / 32768).toFixed(4)));
  }

  return peaks;
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const isTransient =
        message.includes("429") ||
        message.includes("503") ||
        message.includes("UNAVAILABLE") ||
        message.includes("DEADLINE_EXCEEDED");

      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429");
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === "MISSING_API_KEY") {
    return {
      status: 500,
      message:
        "Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: `Permission denied by Gemini API: ${raw}`,
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return {
      status: 400,
      message:
        "Invalid Gemini API key. Verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Gemini TTS quota exceeded on the current API key. Set a billing-enabled GEMINI_API_KEY in Settings > Secrets or wait for the quota window to reset.",
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message: `Requested speech model was not found: ${raw}`,
    };
  }
  console.error("TTS API error:", raw);
  return {
    status: 500,
    message: raw || "Unexpected error while synthesizing speech.",
  };
}

const ALLOWED_VOICES = new Set(["Charon", "Fenrir", "Puck", "Kore", "Zephyr"]);

async function generateSpeechWithModel(
  ai: GoogleGenAI,
  model: string,
  text: string,
  combinedStyle: string,
  voiceName: string
) {
  return withRetry(
    () =>
      ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text,
                speechMetadata: {
                  style: combinedStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    2
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  app.post("/api/tts/segment", async (req: Request, res: Response) => {
    try {
      const { text, style, voiceName, segmentCue } = req.body as {
        text?: string;
        style?: string;
        voiceName?: string;
        segmentCue?: string;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Segment text is required." });
        return;
      }

      const selectedVoice =
        voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : "Charon";

      const baseStyle =
        typeof style === "string" && style.trim()
          ? style.trim()
          : "Authentic native Egyptian Arabic (natural Cairo accent), warm confident male voice aged 25-35, modern scientific documentary narration style.";

      const combinedStyle = segmentCue
        ? `${baseStyle}\nSegment direction: ${segmentCue}`
        : baseStyle;

      const ai = createAiClient();

      let modelUsed = "gemini-3.8-flash-tts";
      let response;
      try {
        response = await generateSpeechWithModel(
          ai,
          modelUsed,
          text.trim(),
          combinedStyle,
          selectedVoice
        );
      } catch (primaryErr: unknown) {
        if (isQuotaError(primaryErr)) {
          modelUsed = "gemini-3.8-flash-lite-tts";
          response = await generateSpeechWithModel(
            ai,
            modelUsed,
            text.trim(),
            combinedStyle,
            selectedVoice
          );
        } else {
          throw primaryErr;
        }
      }

      const inlineData =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData;

      if (!inlineData?.data) {
        res.status(502).json({
          error: "Gemini TTS returned an empty audio response for this segment.",
        });
        return;
      }

      const rawBuffer = Buffer.from(inlineData.data, "base64");
      const parsed = parseWavBuffer(rawBuffer);
      const normalizedWav = buildWavBuffer(
        parsed.pcmData,
        parsed.sampleRate,
        parsed.numChannels,
        parsed.bitsPerSample
      );

      const byteRate =
        (parsed.sampleRate * parsed.numChannels * parsed.bitsPerSample) / 8;
      const durationSec = byteRate > 0 ? parsed.pcmData.length / byteRate : 0;
      const waveformPeaks = computeWaveformPeaks(parsed.pcmData, 56);

      res.json({
        audioBase64: normalizedWav.toString("base64"),
        mimeType: "audio/wav",
        durationSec: Number(durationSec.toFixed(3)),
        sampleRate: parsed.sampleRate,
        waveformPeaks,
        modelUsed,
      });
    } catch (err: unknown) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts/stitch", (req: Request, res: Response) => {
    try {
      const { segments } = req.body as {
        segments?: Array<{
          id: string;
          audioBase64: string;
          breakAfterSec?: number;
        }>;
      };

      if (!Array.isArray(segments) || segments.length === 0) {
        res.status(400).json({ error: "At least one audio segment is required." });
        return;
      }

      let sampleRate = DEFAULT_SAMPLE_RATE;
      let numChannels = DEFAULT_CHANNELS;
      let bitsPerSample = DEFAULT_BITS_PER_SAMPLE;
      const pcmParts: Buffer[] = [];
      const timeline: Array<{
        id: string;
        startSec: number;
        endSec: number;
        breakEndSec: number;
        speechDurationSec: number;
        breakDurationSec: number;
      }> = [];

      let currentSec = 0;

      segments.forEach((seg, index) => {
        const wavBuf = Buffer.from(seg.audioBase64, "base64");
        const parsed = parseWavBuffer(wavBuf);

        if (index === 0) {
          sampleRate = parsed.sampleRate;
          numChannels = parsed.numChannels;
          bitsPerSample = parsed.bitsPerSample;
        }

        const bytesPerSample =
          (numChannels * bitsPerSample) / 8;
        const byteRate = sampleRate * bytesPerSample;

        pcmParts.push(parsed.pcmData);
        const speechDurationSec =
          byteRate > 0 ? parsed.pcmData.length / byteRate : 0;

        const startSec = currentSec;
        const endSec = startSec + speechDurationSec;

        const breakDurationSec = Math.max(
          0,
          Math.min(10, Number(seg.breakAfterSec || 0))
        );
        let breakEndSec = endSec;

        if (breakDurationSec > 0) {
          const silenceSamples = Math.round(breakDurationSec * sampleRate);
          const silenceBuffer = Buffer.alloc(silenceSamples * bytesPerSample);
          pcmParts.push(silenceBuffer);
          breakEndSec = endSec + silenceBuffer.length / byteRate;
        }

        timeline.push({
          id: seg.id,
          startSec: Number(startSec.toFixed(3)),
          endSec: Number(endSec.toFixed(3)),
          breakEndSec: Number(breakEndSec.toFixed(3)),
          speechDurationSec: Number(speechDurationSec.toFixed(3)),
          breakDurationSec: Number((breakEndSec - endSec).toFixed(3)),
        });

        currentSec = breakEndSec;
      });

      const combinedPcm = Buffer.concat(pcmParts);
      const masterWav = buildWavBuffer(
        combinedPcm,
        sampleRate,
        numChannels,
        bitsPerSample
      );
      const waveformPeaks = computeWaveformPeaks(combinedPcm, 160);

      res.json({
        masterAudioBase64: masterWav.toString("base64"),
        mimeType: "audio/wav",
        totalDurationSec: Number(currentSec.toFixed(3)),
        sampleRate,
        timeline,
        waveformPeaks,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to stitch audio clips.";
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
