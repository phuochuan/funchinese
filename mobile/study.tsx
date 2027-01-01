import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import { exampleWords, useResource } from './data'
import { Button, Loading, Page, s } from './ui'
import type { Word } from '../shared/review'

export function Study({title, children}: {title: string; children: (words: Word[]) => ReactNode}) {
  const {data, error, refetch} = useResource('student/flashcard', {words: exampleWords})
  return <Page title={title}>
    {!data ? <Loading error={error} retry={refetch}/> : data.words.length ?
      children(data.words) : <Text style={s.body}>Chưa có từ để ôn trong lớp của bạn.</Text>}
    <Button light title="Về luyện tập" onPress={() => router.replace('/practice')}/>
  </Page>
}

export function Face({word, reveal}: {word: Word; reveal: boolean}) {
  return <View style={[s.card, {alignItems:'center', paddingVertical:40}]}>
    <Text style={[s.title,{fontSize:48, textAlign:'center'}]}>{word.hanzi}</Text>
    <Text style={s.body}>{word.pinyin}</Text>
    {reveal && <Text style={s.heading}>{word.meaningVi}</Text>}
  </View>
}

export function useRound<T>(make: () => T[]) {
  const [items] = useState(make)
  const [index, setIndex] = useState(0)
  return {items, index, next: () => setIndex(i => i + 1)}
}
