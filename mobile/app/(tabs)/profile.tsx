import { useContext, useState } from 'react'
import { Text, View } from 'react-native'
import { Session, demo, useDashboard } from '../../data'
import { Button, Loading, Page, s } from '../../ui'

export default function Profile() {
  const {student, logout} = useContext(Session)!
  const {data, error, refetch} = useDashboard()
  const [busy,setBusy] = useState(false)
  return <Page title="Cá nhân">
    {data ? <View style={s.card}>
      <Text style={s.heading}>{data.user.name}</Text>
      <Text style={s.body}>{student.email}</Text>
      <Text style={s.body}>{data.user.levelInfo.current.name} · {data.user.xp} XP</Text>
    </View> : <Loading error={error} retry={refetch}/>}
    <Button title={student === demo ? 'Thoát học thử' : 'Đăng xuất'} disabled={busy}
      onPress={async () => { setBusy(true); await logout(); setBusy(false) }}/>
  </Page>
}
