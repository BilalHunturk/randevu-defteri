import { Text, View } from 'react-native';

import { tr } from '@/strings/tr';

export default function DayScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>{tr.today}</Text>
    </View>
  );
}
