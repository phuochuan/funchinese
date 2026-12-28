import type { Direction, GeneratedExercise } from "./contracts";

export const exerciseSlots = ["s1", "s2", "s3", "p1", "w1"] as const;
export type ExerciseSlot = typeof exerciseSlots[number];
export type TopicBrief = {
  topicId: string; topic: string; intentId: string; task: string; requiredWords: string[];
};
export type GenerationPlan = { version: 1; seed: string; slots: Record<ExerciseSlot, TopicBrief> };

// Positive contexts, not sample questions that the model can accidentally copy.
// Anchors are selected only when present in this student's actual word pool.
export const translationTopics = [
  ["class", "Trong lớp học", ["老师", "同学", "学校", "中文", "汉语"]],
  ["library", "Ở thư viện", ["图书馆", "书", "看书", "读书"]],
  ["tea", "Mời đồ uống", ["茶", "咖啡", "水", "喝"]],
  ["meal", "Chuẩn bị bữa ăn", ["饭", "菜", "米饭", "吃", "做饭"]],
  ["clothes", "Chọn quần áo", ["衣服", "衬衫", "裙子", "穿"]],
  ["office", "Làm việc ở công ty", ["公司", "工作", "上班", "同事"]],
  ["friends", "Hẹn gặp bạn", ["朋友", "见面", "一起"]],
  ["family", "Giúp đỡ người thân", ["妈妈", "爸爸", "家", "孩子"]],
  ["market", "Mua thực phẩm", ["水果", "苹果", "买", "钱"]],
  ["restaurant", "Gọi món ở quán ăn", ["饭店", "服务员", "面条", "菜"]],
  ["station", "Hỏi thông tin đi tàu", ["火车", "车站", "票", "坐"]],
  ["bus", "Chọn cách đi lại", ["公共汽车", "出租车", "地铁", "车"]],
  ["hospital", "Hẹn khám bệnh", ["医生", "医院", "身体", "看病"]],
  ["park", "Gặp nhau ở công viên", ["公园", "花", "树", "走"]],
  ["sport", "Chọn hoạt động vận động", ["运动", "跑步", "游泳", "篮球"]],
  ["weather", "Điều chỉnh lịch theo thời tiết", ["天气", "下雨", "冷", "热"]],
  ["trip", "Chuẩn bị chuyến đi", ["旅行", "旅游", "行李", "飞机"]],
  ["hotel", "Hỏi thông tin chỗ nghỉ", ["酒店", "房间", "住", "宾馆"]],
  ["phone", "Liên lạc với người quen", ["电话", "手机", "打电话", "号码"]],
  ["music", "Chia sẻ sở thích âm nhạc", ["音乐", "唱歌", "歌", "听"]],
  ["film", "Chọn phim xem cùng nhau", ["电影", "看", "电影院", "票"]],
  ["gift", "Chọn quà tặng", ["礼物", "生日", "送", "买"]],
  ["room", "Sắp xếp đồ dùng", ["桌子", "椅子", "房间", "东西"]],
  ["animal", "Chăm sóc con vật", ["猫", "狗", "动物", "小"]],
  ["time", "Sắp xếp thời gian", ["时间", "分钟", "小时", "星期"]],
  ["directions", "Hỏi đường tới nơi hẹn", ["左边", "右边", "前面", "路"]],
  ["computer", "Giúp nhau sử dụng thiết bị", ["电脑", "上网", "用", "帮助"]],
  ["practice", "Cùng luyện một kỹ năng", ["学习", "写", "说", "学"]],
] as const;

const writingTopics = [
  ["reading", "Giá trị của việc đọc", ["书", "看书", "读书"]],
  ["questions", "Hỏi khi chưa hiểu", ["老师", "问", "问题"]],
  ["peer-learning", "Học cùng người khác", ["同学", "朋友", "一起"]],
  ["routine", "Duy trì việc học mỗi ngày", ["学习", "每天", "学"]],
  ["practice-writing", "Ghi lại điều mới học", ["写", "字", "汉字"]],
  ["listening", "Học qua lắng nghe", ["听", "说", "汉语"]],
  ["sharing", "Chia sẻ điều biết được", ["帮助", "朋友", "知识"]],
  ["study-place", "Chọn nơi học phù hợp", ["学校", "图书馆", "家"]],
] as const;
const intents = [
  ["ask", "Hỏi và trả lời một thông tin cụ thể"],
  ["invite", "Đưa ra một lời mời và một cách trả lời"],
  ["plan", "Thống nhất một kế hoạch có thời gian hoặc địa điểm cụ thể"],
  ["change", "Thay đổi một kế hoạch và giải thích ngắn lý do"],
  ["choose", "Chọn giữa hai phương án quen thuộc"],
  ["help", "Nhờ giúp một việc nhỏ và đáp lại"],
  ["compare", "Nêu một điểm giống hoặc khác giữa hai lựa chọn"],
  ["explain", "Giải thích một mong muốn và đề xuất cách thực hiện"],
] as const;

function hash(text: string) {
  let result = 2166136261;
  for (const character of text) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

export function readGenerationPlan(value: unknown): GenerationPlan | null {
  if (!value || typeof value !== "object") return null;
  const plan = value as GenerationPlan;
  return plan.version === 1 && typeof plan.seed === "string" && plan.slots && exerciseSlots.every((slot) => {
    const brief = plan.slots[slot];
    return brief && typeof brief.topicId === "string" && typeof brief.intentId === "string"
      && typeof brief.topic === "string" && typeof brief.task === "string"
      && Array.isArray(brief.requiredWords) && brief.requiredWords.every((word) => typeof word === "string");
  }) ? plan : null;
}

export function createGenerationPlan(words: string[], seed: string, history: GenerationPlan[] = []): GenerationPlan {
  const known = new Set(words);
  const used = history.flatMap((plan) => exerciseSlots.map((slot) => plan.slots[slot]));
  const picked = new Set<string>();
  const slots = {} as GenerationPlan["slots"];
  for (const slot of exerciseSlots) {
    const bank = slot === "w1" ? writingTopics : translationTopics;
    const eligible: { id: string; topic: string; anchors: string[] }[] = bank.map(([id, topic, anchors]) => ({
      id: slot === "w1" ? `writing-${id}` : id, topic,
      anchors: anchors.filter((word) => known.has(word)),
    })).filter((topic) => topic.anchors.length > 0);
    // Very small vocabularies still receive a specific communicative task.
    if (!eligible.length) eligible.push({ id: "foundation", topic: "Giao tiếp đơn giản bằng vốn từ đã học", anchors: [] });
    const ranked = eligible.map((topic) => ({ ...topic,
      score: (picked.has(topic.id) ? 100_000 : 0)
        + used.filter((brief) => brief.topicId === topic.id).length * 10
        + used.slice(0, 30).filter((brief) => brief.topicId === topic.id).length * 100,
      tie: hash(`${seed}:${slot}:${topic.id}`),
    })).sort((a, b) => a.score - b.score || a.tie - b.tie);
    const selected = ranked[0];
    picked.add(selected.id);
    const intent = [...intents].sort((a, b) => {
      const count = (id: string) => used.filter((brief) => brief.topicId === selected.id && brief.intentId === id).length;
      return count(a[0]) - count(b[0]) || hash(`${seed}:${slot}:${a[0]}`) - hash(`${seed}:${slot}:${b[0]}`);
    })[0];
    const anchors = [...selected.anchors].sort((a, b) => hash(`${seed}:${a}`) - hash(`${seed}:${b}`));
    slots[slot] = {
      topicId: selected.id, topic: selected.topic, intentId: intent[0], task: intent[1],
      requiredWords: anchors.slice(0, slot === "p1" ? 2 : 1),
    };
  }
  return { version: 1, seed, slots };
}

export function topicIssues(exercise: GeneratedExercise, direction: Direction, plan: GenerationPlan) {
  return exerciseSlots.flatMap((slot) => {
    const item = slot === "p1" ? exercise.paragraph : slot === "w1" ? exercise.writing : exercise.sentences[Number(slot[1]) - 1];
    const chinese = slot === "w1" || direction === "vi-zh" ? item.reference : (item as GeneratedExercise["paragraph"]).source;
    const missing = plan.slots[slot].requiredWords.filter((word) => !chinese.includes(word));
    return missing.length ? [{ field: slot, missingWords: missing }] : [];
  });
}
