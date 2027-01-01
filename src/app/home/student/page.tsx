"use client";

import { apiPath, appResourceUrl } from "@/lib/app-url";

import Link from "next/link";
import { useDashboard, type DashboardData } from "@/hooks/useDashboard";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LevelIcon } from "@/components/LevelIcon";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDeadline(iso: string) {
  const d = new Date(iso);
  const diffH = Math.round((d.getTime() - Date.now()) / 3600000);
  if (diffH < 24) return { day: "Hnay", date: "", urgent: true };
  return {
    day: ["CN","T2","T3","T4","T5","T6","T7"][d.getDay()],
    date: String(d.getDate()).padStart(2, "0"),
    urgent: false,
  };
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-surface-container rounded-lg ${className}`} />;
}

function Greeting({data}: {data: DashboardData | null}) {
  if (!data) return <Skeleton className="h-20" />;
  const now = new Date();
  const timeZone = "Asia/Ho_Chi_Minh";
  const date = now.toLocaleDateString("sv-SE", {timeZone});
  const tet = date >= "2027-02-07" && date <= "2027-02-28";
  if (tet || date.startsWith("2027-01-")) return (
    <div className="season-banner">
      <div><h1>{tet ? "Chúc mừng năm mới Đinh Mùi 2027!" : "Happy New Year 2027!"}</h1>
      <p>{tet ? "An khang thịnh vượng, học hành tấn tới!" : "Chúc bạn một năm mới học tập vui vẻ, tiến bộ mỗi ngày!"}</p></div>
      <strong lang="zh">{tet ? "丁未新春" : "新年快乐"}</strong>
    </div>
  );
  const hour = Number(now.toLocaleString("en-GB",{timeZone,hour:"2-digit",hourCycle:"h23"}));
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <div><h1 className="text-2xl font-bold">Chào buổi {hour<12?"sáng":hour<18?"chiều":"tối"}, {data.user.name.split(" ").pop()}! 👋</h1>
    <p>Hôm nay lại là một cơ hội để tiến bộ.</p></div>
    <span>{now.toLocaleDateString("vi-VN",{timeZone,dateStyle:"full"})}</span>
  </div>;
}

function DailyGoal({data}: {data: DashboardData | null}) {
  const {earned, goal} = data?.xpToday ?? {earned:0,goal:50};
  return <section className="study-card flex items-center justify-between gap-4">
    <div><span className="study-icon material-symbols-outlined">local_fire_department</span>
      <h2 className="mt-2 font-bold">Mục tiêu hôm nay</h2>
      <p className="text-xs">Chuỗi {data?.user.streakDays ?? 0} ngày</p>
    </div>
    <div className="flex-1"><div className="flex flex-wrap justify-between gap-1 text-xs"><span>XP hôm nay</span><b>{earned} / {goal} XP</b></div>
      <progress aria-label="XP hôm nay" value={earned} max={goal || 1} />
    </div>
  </section>;
}

function TodayFocusCard({ data }: { data: DashboardData | null }) {
  if (!data) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-5 md:p-6 border border-outline-variant/10">
        <div className="flex items-center gap-4">
          <Skeleton className="w-12 h-12 rounded-2xl flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-56 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        </div>
      </div>
    );
  }

  const toneStyles: Record<DashboardData["todayFocus"]["tone"], {
    card: string;
    icon: string;
    label: string;
    button: string;
  }> = {
    urgent: {
      card: "border-error/20 bg-error/5",
      icon: "bg-error/10 text-error",
      label: "text-error",
      button: "bg-primary text-on-primary hover:brightness-110",
    },
    review: {
      card: "border-secondary/20 bg-secondary/5",
      icon: "bg-secondary/10 text-secondary",
      label: "text-secondary",
      button: "bg-secondary text-on-primary hover:brightness-110",
    },
    learn: {
      card: "border-primary/20 bg-primary/5",
      icon: "bg-primary/10 text-primary",
      label: "text-primary",
      button: "bg-primary text-on-primary hover:brightness-110",
    },
    practice: {
      card: "border-tertiary/20 bg-tertiary/5",
      icon: "bg-tertiary/10 text-tertiary",
      label: "text-tertiary",
      button: "bg-tertiary text-on-primary hover:brightness-110",
    },
  };

  const focus = data.todayFocus;
  const styles = toneStyles[focus.tone];

  return (
    <div className={`rounded-2xl p-5 md:p-6 border ${styles.card}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${styles.icon}`}>
          <span className="material-symbols-outlined" style={{ fontSize: 26, fontVariationSettings: "'FILL' 1" }}>
            {focus.icon}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <p className={`text-[11px] font-extrabold uppercase ${styles.label}`}>
            Việc nên làm hôm nay
          </p>
          <h3 className="text-base md:text-lg font-extrabold text-on-surface mt-1 break-words">
            {focus.title}
          </h3>
          <p className="text-xs md:text-sm text-on-surface-variant mt-1 break-words">
            {focus.subtitle}
          </p>
        </div>

        <Link
          href={focus.href}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all min-w-0 ${styles.button}`}
        >
          <span className="truncate">{focus.cta}</span>
          <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: 16 }}>arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}

// ─── Stats ────────────────────────────────────────────────────────────────────
function StatsRow({ data }: { data: DashboardData | null }) {
  const stats = [
    { icon: "translate",   label: "Từ đã học",    value: data?.stats.wordsLearned.toLocaleString("vi-VN"),    color: "text-primary"    },
    { icon: "task_alt",    label: "Bài tập xong", value: data?.stats.assignmentsGraded,                       color: "text-secondary"  },
    { icon: "quiz",        label: "Điểm quiz TB", value: data?.stats.quizAvgScore,                            color: "text-tertiary"   },
  ];

  return (
    <div className="study-stats">
      {stats.map((s) => (
        <div key={s.label} className="study-card">
          <span className={`study-icon material-symbols-outlined ${s.color}`} style={{ fontSize: 22 }}>{s.icon}</span>
          <p className="text-xs text-on-surface-variant mb-1">{s.label}</p>
          {s.value !== undefined
            ? <p className="text-xl md:text-2xl font-extrabold text-on-surface">{s.value}</p>
            : <Skeleton className="h-7 w-14 mt-1" />}
        </div>
      ))}
    </div>
  );
}

// ─── Leaderboard ─────────────────────────────────────────────────────────────
type LeaderboardEntry = DashboardData["leaderboard"]["top"][number] | NonNullable<DashboardData["classLeaderboard"]>["top"][number];

function getInitial(name: string) {
  return name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? "?";
}

function LeaderboardRow({ entry, compact = false }: { entry: LeaderboardEntry; compact?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${
      entry.isCurrentUser ? "bg-primary/10 border border-primary/20" : "bg-surface-container/60"
    }`}>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-extrabold ${
        entry.rank <= 3 ? "bg-tertiary/15 text-tertiary" : "bg-surface-container-high text-on-surface"
      }`}>
        #{entry.rank}
      </div>
      <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center flex-shrink-0 overflow-hidden text-sm font-bold">
        {entry.image
          ? <img src={appResourceUrl(entry.image)} alt={`Ảnh đại diện ${entry.name}`} className="w-full h-full object-cover" />
          : getInitial(entry.name)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <p className="text-sm font-bold text-on-surface truncate">{entry.name}</p>
          <LevelIcon level={entry.level} size={17} />
          {entry.isCurrentUser && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-primary text-on-primary flex-shrink-0">
              Bạn
            </span>
          )}
        </div>
        {!compact && (
          <p className="text-[11px] text-on-surface-variant truncate">Chuỗi {entry.streakDays} ngày</p>
        )}
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-extrabold text-on-surface">{entry.xp.toLocaleString("vi-VN")} XP</p>
        {"xpToday" in entry && <p className="text-[11px] font-bold text-secondary">+{entry.xpToday.toLocaleString("vi-VN")} hôm nay</p>}
      </div>
    </div>
  );
}

function LeaderboardSection({ data, onUpdated }: { data: DashboardData | null; onUpdated: () => void }) {
  const [byClass, setByClass] = useState(false);
  const [nickname, setNickname] = useState("");
  const [saving, setSaving] = useState(false);
  const [preferenceError, setPreferenceError] = useState("");

  useEffect(() => {
    setNickname(data?.leaderboard.nickname ?? "");
  }, [data?.leaderboard.nickname]);

  async function saveNickname(value: string | null) {
    setSaving(true);
    setPreferenceError("");
    try {
      const response = await fetch(apiPath("/api/student/leaderboard/preferences"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Chúng mình chưa thể cập nhật leaderboard. Bạn thử lại nhé.");
      if (value === null) setNickname("");
      onUpdated();
    } catch (error) {
      setPreferenceError(error instanceof Error ? error.message : "Chúng mình chưa thể cập nhật leaderboard. Bạn thử lại nhé.");
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-5 md:p-6 border border-outline-variant/10 space-y-3">
        <Skeleton className="h-5 w-36" />
        {[1,2,3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
      </div>
    );
  }

  const group = data.classLeaderboard;
  const selected = byClass ? group : null;
  const board = selected ?? data.leaderboard;
  const total = selected?.memberCount ?? data.stats.leaderboardTotal;
  const rank = board.me?.rank ?? (selected ? "—" : data.stats.leaderboardRank);
  const xp = board.me?.xp ?? (selected ? 0 : data.user.xp);
  return <section className="study-card">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold">🏆 Bảng xếp hạng</h2><p className="text-xs">Vị trí của bạn và 3 học viên dẫn đầu</p></div>
      {group && <div className="study-tabs">
        <button aria-pressed={!byClass} onClick={()=>setByClass(false)}>Toàn hệ thống</button>
        <button aria-pressed={byClass} onClick={()=>setByClass(true)}>{group.hskLevel.replace("HSK","HSK ")}</button>
      </div>}
    </div>
    <div className="rank-columns">
      <div className="my-position">
        <b className="text-xs uppercase tracking-widest">Vị trí của bạn</b>
        <div className="my-3 flex flex-wrap items-center justify-between gap-2">
          <strong className="text-4xl">#{rank}<small className="text-sm"> / {total}</small></strong>
          <b className="text-2xl">{xp.toLocaleString("vi-VN")} <small className="text-xs">XP</small></b>
        </div>
        {selected ? <p>XP từ khi tham gia lớp · {selected.classCount} lớp {selected.hskLevel}</p> :
          <><p>#{data.stats.leaderboardRank} toàn hệ thống {group?.me && ` · #${group.me.rank} ${group.hskLevel}`}</p>
          {!data.leaderboard.eligible && <div className="mt-3">
            <div className="flex justify-between"><span>Điều kiện lên bảng xếp hạng</span><b>{xp} / 101 XP</b></div>
            <progress aria-label="Điều kiện lên bảng xếp hạng" value={xp} max={101}/>
            <p>Cần thêm {101-xp} XP để hiển thị trên bảng xếp hạng.</p>
          </div>}</>}
      </div>
      <div className="min-w-0"><h3 className="font-bold">Top 3 {selected?.hskLevel ?? "toàn hệ thống"}</h3>
        {board.top.length === 0 && <p className="py-8 text-center">Chưa có học viên đủ điều kiện.</p>}
        {board.top.slice(0,3).map(entry=><LeaderboardRow key={"id" in entry ? entry.id : entry.memberId} entry={entry}/>)}
      </div>
    </div>
    <details className="border-t border-outline-variant/20 pt-3">
      <summary className="cursor-pointer text-sm font-bold text-primary">Thiết lập nickname trên bảng xếp hạng</summary>
      <div className="mb-4 rounded-2xl border border-primary/15 bg-primary/5 p-4">
        <p className="text-sm font-bold text-on-surface">
          {data.leaderboard.hasNickname
            ? `Nickname đang hiển thị: ${data.leaderboard.nickname}`
            : "Bạn có muốn hiển thị trên leaderboard với nickname là:"}
        </p>
        <p className="mt-1 text-xs text-on-surface-variant">
          Nickname sẽ được hiển thị thay cho tên thật của bạn trên leaderboard.
          {!data.leaderboard.eligible && " Bạn cần trên 100 XP để xuất hiện trong bảng xếp hạng nhé."}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={24}
            placeholder="Nhập nickname"
            aria-label="Nickname leaderboard"
            className="min-w-0 flex-1 rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors focus:border-primary"
          />
          <button
            type="button"
            disabled={saving || !nickname.trim()}
            onClick={() => void saveNickname(nickname)}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : data.leaderboard.hasNickname ? "Cập nhật nickname" : "Lưu nickname"}
          </button>
          {data.leaderboard.hasNickname && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveNickname(null)}
              className="rounded-xl border border-outline-variant/30 px-4 py-2 text-sm font-bold text-on-surface-variant transition-colors hover:bg-surface-container disabled:opacity-50"
            >
              Xóa nickname
            </button>
          )}
        </div>
        {preferenceError && <p className="mt-2 text-xs font-semibold text-error">{preferenceError}</p>}
      </div>

    </details>
  </section>;
}

function CalendarSection({ data }: { data: DashboardData | null }) {
  const now     = new Date();
  const year    = now.getFullYear();
  const month   = now.getMonth();
  const today   = now.getDate();
  const daysInMonth  = new Date(year, month + 1, 0).getDate();
  const firstDay     = new Date(year, month, 1).getDay();
  const startOffset  = (firstDay + 6) % 7;

  const studiedDays = new Set(
    (data?.dailyActivity ?? [])
      .filter((a) => a.xpEarned > 0)
      .map((a) => new Date(a.date).getDate())
  );

  const cells: (number | null)[] = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthNames = ["Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6",
                      "Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"];

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 md:p-6 border border-outline-variant/10">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-on-surface">Lịch học</h3>
        <span className="text-xs text-on-surface-variant">{monthNames[month]}, {year}</span>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {["T2","T3","T4","T5","T6","T7","CN"].map((h) => (
          <div key={h} className="text-center text-xs font-semibold text-on-surface-variant py-1">{h}</div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((d, i) => (
          <div key={i} className="flex items-center justify-center py-0.5">
            {d ? (
              <div className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-semibold transition-colors
                ${d === today        ? "bg-primary text-on-primary" :
                  studiedDays.has(d) ? "bg-primary/15 text-primary"  :
                  "text-on-surface"}`}>
                {d}
              </div>
            ) : <div className="w-7 h-7" />}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-4 text-xs text-on-surface-variant">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-primary" /><span>Hôm nay</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-primary/15" /><span>Đã học</span></div>
      </div>
    </div>
  );
}

// ─── Flashcard Review Section ─────────────────────────────────────────────────
type LevelData = {
  level: number;
  label: string;
  sub: string;
  color: string;
  colorText: string;
  count: number;
};

type FlashcardStats = {
  levels: LevelData[];
  totalLearned: number;
  totalVocab: number;
  newWords: number;
  masteryPercentage?: number;
  overdueCount?: number;
};

// 6 levels matching API response
const LEVEL_COLORS: Record<number, { bar: string; text: string; dot: string }> = {
  0: { bar: 'bg-gray-300',  text: 'text-gray-400',   dot: 'bg-gray-300'   },
  1: { bar: 'bg-red-500',   text: 'text-red-500',    dot: 'bg-red-500'    },
  2: { bar: 'bg-orange-500',text: 'text-orange-500',  dot: 'bg-orange-500' },
  3: { bar: 'bg-amber-500', text: 'text-amber-600',  dot: 'bg-amber-500'  },
  4: { bar: 'bg-green-500', text: 'text-green-600',  dot: 'bg-green-500'  },
  5: { bar: 'bg-blue-500',  text: 'text-blue-500',   dot: 'bg-blue-500'   },
};

function FlashcardSection() {
  const router = useRouter();
  const [stats, setStats] = useState<FlashcardStats | null>(null);

  useEffect(() => {
    fetch(apiPath('/api/student/flashcard/stats'))
      .then(r => r.json())
      .then(d => setStats(d))
      .catch(() => {});
  }, []);

  const levels = stats?.levels ?? [];
  const totalLearned = stats?.totalLearned ?? 0;
  const totalVocab   = stats?.totalVocab  ?? 0;
  const overdue      = stats?.overdueCount ?? stats?.levels.find(l => l.level === 1)?.count ?? 0;
  const masteryPct   = stats?.masteryPercentage ?? 0;
  const maxCount     = Math.max(...levels.map(l => l.count), 1);

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/10">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary" style={{ fontSize: 20 }}>school</span>
          <h3 className="font-bold text-on-surface">Mức độ ghi nhớ</h3>
          {overdue > 0 && (
            <span className="text-xs font-bold text-white bg-red-500 px-2 py-0.5 rounded-full">
              {overdue} đến hạn
            </span>
          )}
        </div>
        <button
          onClick={() => router.push('/home/student/flashcard')}
          className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
        >
          Chi tiết
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>chevron_right</span>
        </button>
      </div>

      {/* Horizontal bar chart */}
      <div className="space-y-2 mb-4">
        {levels.map((lvl) => {
          const c = LEVEL_COLORS[lvl.level] ?? LEVEL_COLORS[0];
          const pct = Math.max(Math.round((lvl.count / maxCount) * 100), lvl.count > 0 ? 4 : 0);

          return (
            <button
              key={lvl.level}
              onClick={() => router.push(`/home/student/flashcard/all`)}
              className="w-full flex items-center gap-2 group"
              title={`${lvl.label}: ${lvl.count} từ`}
            >
              {/* Label */}
              <div className={`w-14 text-right flex-shrink-0 ${c.text}`}>
                <div className="text-xs font-bold">{lvl.label}</div>
                <div className="text-[10px] opacity-60">{lvl.sub}</div>
              </div>

              {/* Bar */}
              <div className="flex-1 h-6 bg-surface-container rounded-lg overflow-hidden">
                <div
                  className={`h-full rounded-lg transition-all duration-500 group-hover:brightness-110 ${c.bar} ${
                    lvl.count === 0 ? 'opacity-20' : ''
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              {/* Count */}
              <div className={`w-7 text-right text-xs font-extrabold flex-shrink-0 ${c.text}`}>
                {lvl.count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Progress + link */}
      <div className="flex items-center justify-between pt-3 border-t border-outline-variant/10">
        <span className="text-xs text-on-surface-variant">
          {totalLearned}/{totalVocab} từ đã review · {masteryPct}% thành thạo
        </span>
        <button
          onClick={() => router.push('/home/student/flashcard')}
          className="text-xs font-bold text-primary hover:underline flex items-center gap-0.5"
        >
          Xem thư viện
          <span className="material-symbols-outlined" style={{ fontSize: 12 }}>chevron_right</span>
        </button>
      </div>
    </div>
  );
}

// ─── Upcoming Assignments ─────────────────────────────────────────────────────
function UpcomingAssignments({ data }: { data: DashboardData | null }) {
  if (!data) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-5 md:p-6 border border-outline-variant/10 space-y-3">
        <Skeleton className="h-5 w-36" />
        {[1,2,3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 md:p-6 border border-outline-variant/10">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-on-surface">Bài tập sắp tới</h3>
        <Link href="/home/student/assignments" className="text-xs font-semibold text-primary hover:underline">
          Xem tất cả
        </Link>
      </div>

      {data.upcomingAssignments.length === 0 ? (
        <div className="text-center py-8">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 block mb-2">assignment_turned_in</span>
          <p className="text-sm text-on-surface-variant">Bạn chưa có bài tập nào sắp tới nha.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.upcomingAssignments.map((a) => {
            const dl = formatDeadline(a.deadline);
            return (
              <div key={a.id}
                className="flex items-center gap-3 p-3 md:p-4 rounded-xl border border-outline-variant/10 hover:border-primary/20 transition-all">
                <div className={`w-11 h-11 md:w-12 md:h-12 rounded-xl flex flex-col items-center justify-center flex-shrink-0 font-bold text-center
                  ${dl.urgent ? "bg-error/10 text-error" : "bg-surface-container text-on-surface-variant"}`}>
                  {dl.urgent ? (
                    <span className="text-[10px] font-extrabold">Hnay</span>
                  ) : (
                    <>
                      <span className="text-[10px] leading-none">{dl.day}</span>
                      <span className="text-sm font-extrabold leading-none">{dl.date}</span>
                    </>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">{a.title}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5 truncate">
                    {a.class.name} · {a._count.questions} câu
                  </p>
                </div>

                <Link href={`/home/student/assignments/${a.id}`}
                  className={`text-xs font-bold px-3 py-2 rounded-xl flex-shrink-0 transition-all whitespace-nowrap
                    ${dl.urgent
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant/40 text-on-surface hover:bg-surface-container"}`}>
                  {dl.urgent ? "Làm ngay" : "Xem"}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const { data, error, refetch } = useDashboard();

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <span className="material-symbols-outlined text-4xl text-error block mb-2">error</span>
          <p className="text-on-surface-variant text-sm mb-4">{error}</p>
          <button onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-bold">
            Thử lại
          </button>
        </div>
      </div>
    );
  }

    return (
    <div className="study-dashboard space-y-4">
      <Greeting data={data}/>
      <LeaderboardSection data={data} onUpdated={refetch} />
      <div className="daily-actions"><DailyGoal data={data}/><TodayFocusCard data={data}/></div>
      <StatsRow data={data}/>
      <div className="grid gap-4 xl:grid-cols-2">
        <FlashcardSection/>
        <CalendarSection data={data} />
        <UpcomingAssignments data={data} />
      </div>
    </div>
  );
}
