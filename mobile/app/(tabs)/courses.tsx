import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { demo, exampleCourses, origin, useResource, useStudent } from '../../data'
import { Button, Loading, Page, Progress, s } from '../../ui'

export default function Courses() {
  const student = useStudent()
  const [open, setOpen] = useState('')
  const {data, error, refetch, isRefetching} = useResource('courses', exampleCourses)
  return <Page title="Khóa học" refresh={refetch} busy={isRefetching}>
    {!data && <Loading error={error} retry={refetch}/>}
    {data?.courses.length === 0 && <Text style={s.body}>Bạn chưa có khóa học.</Text>}
    {data?.courses.map(course => <View key={course.id} style={s.card}>
      <Text style={s.label}>{course.hskLevel}</Text>
      <Text style={s.heading}>{course.title}</Text>
      <Progress percent={course.progressPct}/>
      <Text style={s.body}>Hoàn thành {course.completedLessons}/{course.totalLessons} bài</Text>
      <Button light title={open === course.id ? 'Thu gọn' : 'Xem chương trình'}
        onPress={() => setOpen(open === course.id ? '' : course.id)}/>
      {open === course.id && <>
        {course.chapters.map(ch => <View key={ch.id}>
          <Text style={s.heading}>{ch.title}</Text>
          {ch.lessons.map((lesson,i) => <Text key={lesson.id} style={s.body}>{i+1}. {lesson.title}</Text>)}
        </View>)}
        {student !== demo && <Button title="Học trên website ↗"
          onPress={() => Linking.openURL(origin + '/home/student/courses/' + encodeURIComponent(course.id))}/>}
      </>}
    </View>)}
  </Page>
}
