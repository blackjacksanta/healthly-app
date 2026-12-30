import { Link, router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { mobileApi } from '@/lib/api';
import { colors, radius } from '@/theme';

export default function ProfileTab() {
  const { user, signOut, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);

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
      'ข้อมูลทั้งหมดจะถูกลบออกจากระบบทันที และไม่สามารถกู้คืนได้',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบบัญชีถาวร',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
              router.replace('/login');
            } catch (err) {
              Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'ลบบัญชีไม่สำเร็จ');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>บัญชีผู้ใช้ PuenKhumKal</Text>
        <Text style={styles.name}>
          {user
            ? user.is_anonymous
              ? 'Guest Session'
              : (user.name ?? user.email ?? user.id)
            : 'ยังไม่ได้เข้าสู่ระบบ'}
        </Text>
        {user?.email ? <Text style={styles.muted}>{user.email}</Text> : null}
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
            <Pressable
              style={styles.rowBtn}
              onPress={() => signOut().then(() => router.replace('/login'))}
            >
              <Text style={styles.rowBtnText}>ออกจากระบบ</Text>
            </Pressable>
          </View>

          <View style={styles.dangerCard}>
            <Text style={styles.dangerTitle}>ลบบัญชีถาวร (App Store Guideline 5.1.1(v))</Text>
            <Text style={styles.dangerSub}>
              ลบข้อมูลโปรไฟล์ โหมดแผนการ และประวัติการฝึกทั้งหมดทันที
            </Text>
            <Pressable style={styles.deleteBtn} onPress={confirmDelete} disabled={deleting}>
              {deleting ? (
                <ActivityIndicator color={colors.card} size="small" />
              ) : (
                <Text style={styles.deleteBtnText}>ลบบัญชีและข้อมูลทั้งหมด</Text>
              )}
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
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 16, gap: 14 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  linkBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 11,
    alignItems: 'center',
  },
  linkBtnText: { color: colors.primaryFg, fontWeight: '600', fontSize: 14 },
  rowBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  rowBtnText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  dangerCard: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    gap: 8,
  },
  dangerTitle: { fontSize: 15, fontWeight: '700', color: colors.dangerText },
  dangerSub: { fontSize: 12, color: colors.dangerText },
  deleteBtn: {
    backgroundColor: colors.dangerSolid,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  deleteBtnText: { color: colors.card, fontWeight: '700', fontSize: 14 },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: colors.primaryFg, fontWeight: '700', fontSize: 15 },
});
