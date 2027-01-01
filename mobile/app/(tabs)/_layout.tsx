import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { green } from '../../ui'

export default function Navigation() {
  return <Tabs screenOptions={{headerShown: false, tabBarActiveTintColor: green, tabBarHideOnKeyboard: true}}>
    {[
      ['index','Trang chủ','家'], ['courses','Khóa học','书'],
      ['practice','Luyện tập','练'], ['profile','Cá nhân','我'],
    ].map(([name,title,glyph]) => <Tabs.Screen key={name} name={name} options={{
      title, tabBarIcon: ({color}) => <Text style={{fontSize: 21, color}}>{glyph}</Text>,
    }}/>)}
  </Tabs>
}
