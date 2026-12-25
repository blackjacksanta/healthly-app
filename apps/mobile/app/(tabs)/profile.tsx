import { Link, router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { mobileApi } from '@/lib/api';

export default function ProfileTab() {
  const { user, signOut, deleteAccount } = useAuth();

  async function handleExport() {
    try {
      const payload = await mobileApi.exportUserData();
      Alert.alert(
        'PDPA Data Export',
        `ดึงข้อมูลสำเร็จ:\n- โหมดแผนการ: ${payload.plan_modes.length}\n- Daily Logs: ${payload.daily_logs.length}\n- Consents: ${payload.consents.length}`,
      );
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'Export ข้อมูลไม่สำเร็จ');
    }
  }

  function confirmDelete() {
    Alert.alert(
      'ยืนยันการลบบัญชีถาวร',
      'ข้อมูลทั้งหมดจะถูกลบออกจากระบบทันที (Cascade) และไม่สามารถกู้คืนได้',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบบัญชีถาวร',
          style: 'destructive',
          onPress: async () => {
            await deleteAccount();
            router.replace('/login');
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>บัญชีผู้ใช้</Text>
        <Text style={styles.name}>
          {user
            ? user.is_anonymous
              ? 'Guest Session'
              : (user.name ?? user.email ?? user.id)
            : 'ยังไม่ได้เข้าสู่ระบบ'}
        </Text>
        {user?.is_anonymous ? (
          <Link href="/login" asChild>
            <Pressable style={styles.linkBtn}>
              <Text style={styles.linkBtnText}>ผูกบัญชี Apple / Google</Text>
            </Pressable>
          </Link>
        ) : null}
      </View>

      {user ? (
        <>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>PDPA &amp; ความเป็นส่วนตัว</Text>
            <Pressable style={styles.rowBtn} onPress={handleExport}>
              <Text style={styles.rowBtnText}>ส่งออกข้อมูลส่วนตัว (JSON Export)</Text>
            </Pressable>
            <Pressable style={styles.rowBtn} onPress={() => signOut().then(() => router.replace('/login'))}>
              <Text style={styles.rowBtnText}>ออกจากระบบ</Text>
            </Pressable>
          </View>

          <View style={styles.dangerCard}>
            <Text style={styles.dangerTitle}>ลบบัญชีถาวร (App Store Guideline 5.1.1(v))</Text>
            <Text style={styles.dangerSub}>
              ลบข้อมูลโปรไฟล์ โหมดแผนการ และประวัติการฝึกทั้งหมดทันที
            </Text>
            <Pressable style={styles.deleteBtn} onPress={confirmDelete}>
              <Text style={styles.deleteBtnText}>ลบบัญชีและข้อมูลทั้งหมด</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Link href="/login" asChild>
          <Pressable style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>เข้าสู่ระบบ</Text>
          </Pressable>
        </Link>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  name: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  linkBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  linkBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
  rowBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowBtnText: { color: '#0f172a', fontWeight: '600', fontSize: 14 },
  dangerCard: {
    backgroundColor: '#fff1f2',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#fecdd3',
    gap: 8,
  },
  dangerTitle: { fontSize: 15, fontWeight: '700', color: '#9f1239' },
  dangerSub: { fontSize: 12, color: '#be123c' },
  deleteBtn: {
    backgroundColor: '#e11d48',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  deleteBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  primaryBtn: {
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
});
