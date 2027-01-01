import { useState } from 'react'
import { Text } from 'react-native'
import { quiz, type Word } from '../../shared/review'
import { Face, Study, useRound } from '../study'
import { Button, s } from '../ui'

export default function Quiz() {
  return <Study title="Quiz nhanh">{words => <Round words={words}/>}</Study>
}

function Round({words}: {words: Word[]}) {
  const {items, index, next} = useRound(() => quiz(words))
  const [answer,setAnswer] = useState('')
  const [score,setScore] = useState(0)
  const q = items[index]
  if (!items.length) return <Text style={s.body}>Cần ít nhất hai từ có nghĩa khác nhau.</Text>
  if (!q) return <Text style={s.heading}>Bạn trả lời đúng {score}/{items.length} câu.</Text>
  const correct = answer === q.word.meaningVi
  return <>
    <Text style={s.label}>CHỌN NGHĨA ĐÚNG  ·  {index+1}/{items.length}</Text>
    <Face word={q.word} reveal={false}/>
    {answer ? <>
      <Text style={s.heading}>{correct ? 'Chính xác!' : 'Đáp án đúng là ' + q.word.meaningVi}</Text>
      <Button title={index+1 === items.length ? 'Xem điểm' : 'Câu tiếp theo'} onPress={() => {
        if (correct) setScore(score+1)
        setAnswer('')
        next()
      }}/>
    </> : q.options.map(option => <Button key={option} title={option} onPress={() => setAnswer(option)}/>)}
  </>
}
