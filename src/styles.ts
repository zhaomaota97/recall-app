import { StyleSheet, Platform } from 'react-native';

export const THEME = {
  bg: '#FFFFFF',
  textMain: '#1A1A1A',
  textSub: '#808080',
  textLight: '#CCCCCC',
  accent: '#8C4A4A',
  border: '#F0F0F0',
};

export const s = StyleSheet.create({
  // Auth
  authWrap: { flex: 1, justifyContent: 'center', paddingHorizontal: 48 },
  authHeader: { marginBottom: 64, alignItems: 'flex-start' },
  authTitle: { fontSize: 40, fontWeight: '300', color: THEME.textMain, letterSpacing: 2, marginBottom: 16, fontFamily: Platform.OS === 'ios' ? 'Palatino' : 'serif' },
  authSub: { fontSize: 15, color: THEME.textSub, letterSpacing: 2 },
  authForm: { gap: 24, marginBottom: 48 },
  inputLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: THEME.textLight, paddingVertical: 12, fontSize: 16, color: THEME.textMain, letterSpacing: 1 },
  errWrap: { height: 20, justifyContent: 'center' },
  errText: { fontSize: 13, color: THEME.accent },
  authActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: THEME.textMain, paddingVertical: 14, width: '100%', alignItems: 'center', borderRadius: 0 },
  btnPrimaryText: { color: THEME.bg, fontSize: 15, letterSpacing: 4, fontWeight: '400' },
  btnToggle: { marginTop: 24, alignSelf: 'center', paddingVertical: 8 },
  btnToggleText: { color: THEME.textSub, fontSize: 13, letterSpacing: 1, textDecorationLine: 'underline' },

  // Paste
  pasteBody: { flex: 1, paddingHorizontal: 32, paddingTop: 40 },
  textarea: { flex: 1, fontSize: 18, color: THEME.textMain, lineHeight: 32, letterSpacing: 1 },
  pasteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 24 },
  statusText: { fontSize: 13, color: THEME.textSub, fontStyle: 'italic' },
  btnTextOnly: { paddingVertical: 10, paddingHorizontal: 16 },
  btnTextOnlyLabel: { color: THEME.textMain, fontSize: 16, letterSpacing: 4, fontWeight: '500' },

  // List
  searchWrap: { paddingHorizontal: 32, paddingTop: 20, paddingBottom: 10 },
  searchInput: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: THEME.border, paddingVertical: 12, fontSize: 15, color: THEME.textMain, letterSpacing: 1 },
  clearBtn: { position: 'absolute', right: 32, top: 22 },
  clearBtnText: { fontSize: 20, color: THEME.textLight, fontWeight: '300' },
  listContainer: { paddingHorizontal: 32, paddingBottom: 40 },
  emptyText: { textAlign: 'center', color: THEME.textLight, marginTop: 80, letterSpacing: 2, fontSize: 15 },

  listItem: { paddingVertical: 28, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: THEME.border },
  cardPending: { opacity: 0.5 },
  listMeta: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  listType: { fontSize: 12, color: THEME.accent, letterSpacing: 2 },
  listDate: { fontSize: 12, color: THEME.textLight, letterSpacing: 1 },
  deleteBtnText: { fontSize: 12, color: THEME.textLight, letterSpacing: 2 },
  listTitle: { fontSize: 20, color: THEME.textMain, fontWeight: '400', marginBottom: 10, letterSpacing: 0.5 },
  listSummary: { fontSize: 15, color: THEME.textSub, lineHeight: 24 },
  pendingStatusText: { fontSize: 13, color: THEME.textSub, marginBottom: 8, fontStyle: 'italic' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: THEME.bg, width: '75%', paddingTop: 32, paddingBottom: 20, borderRadius: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 5 },
  modalTitle: { fontSize: 16, color: THEME.textMain, fontWeight: '400', letterSpacing: 2, marginBottom: 12, textAlign: 'center' },
  modalSub: { fontSize: 13, color: THEME.textSub, letterSpacing: 1, marginBottom: 32, textAlign: 'center' },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: THEME.border, paddingTop: 16 },
  modalBtnCancel: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  modalBtnCancelText: { fontSize: 14, color: THEME.textSub, letterSpacing: 2 },
  modalBtnConfirm: { flex: 1, alignItems: 'center', paddingVertical: 8, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: THEME.border },
  modalBtnConfirmText: { fontSize: 14, color: THEME.accent, letterSpacing: 2 },

  // Detail
  detailHeader: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  backBtn: { alignSelf: 'flex-start' },
  backBtnText: { fontSize: 15, color: THEME.textSub, letterSpacing: 2 },
  detailBody: { paddingHorizontal: 32, paddingBottom: 80 },
  detailMeta: { flexDirection: 'row', gap: 16, marginTop: 20, marginBottom: 24 },
  detailType: { fontSize: 13, color: THEME.accent, letterSpacing: 2 },
  detailDate: { fontSize: 13, color: THEME.textLight, letterSpacing: 1 },
  detailTitle: { fontSize: 28, color: THEME.textMain, fontWeight: '300', lineHeight: 40, letterSpacing: 1, marginBottom: 32 },
  detailSummary: { fontSize: 16, color: THEME.textMain, lineHeight: 30, letterSpacing: 1 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: THEME.border, marginVertical: 40 },
  detailSection: { marginBottom: 40 },
  kwContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  kwText: { fontSize: 14, color: THEME.textSub, letterSpacing: 1 },
  extraRow: { flexDirection: 'row', paddingVertical: 12 },
  extraKey: { width: '30%', fontSize: 14, color: THEME.textLight, letterSpacing: 1 },
  extraVal: { flex: 1, fontSize: 14, color: THEME.textMain, lineHeight: 22 },
  sectionLabel: { fontSize: 12, color: THEME.textLight, letterSpacing: 4, marginBottom: 16 },
  rawText: { fontSize: 15, color: THEME.textSub, lineHeight: 28, letterSpacing: 0.5 },

  // Me
  meBody: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 100 },
  meTitle: { fontSize: 24, color: THEME.textMain, letterSpacing: 8, marginBottom: 16, fontWeight: '300' },
  meEmail: { fontSize: 14, color: THEME.textSub, letterSpacing: 1, marginBottom: 60 },
  btnLogout: { borderBottomWidth: 1, borderBottomColor: THEME.textMain, paddingBottom: 4 },
  btnLogoutText: { fontSize: 14, color: THEME.textMain, letterSpacing: 4 },

  // Nav
  nav: { flexDirection: 'row', backgroundColor: THEME.bg, paddingTop: 16 },
  navBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 40 },
  navText: { fontSize: 13, color: THEME.textLight, letterSpacing: 2 },
  navTextActive: { color: THEME.textMain, fontWeight: '500' },
  navDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: THEME.accent, marginTop: 6 },
  pendingBadge: { position: 'absolute', top: -6, right: -16, backgroundColor: THEME.accent, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pendingBadgeText: { color: THEME.bg, fontSize: 10, fontWeight: 'bold' },

  // Toast
  toast: { position: 'absolute', bottom: 100, alignSelf: 'center', backgroundColor: 'rgba(26,26,26,0.92)', paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14, minWidth: 160, maxWidth: 280, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 8 },
  toastErr: { backgroundColor: 'rgba(140,74,74,0.92)' },
  toastText: { color: THEME.bg, fontSize: 14, letterSpacing: 0.5, textAlign: 'center' },
});
