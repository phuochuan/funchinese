import { Text, View } from 'react-native'
import { router } from 'expo-router'
import { useDashboard } from '../../data'
import { Button, ink, Loading, mint, Page, Progress, s } from '../../ui'

export default function Home() {
  const {data, error, refetch, isRefetching} = useDashboard()
  return <Page title={data ? 'Chào ' + data.user.name + '!' : 'Hôm nay'} refresh={refetch} busy={isRefetching}>
    {!data ? <Loading error={error} retry={refetch}/> : <>
      <View style={[s.card,{backgroundColor: ink}]}>
        <Text style={[s.label,{color: mint}]}>MỤC TIÊU HÔM NAY</Text>
        <Text style={[s.title,{color:'white'}]}>{data.xpToday.earned} / {data.xpToday.goal} XP</Text>
        <Progress percent={100 * data.xpToday.earned / data.xpToday.goal}/>
        <Text style={[s.body,{color: mint}]}>Chuỗi học {data.user.streakDays} ngày</Text>
      </View>
      <View style={s.row}>
        <View style={[s.card,{flex:1, backgroundColor:'#FFE6B5'}]}>
          <Text style={s.title}>{data.stats.dueFlashcards}</Text><Text style={s.body}>Từ cần ôn</Text>
        </View>
        <View style={[s.card,{flex:1, backgroundColor:mint}]}>
          <Text style={s.title}>{data.stats.wordsLearned}</Text><Text style={s.body}>Từ đã học</Text>
        </View>
      </View>
      <Button title="Ôn flashcard  →" onPress={() => router.push('/cards')}/>
      <Button light title="Đến khóa học" onPress={() => router.navigate('/courses')}/>
    </>}
  </Page>
}
