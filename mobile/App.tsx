import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiFetch, getStoredToken, signIn, signOut, storeToken, type Item, type Loan, type User } from './api';

const colors = { ink: '#0b1020', panel: '#14203a', panel2: '#192846', line: 'rgba(205,222,255,.15)', white: '#f7f9fc', muted: '#9eabc3', lime: '#d8ff58', red: '#ff7c8d', amber: '#ffbd66' };

function Button({ label, onPress, secondary = false }: { label: string; onPress: () => void; secondary?: boolean }) {
  return <Pressable onPress={onPress} style={[styles.button, secondary ? styles.buttonSecondary : styles.buttonPrimary]}><Text style={[styles.buttonText, secondary && styles.buttonSecondaryText]}>{label}</Text></Pressable>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [email, setEmail] = useState('student@borrowly.local');
  const [password, setPassword] = useState('Student123!');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    const [session, itemData, loanData] = await Promise.all([
      apiFetch<{ authenticated: boolean; user: User | null }>('/api/auth/session'),
      apiFetch<{ items: Item[] }>('/api/items'),
      apiFetch<{ loans: Loan[] }>('/api/loans')
    ]);
    if (!session.authenticated) throw new Error('Please sign in again.');
    setUser(session.user);
    setItems(itemData.items);
    setLoans(loanData.loans);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const token = await getStoredToken();
        if (!token) return;
        await loadData();
      } catch (err) { await storeToken(null); setError((err as Error).message); }
      finally { setLoading(false); }
    })();
  }, [loadData]);

  async function handleLogin() {
    setBusy(true); setError('');
    try { const data = await signIn(email, password); setUser(data.user); await loadData(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); setLoading(false); }
  }

  async function refresh() {
    setRefreshing(true);
    try { await loadData(); } catch (err) { setError((err as Error).message); }
    finally { setRefreshing(false); }
  }

  async function requestItem(item: Item) {
    setBusy(true); setError('');
    try {
      await apiFetch('/api/loans', { method: 'POST', body: JSON.stringify({ item_id: item.id, due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), notes: 'Requested from the Borrowly mobile app.' }) });
      Alert.alert('Request sent', `${item.name} is now waiting for desk approval.`);
      await loadData();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function returnLoan(loan: Loan) {
    setBusy(true); setError('');
    try { await apiFetch(`/api/loans/${loan.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'returned' }) }); await loadData(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function logout() { await signOut(); setUser(null); setItems([]); setLoans([]); }

  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator color={colors.lime} /><Text style={styles.muted}>Loading your shelf…</Text></SafeAreaView>;
  if (!user) return <SafeAreaView style={styles.safe}><View style={styles.login}><Text style={styles.kicker}>CAMPUS EQUIPMENT DESK</Text><Text style={styles.title}>Your shelf, <Text style={styles.lime}>opened up.</Text></Text><Text style={styles.muted}>Sign in to browse shared gear and keep every handoff clear.</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={colors.muted} style={styles.input} /><TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Password" placeholderTextColor={colors.muted} style={styles.input} /><Text style={styles.error}>{error}</Text><Button label={busy ? 'Opening…' : 'Open my shelf'} onPress={handleLogin} /></View></SafeAreaView>;

  const filtered = items.filter((item) => `${item.name} ${item.category} ${item.description} ${item.location}`.toLowerCase().includes(search.toLowerCase()));
  const activeLoans = loans.filter((loan) => ['pending', 'approved', 'borrowed'].includes(loan.status));
  return <SafeAreaView style={styles.safe}><View style={styles.header}><View><Text style={styles.kicker}>BORROWLY / MOBILE</Text><Text style={styles.headerTitle}>Hi, {user.name.split(' ')[0]}.</Text></View><Pressable onPress={logout}><Text style={styles.logout}>Sign out</Text></Pressable></View><View style={styles.stats}><View><Text style={styles.statValue}>{items.filter((item) => item.available).length}</Text><Text style={styles.muted}>available</Text></View><View><Text style={styles.statValue}>{activeLoans.length}</Text><Text style={styles.muted}>in motion</Text></View></View><TextInput value={search} onChangeText={setSearch} placeholder="Search the shared shelf" placeholderTextColor={colors.muted} style={styles.input} /><Text style={styles.sectionTitle}>Explore gear</Text>{error ? <Text style={styles.error}>{error}</Text> : null}<FlatList data={filtered} keyExtractor={(item) => String(item.id)} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.lime} />} contentContainerStyle={styles.list} renderItem={({ item }) => <View style={styles.card}><View style={styles.cardTop}><Text style={styles.category}>{item.category.toUpperCase()}</Text><Text style={[styles.availability, !item.available && styles.reserved]}>{item.available ? 'AVAILABLE' : 'RESERVED'}</Text></View><Text style={styles.itemName}>{item.name}</Text><Text style={styles.muted}>{item.description}</Text><Text style={styles.location}>{item.location} · {item.condition}</Text><Button label={item.available ? 'Request item' : 'Currently reserved'} onPress={() => requestItem(item)} secondary={!item.available} /></View>} ListEmptyComponent={<Text style={styles.muted}>No gear matches that search.</Text>} ListFooterComponent={<View><Text style={styles.sectionTitle}>My requests</Text>{loans.length === 0 ? <Text style={styles.muted}>Your shelf is clear.</Text> : loans.map((loan) => <View style={styles.loan} key={String(loan.id)}><View><Text style={styles.itemName}>{loan.item?.name || 'Removed item'}</Text><Text style={styles.muted}>{loan.status} · {loan.due_date || 'no due date'}</Text></View>{['approved', 'borrowed'].includes(loan.status) ? <Pressable onPress={() => returnLoan(loan)}><Text style={styles.returnText}>Return</Text></Pressable> : null}</View>)}</View>} /></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { backgroundColor: colors.ink, flex: 1, paddingHorizontal: 20 }, center: { alignItems: 'center', backgroundColor: colors.ink, flex: 1, gap: 10, justifyContent: 'center' }, login: { gap: 14, justifyContent: 'center', flex: 1 }, kicker: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.8 }, title: { color: colors.white, fontSize: 34, fontWeight: '800', letterSpacing: -1.4, lineHeight: 39 }, header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 16 }, headerTitle: { color: colors.white, fontSize: 25, fontWeight: '800', marginTop: 5 }, logout: { color: colors.lime, fontSize: 12, fontWeight: '800' }, lime: { color: colors.lime }, muted: { color: colors.muted, fontSize: 13, lineHeight: 20 }, error: { color: colors.red, fontSize: 12, minHeight: 18 }, input: { backgroundColor: colors.panel, borderColor: colors.line, borderRadius: 10, borderWidth: 1, color: colors.white, minHeight: 48, paddingHorizontal: 14 }, button: { alignItems: 'center', borderRadius: 9, minHeight: 44, justifyContent: 'center', marginTop: 12, paddingHorizontal: 16 }, buttonPrimary: { backgroundColor: colors.lime }, buttonSecondary: { backgroundColor: colors.panel2, borderColor: colors.line, borderWidth: 1 }, buttonText: { color: colors.ink, fontSize: 12, fontWeight: '800' }, buttonSecondaryText: { color: colors.white }, stats: { borderBottomColor: colors.line, borderBottomWidth: 1, borderTopColor: colors.line, borderTopWidth: 1, flexDirection: 'row', gap: 50, marginVertical: 22, paddingVertical: 14 }, statValue: { color: colors.white, fontSize: 25, fontWeight: '800' }, sectionTitle: { color: colors.white, fontSize: 18, fontWeight: '800', marginBottom: 10, marginTop: 24 }, list: { paddingBottom: 50 }, card: { backgroundColor: colors.panel, borderColor: colors.line, borderRadius: 14, borderWidth: 1, marginBottom: 12, padding: 16 }, cardTop: { flexDirection: 'row', justifyContent: 'space-between' }, category: { color: colors.lime, fontSize: 10, fontWeight: '800', letterSpacing: 1 }, availability: { color: colors.lime, fontSize: 10, fontWeight: '800' }, reserved: { color: colors.muted }, itemName: { color: colors.white, fontSize: 16, fontWeight: '800', marginBottom: 6, marginTop: 12 }, location: { color: colors.muted, fontSize: 11, marginTop: 10 }, loan: { alignItems: 'center', backgroundColor: colors.panel, borderColor: colors.line, borderRadius: 10, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, padding: 12 }, returnText: { color: colors.lime, fontSize: 12, fontWeight: '800' } });
