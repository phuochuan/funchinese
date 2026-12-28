# AI Speaking Practice

## Availability

The student route `/home/student/speaking` is available to authenticated students. The browser requests microphone access only after the student presses the microphone button.

## Overview

Student route `/home/student/speaking` provides short Mandarin voice conversations with an AI partner. The student records up to 30 seconds, sees the recognized Mandarin transcript, receives a short Simplified Chinese response, and hears that response through Azure Speech TTS.

The primary UI is an immersive voice room rather than a chat timeline. It centers the AI partner, live listening/thinking/speaking states, and a large microphone control. AI captions are hidden by default and can be toggled independently with the `Phụ đề` control. Full conversation text remains available from the separate `Kịch bản` transcript drawer.

The feature is intentionally turn-based and optimized for low latency. Audio is encoded as 16 kHz mono PCM WAV in the browser and sent once to the server. After speech has started, 1.4 seconds of sustained silence automatically ends and sends the turn; the student can still press the microphone control to send immediately. Neither recordings nor conversation history are persisted.

## Runtime flow

1. The browser records microphone PCM samples and creates a WAV file without an upload or conversion dependency.
2. `POST /api/student/speaking/turn` verifies a student session, validates the file and recent history, and rate-limits each student.
3. Azure Speech short-audio REST STT transcribes Mandarin (`zh-CN`).
4. The server resolves the highest HSK level from the student's active classes, defaulting to HSK 1 when no active class has a course.
5. OpenAI Responses API uses `gpt-6-luna` with `reasoning.effort: none`, streaming, and Structured Outputs to generate one short Chinese sentence plus vocabulary annotations.
6. As soon as the complete `answer` field arrives in the structured stream, `generateZhAudioData()` starts Azure Speech TTS while OpenAI continues generating vocabulary. It converts only the Chinese answer to MP3 without storing it in S3.
7. The API returns transcript, answer, vocabulary (Hanzi, tone-marked pinyin, and Vietnamese meaning), resolved HSK level, and base64 MP3 in one JSON response. The client plays it immediately and offers replay.

Successful turn responses include a `Server-Timing` header for `stt`, `ai`, `tts`, and total request duration. The server logs the same durations without transcript or answer content.

Only the latest eight messages are sent as context. The student cannot override the prompt level from the browser: each turn uses the highest HSK level of the student's active class memberships and instructs the model not to exceed that level. The header shows the resolved level, and the transcript drawer includes a separate `Từ vựng & pinyin` tab for the annotated words in each AI response.

Audio playback speed follows the resolved HSK level and is stored with each in-memory assistant turn so replay remains consistent: HSK 1–2 uses `0.7x`, HSK 3–4 uses `1x`, and HSK 5–6 uses `1.2x`. Playback speed is intentionally hidden from the student UI. The browser preserves pitch while changing playback rate; Azure still generates one normal-speed MP3 per turn.

## Configuration

Required server variables:

```env
OPENAI_KEY="..."
AZURE_SPEECH_KEY="..."
AZURE_SPEECH_REGION="koreacentral"
```

Optional variables:

```env
OPENAI_SPEAKING_MODEL="gpt-6-luna"
AZURE_SPEECH_STT_TIMEOUT_MS="15000"
AZURE_SPEECH_STT_ENDPOINT="https://koreacentral.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1"
```

`OPENAI_API_KEY` is accepted as a fallback, but `OPENAI_KEY` is the deployment variable for this feature. Provider credentials remain server-only.

## Limits and errors

- WAV uploads are limited to 2 MB; the UI automatically stops at 30 seconds.
- Each app process accepts up to 15 turns per student per minute.
- No recognized Mandarin returns HTTP 422 with a retry hint.
- Missing or unavailable Azure/OpenAI providers return HTTP 503 without exposing credentials or provider response bodies.
- If AI succeeds but TTS fails, text remains available and the client can continue the conversation.
