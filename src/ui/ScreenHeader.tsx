import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

/** Geri düğmesi, ortada başlık ve isteğe bağlı sağ düğme (Kaydet gibi). */
export function ScreenHeader(props: {
  title: string;
  action?: { testID: string; label: string; disabled?: boolean; onPress(): void };
}) {
  const theme = useTheme();
  const { action } = props;
  return (
    <View style={styles.header}>
      <Pressable
        testID="screen-back"
        accessibilityRole="button"
        accessibilityLabel={tr.back}
        style={styles.side}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <Ionicons name="chevron-back" size={24} color={theme.accent} />
        <Text style={[styles.sideText, { color: theme.accent }]}>{tr.back}</Text>
      </Pressable>
      <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {props.title}
      </Text>
      {action ? (
        <Pressable
          testID={action.testID}
          accessibilityRole="button"
          disabled={action.disabled}
          style={[styles.side, styles.right, { opacity: action.disabled ? 0.4 : 1 }]}
          onPress={action.onPress}>
          <Text style={[styles.sideText, { color: theme.accent }]}>{action.label}</Text>
        </Pressable>
      ) : (
        <View style={styles.side} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, minHeight: 52 },
  side: { flexDirection: 'row', alignItems: 'center', minWidth: 88, minHeight: sizes.touch },
  right: { justifyContent: 'flex-end', paddingRight: 12 },
  sideText: { fontSize: 17, fontWeight: '600' },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700' },
});
