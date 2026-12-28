import "server-only";
import { z } from "zod";
import type { DailyEvent } from "./contracts";
import { TranslationError } from "./errors";

export function vietnamDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

const entrySchema = z.object({
    year: z.number().int(), text: z.string().min(10).max(2000),
    pages: z.array(z.object({
      description: z.string().optional(),
      extract: z.string().optional(),
      content_urls: z.object({ desktop: z.object({ page: z.url() }) }),
    })).default([]),
});
const feedSchema = z.object({
  events: z.array(entrySchema).default([]),
  births: z.array(entrySchema).default([]),
});

const academicDomain = /\b(philosoph\w*|sage|literature|literary|novel\w*|poet\w*|poem\w*|scholar\w*|academic\w*|university|scientific|science|physic\w*|mathematic\w*|astronom\w*|theor\w*|quantum|manuscript\w*|encyclop\w*)\b/i;
const philosopherRole = /\b(philosopher\w*|sage|spiritual teacher|spiritual leader|guru)\b/i;
const milestone = /\b(publish\w*|discover\w*|introduc\w*|present\w*|found\w*|establish\w*|theor\w*|first|revolution\w*|breakthrough|landmark)\b/i;
const impact = /\b(influen\w*|foundational|fundamental|landmark|pioneer\w*|revolution\w*|first|oldest|greatest|major|important|leading|seminal|nobel|groundbreaking|renowned|foremost|central|prominent)\b/gi;
const unsuitableEvent = /\b(war|kill\w*|death|dead|shoot\w*|massacre|attack\w*|bomb\w*|terror\w*|execut\w*|suicid\w*|rape|sex\w*|military|battle|invasion|assassin\w*|murder\w*|disaster|crash\w*)\b/i;

export function selectDailyEvent(payload: unknown, date: string): DailyEvent {
  const data = feedSchema.parse(payload);
  const candidates = [
    ...data.events.map((entry) => ({ ...entry, kind: "event" as const })),
    ...data.births.map((entry) => ({ ...entry, kind: "birth" as const })),
  ].flatMap((entry) => {
    const page = entry.pages[0];
    if (!page || entry.year >= Number(date.slice(0, 4))
      || !/^https:\/\/en\.wikipedia\.org\/wiki\//.test(page.content_urls.desktop.page)) return [];
    const description = page.description || "";
    const context = [description, page.extract?.slice(0, 1600)].filter(Boolean).join("\n");
    const subject = `${entry.text}\n${description}`;
    const evidence = `${subject}\n${context}`;
    const impactCount = new Set(evidence.toLowerCase().match(impact) ?? []).size;
    if (entry.kind === "birth") {
      // Use the person's role, not incidental mentions of a philosophical society.
      if (!philosopherRole.test(subject) || impactCount === 0) return [];
    } else {
      if (unsuitableEvent.test(entry.text) || !academicDomain.test(evidence)
        || (!milestone.test(entry.text) && impactCount === 0)) return [];
    }
    // Historical importance and intellectual relevance outrank short descriptions.
    const score = impactCount * 20
      + (/\b(philosoph\w*|sage|literature|literary|poet\w*)\b/i.test(subject) ? 30 : 0)
      + (milestone.test(entry.text) ? 20 : 0);
    return [{
      score,
      event: {
        date, year: entry.year, kind: entry.kind, text: entry.text,
        sourceUrl: page.content_urls.desktop.page, context,
      } satisfies DailyEvent,
    }];
  });
  candidates.sort((a, b) => b.score - a.score || a.event.year - b.event.year || a.event.text.localeCompare(b.event.text));
  if (!candidates[0]) throw new Error("No suitable intellectual-history event or philosopher birthday");
  return candidates[0].event;
}

// Historical anniversaries are dated facts, not fabricated current news.
export async function getDailyEvent(date: string): Promise<DailyEvent> {
  try {
    const [, month, day] = date.split("-");
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${month}/${day}`, {
      headers: { "User-Agent": "FunChinese/1.0 (educational writing practice; https://funchinese.io.vn)" },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Event source unavailable");
    return selectDailyEvent(await response.json(), date);
  } catch {
    throw new TranslationError("Chưa tìm được sự kiện học thuật, triết học, văn học hoặc ngày sinh triết gia phù hợp cho hôm nay. Bạn thử tạo bài lại sau nhé.", 503);
  }
}
