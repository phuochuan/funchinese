"use client";

import { apiPath } from "@/lib/app-url";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLines, Captions, Mic, RotateCcw, Send, Volume2 } from "lucide-react";
import styles from "./speaking.module.css";

type RoomState = "idle" | "requesting" | "listening" | "thinking" | "speaking";
type VocabularyItem = { hanzi: string; pinyin: string; meaningVi: string };
type ConversationTurn = {
  id: string;
  role: "user" | "assistant";
  content: string;
  vocabulary?: VocabularyItem[];
  audioUrl?: string;
  playbackRate?: number;
};
type TurnResponse = {
  transcript?: string;
  answer?: string;
  vocabulary?: VocabularyItem[];
  hskLevel?: string;
  audio?: string | null;
  audioContentType?: string | null;
  error?: string;
};

const MAX_RECORDING_SECONDS = 30;
const SPEECH_RMS_THRESHOLD = 0.018;
const SILENCE_RMS_THRESHOLD = 0.011;
const AUTO_SEND_SILENCE_MS = 1_400;

function playbackRateFor(level: string) {
  const number = Number(level.replace(/\D/g, ""));
  if (number <= 2) return 0.7;
  if (number >= 5) return 1.2;
  return 1;
}

function mergeSamples(chunks: Float32Array[]) {
  const length = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const samples = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }
  return samples;
}

function downsample(samples: Float32Array, sourceRate: number, targetRate = 16_000) {
  if (sourceRate <= targetRate) return samples;
  const ratio = sourceRate / targetRate;
  const result = new Float32Array(Math.round(samples.length / ratio));
  for (let index = 0; index < result.length; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(Math.floor((index + 1) * ratio), samples.length);
    let sum = 0;
    for (let sourceIndex = start; sourceIndex < end; sourceIndex += 1) sum += samples[sourceIndex];
    result[index] = sum / Math.max(1, end - start);
  }
  return result;
}

function encodeWav(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16_000, true);
  view.setUint32(28, 32_000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function audioUrlFromBase64(base64: string, contentType: string) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return URL.createObjectURL(new Blob([bytes], { type: contentType }));
}

export default function SpeakingPracticePage() {
  const [roomState, setRoomState] = useState<RoomState>("idle");
  const [hskLevel, setHskLevel] = useState("HSK1");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showCaptions, setShowCaptions] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"transcript" | "vocabulary">("transcript");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [error, setError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const samplesRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(48_000);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopRecordingRef = useRef<() => void>(() => undefined);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnsRef = useRef<ConversationTurn[]>([]);
  const speechDetectedRef = useRef(false);
  const silenceStartedAtRef = useRef<number | null>(null);
  const autoSendRequestedRef = useRef(false);

  useEffect(() => { turnsRef.current = turns; }, [turns]);

  useEffect(() => {
    let active = true;
    fetch(apiPath("/api/student/speaking/turn"))
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ hskLevel?: string }>;
      })
      .then((data) => { if (active && data.hskLevel) setHskLevel(data.hskLevel); })
      .catch(() => { if (active) setError("Chưa tải được cấp độ lớp học. Phòng nói sẽ dùng HSK 1."); });
    return () => { active = false; };
  }, []);

  const stopAudio = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current = null;
  }, []);

  const playAudio = useCallback((url: string, rate: number) => {
    stopAudio();
    const audio = new Audio(url);
    audio.playbackRate = rate;
    audio.preservesPitch = true;
    audioRef.current = audio;
    setRoomState("speaking");
    audio.onended = () => {
      if (audioRef.current === audio) audioRef.current = null;
      setRoomState("idle");
    };
    audio.onerror = () => {
      if (audioRef.current === audio) audioRef.current = null;
      setRoomState("idle");
      setError("Không phát được giọng đọc. Bạn vẫn có thể xem câu trả lời trong Kịch bản.");
    };
    void audio.play().catch(() => {
      if (audioRef.current === audio) audioRef.current = null;
      setRoomState("idle");
      setError("Trình duyệt đã chặn phát âm thanh. Hãy bấm nút nghe lại.");
    });
  }, [stopAudio]);

  const sendRecording = useCallback(async (wav: Blob) => {
    setRoomState("thinking");
    setError("");
    const formData = new FormData();
    formData.append("audio", wav, "speaking.wav");
    formData.append("history", JSON.stringify(turnsRef.current.slice(-8).map(({ role, content }) => ({ role, content }))));
    try {
      const response = await fetch(apiPath("/api/student/speaking/turn"), { method: "POST", body: formData });
      const data = await response.json() as TurnResponse;
      if (!response.ok || !data.transcript || !data.answer) throw new Error(data.error || "Chưa thể xử lý đoạn nói lúc này.");
      const resolvedLevel = data.hskLevel || hskLevel;
      const rate = playbackRateFor(resolvedLevel);
      const audioUrl = data.audio ? audioUrlFromBase64(data.audio, data.audioContentType || "audio/mpeg") : undefined;
      setHskLevel(resolvedLevel);
      setTurns((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "user", content: data.transcript as string },
        { id: crypto.randomUUID(), role: "assistant", content: data.answer as string, vocabulary: data.vocabulary ?? [], audioUrl, playbackRate: rate },
      ]);
      if (audioUrl) playAudio(audioUrl, rate);
      else {
        setRoomState("idle");
        setError("Đã nhận câu trả lời nhưng chưa tạo được giọng đọc. Bạn có thể xem trong Kịch bản.");
      }
    } catch (caught) {
      setRoomState("idle");
      setError(caught instanceof Error ? caught.message : "Chưa thể xử lý đoạn nói lúc này.");
    }
  }, [hskLevel, playAudio]);

  const releaseRecorder = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    void contextRef.current?.close();
    processorRef.current = null;
    sourceRef.current = null;
    streamRef.current = null;
    contextRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    if (roomState !== "listening") return;
    autoSendRequestedRef.current = true;
    const samples = mergeSamples(samplesRef.current);
    const sampleRate = sampleRateRef.current;
    releaseRecorder();
    setElapsedSeconds(0);
    if (samples.length < sampleRate * 0.25) {
      setRoomState("idle");
      setError("Đoạn nói quá ngắn. Bạn hãy giữ micro và nói một câu tiếng Trung nhé.");
      return;
    }
    void sendRecording(encodeWav(downsample(samples, sampleRate)));
  }, [releaseRecorder, roomState, sendRecording]);

  useEffect(() => { stopRecordingRef.current = stopRecording; }, [stopRecording]);

  const startRecording = useCallback(async () => {
    if (roomState !== "idle") return;
    setError("");
    setRoomState("requesting");
    stopAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      const context = new AudioContext();
      await context.resume();
      const source = context.createMediaStreamSource(stream);
      const processor = context.createScriptProcessor(4096, 1, 1);
      const silentOutput = context.createGain();
      silentOutput.gain.value = 0;
      samplesRef.current = [];
      sampleRateRef.current = context.sampleRate;
      speechDetectedRef.current = false;
      silenceStartedAtRef.current = null;
      autoSendRequestedRef.current = false;
      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        samplesRef.current.push(new Float32Array(input));

        let energy = 0;
        for (let index = 0; index < input.length; index += 1) energy += input[index] * input[index];
        const rms = Math.sqrt(energy / input.length);
        const now = performance.now();
        if (rms >= SPEECH_RMS_THRESHOLD) {
          speechDetectedRef.current = true;
          silenceStartedAtRef.current = null;
        } else if (speechDetectedRef.current && rms <= SILENCE_RMS_THRESHOLD) {
          silenceStartedAtRef.current ??= now;
          if (!autoSendRequestedRef.current && now - silenceStartedAtRef.current >= AUTO_SEND_SILENCE_MS) {
            autoSendRequestedRef.current = true;
            stopRecordingRef.current();
          }
        } else if (rms > SILENCE_RMS_THRESHOLD) {
          silenceStartedAtRef.current = null;
        }
      };
      source.connect(processor);
      processor.connect(silentOutput);
      silentOutput.connect(context.destination);
      streamRef.current = stream;
      contextRef.current = context;
      sourceRef.current = source;
      processorRef.current = processor;
      setElapsedSeconds(0);
      setRoomState("listening");
      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1_000);
        setElapsedSeconds(seconds);
        if (seconds >= MAX_RECORDING_SECONDS) stopRecordingRef.current();
      }, 250);
    } catch (caught) {
      releaseRecorder();
      setRoomState("idle");
      const denied = caught instanceof DOMException && caught.name === "NotAllowedError";
      setError(denied ? "Bạn cần cho phép dùng micro để luyện nói. Hãy bật quyền micro trong trình duyệt rồi thử lại." : "Không mở được micro. Hãy kiểm tra thiết bị và thử lại.");
    }
  }, [releaseRecorder, roomState, stopAudio]);

  useEffect(() => () => {
    releaseRecorder();
    stopAudio();
    for (const turn of turnsRef.current) if (turn.audioUrl) URL.revokeObjectURL(turn.audioUrl);
  }, [releaseRecorder, stopAudio]);

  function resetConversation() {
    stopAudio();
    for (const turn of turns) if (turn.audioUrl) URL.revokeObjectURL(turn.audioUrl);
    setTurns([]);
    setError("");
    setRoomState("idle");
  }

  const latestAssistant = [...turns].reverse().find((turn) => turn.role === "assistant");
  const vocabularyTurns = turns.filter((turn) => turn.role === "assistant" && turn.vocabulary?.length);
  const stateCopy: Record<RoomState, { title: string; hint: string }> = {
    idle: { title: turns.length ? "Đến lượt bạn" : "Sẵn sàng trò chuyện?", hint: "Bấm micro và nói một câu tiếng Trung" },
    requesting: { title: "Đang mở micro…", hint: "Hãy cho phép trình duyệt sử dụng micro" },
    listening: { title: "Mình đang nghe", hint: "Tự gửi khi bạn ngừng nói · Bấm lại để gửi ngay" },
    thinking: { title: "AI đang suy nghĩ…", hint: "Đang nhận diện và chuẩn bị câu trả lời" },
    speaking: { title: "AI đang nói", hint: "Nghe xong, bạn hãy trả lời tiếp nhé" },
  };

  return (
    <div className="study-wrap">
      <h1 className="text-2xl font-extrabold">Luyện nói với AI</h1>
      <p className="mb-5 mt-1 text-on-surface-variant">Thực hành hội thoại tiếng Trung theo cấp độ của bạn.</p>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <section className="study-card flex min-w-0 flex-col" data-state={roomState}>
        <header className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Trò chuyện tiếng Trung</h2>
            <p className="text-xs text-on-surface-variant">{hskLevel.replace("HSK", "HSK ")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setShowCaptions((value) => !value)} aria-pressed={showCaptions} aria-label="Phụ đề" className={styles.toolbarButton}>
              <Captions size={18} aria-hidden="true" /><span className="hidden sm:inline">Phụ đề</span>
            </button>

          </div>
        </header>
        <div className={styles.stage}>
          <div className={styles.partner} aria-hidden="true"><AudioLines size={48} /></div>
          <div className="mt-7 min-h-[88px]">
            <p className="text-xl font-extrabold sm:text-2xl" aria-live="polite">{stateCopy[roomState].title}</p>
            <p className="mt-2 text-sm text-on-surface-variant">{stateCopy[roomState].hint}</p>
            <div className={styles.waveform} aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((bar) => <span key={bar} style={{ animationDelay: `${bar * 110}ms` }} />)}</div>
            {roomState === "listening" && <p className="mt-2 font-mono text-sm font-bold text-rose-700">0:{String(elapsedSeconds).padStart(2, "0")} / 0:30</p>}
          </div>
          {showCaptions && latestAssistant && <div className={`${styles.caption} mt-3 max-w-2xl rounded-2xl px-5 py-3 text-base font-semibold leading-7 sm:text-lg`}>{latestAssistant.content}</div>}
          {error && <div className="mt-4 flex max-w-xl items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900" role="alert"><span className="material-symbols-outlined mt-0.5" style={{ fontSize: 18 }}>info</span><span>{error}</span></div>}
          <div className="mt-7 flex items-center gap-4">
            {turns.length > 0 && <button type="button" onClick={resetConversation} disabled={roomState === "requesting" || roomState === "listening" || roomState === "thinking"} className={styles.secondaryButton} aria-label="Bắt đầu lại"><RotateCcw size={21} aria-hidden="true" /></button>}
            <button type="button" onClick={roomState === "listening" ? stopRecording : startRecording} disabled={roomState === "requesting" || roomState === "thinking" || roomState === "speaking"} className={styles.micButton} aria-label={roomState === "listening" ? "Dừng và gửi đoạn nói" : "Bắt đầu nói"}>
              {roomState === "listening" ? <Send size={30} aria-hidden="true" /> : <Mic size={32} aria-hidden="true" />}
            </button>
            {latestAssistant?.audioUrl && <button type="button" onClick={() => playAudio(latestAssistant.audioUrl as string, latestAssistant.playbackRate ?? 1)} disabled={roomState === "requesting" || roomState === "listening" || roomState === "thinking"} className={styles.secondaryButton} aria-label="Nghe lại câu trả lời"><Volume2 size={22} aria-hidden="true" /></button>}
          </div>
        </div>
        <footer className={`${styles.footer} relative z-10 px-4 py-3 text-center text-[11px]`}>Đoạn ghi âm chỉ dùng để xử lý lượt nói hiện tại và không được lưu lại.</footer>
      </section>

        <aside className="study-card flex min-h-80 min-w-0 flex-col xl:max-h-[620px]" aria-label="Kịch bản luyện nói">
          <div className="flex items-center justify-between border-b border-outline-variant/20 px-5 py-4">
            <div><h2 className="text-lg font-extrabold">Kịch bản buổi nói</h2><p className="text-xs text-on-surface-variant">{turns.length / 2} lượt hội thoại</p></div>
          </div>
          <div className="flex gap-1 border-b border-outline-variant/20 px-4 pt-2">
            <button type="button" onClick={() => setDrawerTab("transcript")} className={`flex-1 border-b-2 px-3 py-2.5 text-sm font-bold ${drawerTab === "transcript" ? "border-primary text-primary" : "border-transparent text-on-surface-variant"}`}>Kịch bản</button>
            <button type="button" onClick={() => setDrawerTab("vocabulary")} className={`flex-1 border-b-2 px-3 py-2.5 text-sm font-bold ${drawerTab === "vocabulary" ? "border-primary text-primary" : "border-transparent text-on-surface-variant"}`}>Từ vựng & pinyin</button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            {turns.length === 0 && <div className="mt-6 text-center text-sm text-on-surface-variant"><span className="material-symbols-outlined mb-2 block text-4xl opacity-40">forum</span>Kịch bản sẽ xuất hiện sau lượt nói đầu tiên.</div>}
            {drawerTab === "transcript" && <div className="space-y-4">{turns.map((turn) => <div key={turn.id} className={turn.role === "user" ? "ml-8" : "mr-8"}><p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">{turn.role === "user" ? "Bạn" : "AI"}</p><div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${turn.role === "user" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface"}`}>{turn.content}</div></div>)}</div>}
            {drawerTab === "vocabulary" && <div className="space-y-5">
              {vocabularyTurns.length === 0 && turns.length > 0 && <p className="text-center text-sm text-on-surface-variant">Chưa có từ vựng trong câu trả lời.</p>}
              {vocabularyTurns.map((turn, turnIndex) => <section key={turn.id}><p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-on-surface-variant">Lượt {turnIndex + 1}</p><div className="divide-y divide-outline-variant/15 overflow-hidden rounded-2xl border border-outline-variant/20">{turn.vocabulary?.map((item) => <div key={`${turn.id}-${item.hanzi}`} className="grid grid-cols-[auto_1fr] gap-x-3 bg-surface-container-lowest px-4 py-3"><span className="row-span-2 text-xl font-extrabold text-primary">{item.hanzi}</span><span className="text-sm font-semibold text-on-surface">{item.pinyin}</span><span className="text-xs text-on-surface-variant">{item.meaningVi}</span></div>)}</div></section>)}
            </div>}
          </div>
        </aside>
      </div>
    </div>
  );
}
