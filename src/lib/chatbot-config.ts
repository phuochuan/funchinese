export const DEFAULT_CHATBOT_SLOGAN = "Xin chào! Mỗi ngày tiến bộ một chút, cùng vui học tiếng Trung nhé!";
export const DEFAULT_CHATBOT_IMAGE = "/ai/funchinese-ai-panda.webp";
export const DEFAULT_CHATBOT_PLAYBACK_RATE = 0.85;
export const CHATBOT_PLAYBACK_RATES = [0.7, 0.85, 1, 1.3] as const;
export type ChatbotConfig = { slogan: string; imageUrl: string; audioUrl: string | null };
