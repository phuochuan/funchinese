import { useState, useRef } from 'react'
import { Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { demo, Expired, request, useStudent } from '../data'
import type { Rating, Word } from '../../shared/review'
import { Face, Study, useRound } from '../study'
import { Button, Progress, s } from '../ui'

export default function Cards() {
  return <Study title="Flashcard">{words => <Deck words={words}/>}</Study>
}

const ratings: [Rating,string][] = [['again','Chưa nhớ'],['hard','Khó'],['good','Đã nhớ'],['easy','Dễ']]
function Deck({words}: {words: Word[]}) {
  const student = useStudent()
  const client = useQueryClient()
  const {items, index, next} = useRound(() => words)
  const [shown,setShown] = useState(false)
  const [error,setError] = useState('')
  const saving = useRef(false)
  const [busy,setBusy] = useState(false)
  const word = items[index]
  if (!word) return <Text style={s.heading}>Đã xem hết {items.length} thẻ!</Text>

  async function rate(rating: Rating) {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      if (student !== demo) {
        await request('student/flashcard', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({vocabId:word.id, rating, firstAttempt:true}),
        })
        void client.invalidateQueries({queryKey:[student.id,'student/dashboard']})
        void client.invalidateQueries({queryKey:[student.id,'student/flashcard'],refetchType:'none'})
      }
      setShown(false)
      next()
    } catch (e) {
      if (e instanceof Expired) void client.refetchQueries({queryKey:[student.id,'student/flashcard']})
      setError('Chưa xác nhận được kết quả. Kiểm tra mạng trước khi tiếp tục.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return <>
    <Text style={s.label}>THẺ {index+1} / {items.length}</Text>
    <Progress percent={100 * index / items.length}/>
    <Face word={word} reveal={shown}/>
    {!!error && <Text style={s.body}>{error}</Text>}
    {!shown ? <Button title="Lật thẻ" onPress={() => setShown(true)}/> :
      <View style={{gap:8}}>{ratings.map(([rating,label]) =>
        <Button key={rating} disabled={busy} title={label} onPress={() => rate(rating)}/>)}</View>}
  </>
}
