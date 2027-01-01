import { Stack } from 'expo-router'
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, AppState, Text, TextInput } from 'react-native'
import { demo, Expired, login, origin, Session, session, type Student } from '../data'
import { Button, Page, s } from '../ui'

async function signOut() {
  const response = await fetch(origin + '/api/auth/logout', {credentials: 'include'})
  if (!response.ok || await session()) throw new Error('Chưa đăng xuất')
}

export default function Root() {
  const [student, setStudent] = useState<Student | null>(null)
  const [busy, setBusy] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [client] = useState(() => new QueryClient({
    defaultOptions: {queries: {retry: false}},
    queryCache: new QueryCache({onError(error) {
      if (error instanceof Expired) reset()
    }}),
  }))

  function reset() {
    client.clear()
    setStudent(null)
    setEmail('')
    setPassword('')
  }

  async function enter(restore: boolean) {
    setBusy(true)
    setMessage('')
    try {
      const user = restore ? await session() : await login(email, password)
      if (!user) {
        if (!restore) setMessage('Kiểm tra lại email và mật khẩu.')
      } else if (user.role !== 'student' || user.passwordMustChange) {
        await signOut()
        setMessage(user.passwordMustChange ? 'Hãy đổi mật khẩu trên website trước.' : 'Ứng dụng dành cho học viên.')
      } else {
        setStudent(user)
      }
    } catch {
      setMessage('Chưa thể đăng nhập. Kiểm tra kết nối và thử lại.')
    } finally {
      setBusy(false)
      setPassword('')
    }
  }

  useEffect(() => { void enter(true) }, [])
  useEffect(() => {
    if (!student || student === demo) return
    let active = true
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') session().then(user => {
        if (active && (user?.id !== student.id || user.passwordMustChange || user.role !== 'student')) reset()
      }).catch(() => {})
    })
    return () => { active = false; sub.remove() }
  }, [student])

  async function logout() {
    try {
      if (student !== demo) await signOut()
      reset()
    } catch {
      Alert.alert('Chưa đăng xuất được', 'Kiểm tra mạng rồi thử lại.')
    }
  }

  if (!student) return <Page title="Chào bạn!">
    <Text style={s.body}>Đăng nhập để tiếp tục học tiếng Trung.</Text>
    {busy ? <ActivityIndicator/> : <>
      <TextInput style={s.input} placeholder="Email" placeholderTextColor="#617575" autoCapitalize="none" autoComplete="email"
        keyboardType="email-address" value={email} onChangeText={setEmail}/>
      <TextInput style={s.input} placeholder="Mật khẩu" placeholderTextColor="#617575" secureTextEntry autoComplete="current-password"
        value={password} onChangeText={setPassword}/>
      {!!message && <Text accessibilityRole="alert" style={s.body}>{message}</Text>}
      <Button title="Đăng nhập" disabled={!email.trim() || !password} onPress={() => enter(false)}/>
      <Button light title="Học thử không cần tài khoản" onPress={() => { setPassword(''); setMessage(''); setStudent(demo) }}/>
    </>}
  </Page>

  return <QueryClientProvider client={client}>
    <Session.Provider value={{student, logout}}>
      <Stack screenOptions={{headerShown: false}}/>
    </Session.Provider>
  </QueryClientProvider>
}
