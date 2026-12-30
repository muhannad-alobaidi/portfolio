import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { useLanguage } from '@/hooks/useLanguage'
import { useTheme } from '@/theme'

const COPY = {
  en: { title: 'This part is in the real app', body: 'The demo covers training, food and your day. Coaches, gyms, friends and the store need an account.', get: 'Get Temrinak', back: 'Back to the demo' },
  ar: { title: 'هذا القسم بالتطبيق الكامل', body: 'النسخة التجريبية بيها التمرين والأكل ويومك. المدربين والقاعات والأصدقاء والمتجر يحتاجون حساب.', get: 'نزّل تمرينك', back: 'ارجع للتجربة' },
  ku: { title: 'ئەم بەشە لە ئەپە تەواوەکەدایە', body: 'تاقیکردنەوەکە ڕاهێنان و خواردن و ڕۆژەکەت لەخۆدەگرێت.', get: 'تەمرینەک دابەزێنە', back: 'گەڕانەوە' },
} as const

export default function NotInDemo() {
  const { language } = useLanguage()
  const { colors } = useTheme()
  const copy = COPY[language as keyof typeof COPY] ?? COPY.en
  return (
    <View style={[styles.page, { backgroundColor: colors.background.dark }]}>
      <Text style={[styles.title, { color: colors.text.primary }]}>{copy.title}</Text>
      <Text style={[styles.body, { color: colors.text.secondary }]}>{copy.body}</Text>
      <Pressable accessibilityRole="link" onPress={() => window.open('https://temrinak.app', '_blank', 'noopener')} style={[styles.button, { backgroundColor: '#2F6FB3' }]}>
        <Text style={[styles.buttonText, { color: '#fff' }]}>{copy.get}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.button}>
        <Text style={[styles.buttonText, { color: colors.text.primary }]}>{copy.back}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 23, textAlign: 'center', marginBottom: 12 },
  button: { minHeight: 48, borderRadius: 24, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
})
