import { createContext, useContext } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Word } from '../shared/review'

export const origin = (process.env.EXPO_PUBLIC_API_URL || 'https://funchinese.io.vn').replace(/\/$/, '')
if (!origin.startsWith('https://')) throw new Error('API cần HTTPS')

export type Student = { id: string; email: string; role: string; passwordMustChange?: boolean }
export const Session = createContext<{ student: Student; logout: () => Promise<void> } | null>(null)
export const useStudent = () => useContext(Session)!.student
export const demo = { id: 'demo', email: 'Học thử', role: 'student' }
export class Expired extends Error {}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 18000)
  try {
    const response = await fetch(origin + '/api/' + path, {
      credentials: 'include', signal: controller.signal, ...init,
    })
    if (response.status === 401) throw new Expired('Phiên đã hết hạn')
    if (!response.ok) throw new Error('Không thể kết nối máy chủ')
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function session() {
  const result = await request<{ user?: Student; sessionInvalid?: boolean } | null>('auth/session')
  if (!result?.user?.id || result.sessionInvalid) return null
  return result.user
}

export async function login(email: string, password: string) {
  const { csrfToken } = await request<{ csrfToken: string }>('auth/csrf')
  const result = await request<{url: string}>('auth/callback/credentials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' },
    body: new URLSearchParams({ email: email.trim(), password, csrfToken, callbackUrl: origin }).toString(),
  })
  if (!result.url || result.url.includes('error=')) return null
  return session()
}

const sample = {
  user: { name: 'Minh Anh', xp: 620, streakDays: 7, levelInfo: { current: { name: 'Khởi đầu' } } },
  stats: { wordsLearned: 48, dueFlashcards: 6 },
  xpToday: { earned: 35, goal: 50 },
}
export const exampleCourses = { courses: [{
  id: 'basic', title: 'Tiếng Trung cơ bản', hskLevel: 'HSK1', progressPct: 25,
  completedLessons: 1, totalLessons: 4,
  chapters: [{id: '1', title: 'Giao tiếp', lessons: ['Chào hỏi','Gia đình','Bạn bè','Trường học'].map(title => ({ id: title, title }))}],
}] }
export const exampleWords: Word[] = [
  ['你好','nǐ hǎo','Xin chào'], ['谢谢','xièxie','Cảm ơn'], ['再见','zàijiàn','Tạm biệt'],
  ['朋友','péngyou','Bạn bè'], ['学校','xuéxiào','Trường học'], ['老师','lǎoshī','Giáo viên'],
].map(([hanzi,pinyin,meaningVi]) => ({ id: hanzi, hanzi, pinyin, meaningVi }))

export function useResource<T>(path: string, example: T) {
  const student = useStudent()
  return useQuery({
    queryKey: [student.id, path],
    queryFn: async ({signal}) => student === demo ? example : request<T>(path, {signal}),
  })
}
export const useDashboard = () => useResource('student/dashboard', sample)
