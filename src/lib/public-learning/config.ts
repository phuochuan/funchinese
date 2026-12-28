import "server-only";

export const PUBLIC_LEARNING_SESSION_COOKIE = "funchinese.learner.session";
export const PUBLIC_LEARNING_SESSION_DAYS = 30;

export function isPublicLearningEnabled() {
  return process.env.PUBLIC_LEARNING_ENABLED === "true";
}

export function publicLearningUnavailableMessage() {
  return "Khu học tập công khai chưa được mở. Vui lòng quay lại sau.";
}
