import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { Button, Page, s } from '../../ui'
import { demo, useStudent } from '../../data'

export default function Practice() {
  const trial = useStudent() === demo
  return <Page title="Luyện tập">
    <View style={s.card}>
      <Text style={s.heading}>闪卡  ·  Flashcard</Text>
      <Text style={s.body}>{trial ? 'Lật thẻ để xem nghĩa. Kết quả học thử không được lưu.' : 'Tự đánh giá từng từ để cập nhật lịch ôn của bạn.'}</Text>
      <Button title="Ôn từ" onPress={() => router.push('/cards')}/>
    </View>
    <View style={s.card}>
      <Text style={s.heading}>小测  ·  Quiz nhanh</Text>
      <Text style={s.body}>Chọn nghĩa đúng cho tối đa 10 từ trong bộ thẻ. Không cộng XP.</Text>
      <Button light title="Làm quiz" onPress={() => router.push('/quiz')}/>
    </View>
  </Page>
}
