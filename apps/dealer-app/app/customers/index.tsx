import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react'
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, FlatList } from 'react-native'
import { useRouter } from 'expo-router'
import { MOCK_CUSTOMERS } from '../../src/constants/mockData'
import { formatDistanceToNow } from 'date-fns'
import { Ionicons } from '@expo/vector-icons'

import { COLORS } from "../../src/constants/theme";
const AVATAR_COLORS: Record<string, string> = {
  A: COLORS.primary, B: COLORS.primary, C: COLORS.primary, D: COLORS.primary, E: COLORS.primary,
  F: COLORS.brand, G: COLORS.brand, H: COLORS.brand, I: COLORS.brand, J: COLORS.brand,
  K: COLORS.success, L: COLORS.success, M: COLORS.success, N: COLORS.success, O: COLORS.success, P: COLORS.success,
  Q: COLORS.warning, R: COLORS.warning, S: COLORS.warning, T: COLORS.warning, U: COLORS.warning,
  V: COLORS.warning, W: COLORS.warning, X: COLORS.warning, Y: COLORS.warning, Z: COLORS.warning,
}

export default function CustomersScreen() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = () => {
    setRefreshing(true)
    setTimeout(() => setRefreshing(false), 600)
  }

  const filtered = MOCK_CUSTOMERS.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase()) ||
    c.email.toLowerCase().includes(query.toLowerCase())
  )

  const avatarColor = (name: string) => AVATAR_COLORS[name[0].toUpperCase()] || COLORS.textSecondary

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Customers</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => Alert.alert('New Customer', 'Create a customer from a completed buy or sell deal.')}
        >
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={COLORS.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search customers..."
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {/* Stats strip */}
      <View style={styles.statsStrip}>
        {[
          { label: 'TOTAL', value: `${MOCK_CUSTOMERS.length}`, color: 'white' },
          { label: 'REVENUE', value: `$${MOCK_CUSTOMERS.reduce((s, c) => s + c.total_spent, 0).toLocaleString()}`, color: COLORS.success },
          { label: 'FAVORITES', value: `${MOCK_CUSTOMERS.filter(c => c.is_favorite).length}`, color: COLORS.warning },
        ].map(s => (
          <View key={s.label} style={styles.statCell}>
            <Text style={styles.statLabel}>{s.label}</Text>
            <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
          </View>
        ))}
      </View>

      {/* Customer list */}
      <FlatList
        data={filtered}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        keyExtractor={(item: any) => item.id}
        renderItem={({ item }: any) => (
          <TouchableOpacity
            style={styles.customerCard}
            activeOpacity={0.8}
            onPress={() => Alert.alert(item.name, item.notes || 'No notes')}
          >
            {/* Avatar */}
            <View style={[styles.avatar, { backgroundColor: avatarColor(item.name) }]}>
              <Text style={styles.avatarText}>{item.initials}</Text>
            </View>

            {/* Info */}
            <View style={{ flex: 1, marginLeft: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.customerName}>{item.name}</Text>
                {item.is_favorite && <Ionicons name="star" size={14} color={COLORS.warning} />}
              </View>
              <Text style={styles.customerMeta}>
                Last seen {formatDistanceToNow(new Date(item.last_seen_at), { addSuffix: true })}
              </Text>
              <Text style={styles.customerStats}>
                {item.total_transactions} transactions · ${item.total_spent.toLocaleString()} total
              </Text>
            </View>

            {/* Chevron */}
            <Text style={{ color: COLORS.textMuted, fontSize: 20 }}>›</Text>
          </TouchableOpacity>
        )}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  backText: { color: 'white', fontSize: 28 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: 'white' },
  addBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  addBtnText: { color: 'white', fontSize: 22, fontWeight: '700', lineHeight: 26 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.surface, borderRadius: 12, marginHorizontal: 20,
    paddingHorizontal: 14, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, height: 46, color: 'white', fontSize: 15 },
  statsStrip: {
    flexDirection: 'row', marginHorizontal: 20, marginBottom: 16,
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: COLORS.border,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  statValue: { fontSize: 18, fontWeight: '700' },
  customerCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.surface, borderRadius: 16, marginHorizontal: 20,
    marginBottom: 10, padding: 14, borderWidth: 1, borderColor: COLORS.border,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: 'white', fontSize: 16, fontWeight: '700' },
  customerName: { color: 'white', fontWeight: '700', fontSize: 15 },
  customerMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  customerStats: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
})
