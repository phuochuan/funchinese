export type Word = { id: string; hanzi: string; pinyin: string; meaningVi: string }
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export function shuffle<T>(items: T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function quiz(words: Word[]) {
  const pool = words.filter(w => w.hanzi && w.meaningVi.trim())
  return shuffle(pool).slice(0, 10).map(word => {
    const wrong = pool.filter(w => w.hanzi !== word.hanzi && w.meaningVi !== word.meaningVi)
    const choices = shuffle([...new Set(wrong.map(w => w.meaningVi))]).slice(0, 3)
    return { word, options: shuffle([...choices, word.meaningVi]) }
  }).filter(q => q.options.length > 1)
}
