'use client';

import { apiPath } from "@/lib/app-url";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Target } from 'lucide-react';
import { VocabularySetMultiSelect } from '@/components/student/VocabularySetMultiSelect';
import {
  readVocabularySelection,
  serializeVocabularySelection,
  STUDENT_VOCABULARY_SET_STORAGE_KEY,
  type HskVocabularySet,
  type StudentVocabularySelection,
  vocabularySelectionLabel,
} from '@/lib/student-vocabulary-set';

type LevelAccess = {
  level: number;
  hskLevel: string;
  unlocked: boolean;
  wordCount: number;
};

type AccessData = {
  levels: LevelAccess[];
  defaultLevel: number;
  classCount: number;
  taughtLessonCount: number;
};

export default function PracticeSetup() {
  const router = useRouter();
  const [duration, setDuration] = useState(10);
  const [selection, setSelection] = useState<StudentVocabularySelection>(null);
  const [access, setAccess] = useState<AccessData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(apiPath('/api/practice/start'))
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Không tải được dữ liệu quiz');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setAccess(data);
        setSelection(readVocabularySelection(window.localStorage.getItem(STUDENT_VOCABULARY_SET_STORAGE_KEY)));
        setLoadingAccess(false);
      })
      .catch(() => {
        if (cancelled) return;
        setAccessError('Chúng mình chưa thể tải dữ liệu quiz. Bạn tải lại trang giúp chúng mình nhé.');
        setLoadingAccess(false);
      });
    return () => { cancelled = true; };
  }, []);

  const totalWordCount = access?.levels.reduce((sum, item) => sum + item.wordCount, 0) ?? 0;
  const selectedWordCount = selection
    ? access?.levels
        .filter((item) => selection.includes(item.hskLevel as HskVocabularySet))
        .reduce((sum, item) => sum + item.wordCount, 0) ?? 0
    : totalWordCount;
  const canStart = selectedWordCount > 0;

  const selectVocabularySet = (next: StudentVocabularySelection) => {
    setSelection(next);
    window.localStorage.setItem(STUDENT_VOCABULARY_SET_STORAGE_KEY, serializeVocabularySelection(next));
  };

  const startPractice = async () => {
    if (!canStart) return;
    setLoading(true);
    try {
      const res = await fetch(apiPath('/api/practice/start'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMinutes: duration, hskLevels: selection }),
      });
      const data = await res.json();

      if (res.ok && data.sessionId) {
        router.push(`/home/student/quiz/${data.sessionId}`);
      } else {
        alert(data.error ?? 'Không tạo được phiên luyện tập!');
      }
    } catch {
      alert('Có lỗi xảy ra, vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="quiz-setup pb-12">
      <div className="study-wrap">
        <div className="flex justify-between items-center gap-4 flex-wrap mb-5">
          <div>
            <h1 className="text-3xl font-bold text-on-surface">Quiz cá nhân hóa</h1>
            <p className="text-on-surface-variant">
              Luyện đúng các từ đã học trong lớp bạn đang theo học.
            </p>
          </div>

          <div className="bg-surface-container-lowest px-4 py-2 rounded-xl shadow-sm border border-outline-variant/20 flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            <div>
              <div className="text-sm font-medium text-on-surface">{vocabularySelectionLabel(selection)}</div>
              <div className="text-xs text-on-surface-variant">
                {selectedWordCount} từ đã mở
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-outline-variant/20">
              <h2 className="text-lg font-bold text-on-surface mb-6">Thiết lập buổi luyện tập</h2>

              <div className="mb-8">
                <VocabularySetMultiSelect
                  id="quiz-vocabulary-set"
                  label="Tập từ vựng muốn luyện"
                  value={selection}
                  onChange={selectVocabularySet}
                  options={(access?.levels ?? []).map((item) => ({
                    value: item.hskLevel as HskVocabularySet,
                    label: `HSK ${item.level}`,
                    count: item.wordCount,
                    disabled: !item.unlocked || item.wordCount === 0,
                  }))}
                  hint="Có thể chọn nhiều cấp HSK. Lựa chọn này được dùng chung với Flashcard."
                />

                {loadingAccess && (
                  <p className="text-sm text-on-surface-variant mt-3">Đang kiểm tra lớp học...</p>
                )}
                {accessError && (
                  <p className="text-sm text-error mt-3">{accessError}</p>
                )}
                {!loadingAccess && access && access.taughtLessonCount === 0 && (
                  <p className="text-sm text-on-surface-variant mt-3">
                    Chưa có bài học nào trong lớp được đánh dấu đã dạy, nên mình chưa có từ để luyện nha.
                  </p>
                )}
              </div>

              <div className="mb-8">
                <label className="block text-sm font-medium text-on-surface-variant mb-3">
                  Thời lượng buổi học
                </label>

                <div className="grid grid-cols-3 gap-4">
                  {[5, 10, 15].map((min) => (
                    <button
                      key={min}
                      aria-pressed={duration === min}
                      onClick={() => setDuration(min)}
                      className={`py-3 rounded-xl border font-bold text-2xl transition-all ${
                        duration === min
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'border-transparent bg-surface-container hover:bg-surface-container-high text-on-surface'
                      }`}
                    >
                      {min}<span className="block text-xs">phút</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={startPractice}
                disabled={loading || !canStart}
                className="w-full bg-primary hover:brightness-110 disabled:opacity-50 text-on-primary font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-3 transition"
              >
                {loading ? 'Đang chuẩn bị...' : canStart ? 'Bắt đầu luyện tập →' : 'Chưa có dữ liệu để luyện'}
              </button>
            </div>

          </div>
          <div className="lg:col-span-5">
            <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-outline-variant/20">
              <div className="text-center mb-6">

                <div className="inline-block rounded-3xl bg-primary/10 text-primary p-5 text-6xl mb-4 chinese-text">学</div>
                <div className="text-lg font-semibold text-on-surface">Theo tiến độ lớp</div>
                <p className="text-sm text-on-surface-variant mt-2">
                  Giáo viên đánh dấu bài đã dạy, hệ thống tự mở từ vựng và quiz tương ứng cho học sinh.
                </p>
              </div>
            <div className="text-center grid grid-cols-3 gap-2"><div className="rounded-xl p-2 bg-surface-container"><b className="text-xl text-primary">{selectedWordCount}</b><p className="text-xs">Từ đã mở</p></div>              <div className="bg-surface-container rounded-xl p-2">
                <div className="text-xl font-bold text-secondary">{access?.classCount ?? 0}</div>
                <div className="text-xs text-on-surface-variant">lớp đang theo học</div>
              </div>

              <div className="bg-surface-container rounded-xl p-2">
                <div className="text-xl font-bold text-primary">{access?.taughtLessonCount ?? 0}</div>
                <div className="text-xs text-on-surface-variant">bài đã mở từ vựng</div>
              </div>
            </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
