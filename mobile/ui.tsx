import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useContext, type ReactNode } from 'react'
import { Session, demo } from './data'

export const ink = '#142F35', green = '#076F5B', mint = '#D8F6DA'
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F7F0' },
  content: { padding: 22, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  label: { color: green, letterSpacing: 1.4, fontSize: 12, fontWeight: '800' },
  title: { color: ink, fontWeight: '800', fontSize: 30, letterSpacing: -0.8 },
  heading: { color: ink, fontSize: 20, fontWeight: '700' },
  body: { color: '#486060', fontSize: 16, lineHeight: 23 },
  card: { padding: 20, borderRadius: 24, backgroundColor: 'white', gap: 12 },
  row: { flexDirection: 'row', gap: 10 },
  button: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 16, alignItems: 'center' },
  input: { padding: 16, borderRadius: 16, backgroundColor: 'white', color: ink, fontSize: 17 },
})

export function Button({title, onPress, light, disabled}: {
  title: string; onPress: () => void; light?: boolean; disabled?: boolean
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed}) => [s.button, { backgroundColor: light ? mint : green, opacity: pressed || disabled ? 0.55 : 1 }]}>
    <Text style={{color: light ? ink : 'white', fontWeight: '700', fontSize: 16}}>{title}</Text>
  </Pressable>
}

export function Page({title, children, refresh, busy = false}: {
  title: string; children: ReactNode; refresh?: () => void; busy?: boolean
}) {
  const trial = useContext(Session)?.student === demo
  return <SafeAreaView style={s.page} edges={['top','left','right']}>
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={s.content}
      refreshControl={refresh ? <RefreshControl refreshing={busy} onRefresh={refresh}/> : undefined}>
      <Text style={s.label}>好  /  FUNCHINESE{trial ? '    •    HỌC THỬ' : ''}</Text>
      <Text style={s.title}>{title}</Text>
      {children}
    </ScrollView>
  </SafeAreaView>
}

export function Loading({error, retry}: {error: unknown; retry: () => void}) {
  return error ? <Button title="Không tải được, thử lại" onPress={retry}/> : <ActivityIndicator color={green}/>
}

export function Progress({percent}: {percent: number}) {
  return <View style={{backgroundColor: '#DEE8E3', borderRadius: 10}}>
    <View style={{borderRadius: 10, height: 9, backgroundColor: '#63C68C', width: `${Math.min(100, Math.max(0, percent))}%`}}/>
  </View>
}
