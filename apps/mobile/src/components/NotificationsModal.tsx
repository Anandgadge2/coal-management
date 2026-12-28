import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CoalFlowPalette } from '../theme';

export interface NotificationItem {
  id: string;
  template_key?: string | null;
  title: string;
  summary: string;
  href?: string | null;
  state: 'unread' | 'read' | string;
  read_at?: string | null;
  created_at: string;
}

interface NotificationsModalProps {
  visible: boolean;
  items: NotificationItem[];
  loading: boolean;
  markingAll: boolean;
  theme: CoalFlowPalette;
  onClose: () => void;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenHref?: (href: string) => void;
}

function formatIst(iso?: string | null): string {
  if (!iso) return '';
  try {
    return `${new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })} IST`;
  } catch {
    return iso;
  }
}

function formatRelative(iso?: string | null): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatIst(iso).split(',')[0] ?? '';
}

function formatCategory(templateKey?: string | null): string | null {
  if (!templateKey) return null;
  return templateKey
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function NotificationsModal({
  visible,
  items,
  loading,
  markingAll,
  theme,
  onClose,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onOpenHref,
}: NotificationsModalProps) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const styles = useMemo(() => makeStyles(theme), [theme]);

  const unreadCount = useMemo(
    () => items.filter((n) => n.state === 'unread').length,
    [items],
  );

  const visibleItems = useMemo(
    () => (filter === 'unread' ? items.filter((n) => n.state === 'unread') : items),
    [items, filter],
  );

  const selectedItem = useMemo(
    () => (selectedId ? items.find((n) => n.id === selectedId) ?? null : null),
    [items, selectedId],
  );

  function handleClose() {
    setSelectedId(null);
    onClose();
  }

  function handleSelect(item: NotificationItem) {
    setSelectedId(item.id);
    if (item.state === 'unread') {
      onMarkRead(item.id);
    }
  }

  const canOpenTarget = Boolean(
    selectedItem?.href &&
      selectedItem.href.startsWith('/') &&
      onOpenHref,
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={() => {
        if (selectedId) setSelectedId(null);
        else handleClose();
      }}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTap}
          activeOpacity={1}
          onPress={handleClose}
        />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Handle bar */}
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            {selectedItem ? (
              <TouchableOpacity
                onPress={() => setSelectedId(null)}
                activeOpacity={0.75}
                style={styles.backBtn}
              >
                <Ionicons name="arrow-back" size={18} color={theme.primaryText} />
                <Text style={styles.backBtnText}>Back to list</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerTitleRow}>
                <View style={styles.headerIconBox}>
                  <Ionicons name="notifications" size={17} color={theme.primaryText} />
                </View>
                <View>
                  <Text style={styles.headerTitle}>Notifications</Text>
                  <Text style={styles.headerSub}>
                    {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.headerActions}>
              {!selectedItem && (
                <TouchableOpacity
                  onPress={onRefresh}
                  disabled={loading}
                  activeOpacity={0.75}
                  accessibilityLabel="Refresh notifications"
                  style={styles.iconBtn}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={theme.primaryText} />
                  ) : (
                    <Ionicons name="refresh" size={17} color={theme.inkSoft} />
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleClose}
                activeOpacity={0.75}
                accessibilityLabel="Close notifications"
                style={styles.iconBtn}
              >
                <Ionicons name="close" size={18} color={theme.inkSoft} />
              </TouchableOpacity>
            </View>
          </View>

          {selectedItem ? (
            /* =================== DETAIL VIEW =================== */
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.detailContent}
            >
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusPill,
                    selectedItem.state === 'unread'
                      ? { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }
                      : { backgroundColor: theme.successBg, borderColor: theme.successBorder },
                  ]}
                >
                  <Ionicons
                    name={selectedItem.state === 'unread' ? 'ellipse' : 'checkmark-circle'}
                    size={11}
                    color={selectedItem.state === 'unread' ? theme.warnText : theme.successText}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color:
                          selectedItem.state === 'unread'
                            ? theme.warnText
                            : theme.successText,
                      },
                    ]}
                  >
                    {selectedItem.state === 'unread' ? 'Unread' : 'Read'}
                  </Text>
                </View>

                {formatCategory(selectedItem.template_key) ? (
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText}>
                      {formatCategory(selectedItem.template_key)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.detailTitle}>{selectedItem.title}</Text>

              <View style={styles.metaList}>
                <View style={styles.metaRow}>
                  <Ionicons name="time-outline" size={14} color={theme.primaryText} />
                  <Text style={styles.metaText}>
                    Received: {formatIst(selectedItem.created_at)}
                  </Text>
                </View>
                {selectedItem.read_at ? (
                  <View style={styles.metaRow}>
                    <Ionicons name="checkmark-done-outline" size={14} color={theme.successText} />
                    <Text style={styles.metaText}>
                      Read: {formatIst(selectedItem.read_at)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.detailCard}>
                <Text style={styles.detailCardLabel}>Alert Details</Text>
                <Text style={styles.detailCardBody}>
                  {selectedItem.summary || 'No additional details provided for this alert.'}
                </Text>
              </View>

              {canOpenTarget && selectedItem.href ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    onOpenHref?.(selectedItem.href!);
                    handleClose();
                  }}
                  style={styles.primaryBtn}
                >
                  <Ionicons name="open-outline" size={17} color={theme.primaryOn} />
                  <Text style={styles.primaryBtnText}>Open Related Screen</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setSelectedId(null)}
                style={styles.secondaryBtn}
              >
                <Ionicons name="list-outline" size={16} color={theme.inkSoft} />
                <Text style={styles.secondaryBtnText}>All Notifications</Text>
              </TouchableOpacity>
            </ScrollView>
          ) : (
            /* =================== LIST VIEW =================== */
            <>
              <View style={styles.toolbar}>
                <View style={styles.filterGroup}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setFilter('all')}
                    style={[styles.filterBtn, filter === 'all' && styles.filterBtnActive]}
                  >
                    <Text
                      style={[
                        styles.filterBtnText,
                        filter === 'all' && styles.filterBtnTextActive,
                      ]}
                    >
                      All ({items.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setFilter('unread')}
                    style={[styles.filterBtn, filter === 'unread' && styles.filterBtnActive]}
                  >
                    <Text
                      style={[
                        styles.filterBtnText,
                        filter === 'unread' && styles.filterBtnTextActive,
                      ]}
                    >
                      Unread ({unreadCount})
                    </Text>
                  </TouchableOpacity>
                </View>

                {unreadCount > 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={markingAll}
                    onPress={onMarkAllRead}
                    style={styles.markAllBtn}
                  >
                    {markingAll ? (
                      <ActivityIndicator size="small" color={theme.primaryText} />
                    ) : (
                      <>
                        <Ionicons name="checkmark-done" size={14} color={theme.primaryText} />
                        <Text style={styles.markAllText}>Mark all</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>

              <ScrollView
                style={styles.body}
                contentContainerStyle={styles.listContent}
              >
                {loading && items.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text style={styles.emptySub}>Loading notifications…</Text>
                  </View>
                ) : visibleItems.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <View style={styles.emptyIconCircle}>
                      <Ionicons
                        name="notifications-off-outline"
                        size={26}
                        color={theme.primaryText}
                      />
                    </View>
                    <Text style={styles.emptyTitle}>
                      {filter === 'unread' ? 'No unread alerts' : 'No notifications yet'}
                    </Text>
                    <Text style={styles.emptySub}>
                      {filter === 'unread'
                        ? 'You have read all operational alerts.'
                        : 'Trip assignments, delays, and grievance updates will appear here.'}
                    </Text>
                  </View>
                ) : (
                  visibleItems.map((item) => {
                    const isUnread = item.state === 'unread';
                    return (
                      <TouchableOpacity
                        key={item.id}
                        activeOpacity={0.78}
                        onPress={() => handleSelect(item)}
                        style={[styles.card, isUnread && styles.cardUnread]}
                      >
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isUnread ? theme.primary : theme.mutedLight },
                          ]}
                        />
                        <View style={styles.cardBody}>
                          <View style={styles.cardTopRow}>
                            <Text
                              numberOfLines={1}
                              style={[styles.cardTitle, isUnread && styles.cardTitleUnread]}
                            >
                              {item.title}
                            </Text>
                            <Text style={styles.cardTime}>
                              {formatRelative(item.created_at)}
                            </Text>
                          </View>
                          <Text numberOfLines={2} style={styles.cardSummary}>
                            {item.summary}
                          </Text>
                          <View style={styles.cardFooter}>
                            <Text style={styles.cardHint}>Tap to view details</Text>
                            <Ionicons
                              name="chevron-forward"
                              size={14}
                              color={theme.mutedLight}
                            />
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(t: CoalFlowPalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.62)',
      justifyContent: 'flex-end',
    },
    backdropTap: {
      flex: 1,
    },
    sheet: {
      maxHeight: '84%',
      minHeight: '52%',
      backgroundColor: t.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
    },
    handleWrap: {
      alignItems: 'center',
      paddingTop: 10,
      paddingBottom: 4,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 99,
      backgroundColor: t.border,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.borderSoft,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    headerIconBox: {
      width: 34,
      height: 34,
      borderRadius: 9,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: t.ink,
      fontSize: 16,
      fontWeight: '800',
    },
    headerSub: {
      color: t.muted,
      fontSize: 12,
      marginTop: 1,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
      paddingRight: 10,
    },
    backBtnText: {
      color: t.primaryText,
      fontSize: 14,
      fontWeight: '700',
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.borderSoft,
      backgroundColor: t.canvas,
    },
    filterGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    filterBtn: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
    },
    filterBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primaryBorder,
    },
    filterBtnText: {
      color: t.muted,
      fontSize: 12,
      fontWeight: '700',
    },
    filterBtnTextActive: {
      color: t.primaryText,
    },
    markAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
    },
    markAllText: {
      color: t.primaryText,
      fontSize: 12,
      fontWeight: '700',
    },
    body: {
      flex: 1,
    },
    listContent: {
      padding: 14,
      gap: 10,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 13,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.canvas,
    },
    cardUnread: {
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginTop: 5,
    },
    cardBody: {
      flex: 1,
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    cardTitle: {
      flex: 1,
      color: t.inkSoft,
      fontSize: 14,
      fontWeight: '600',
    },
    cardTitleUnread: {
      color: t.ink,
      fontWeight: '800',
    },
    cardTime: {
      color: t.muted,
      fontSize: 11,
      fontWeight: '600',
    },
    cardSummary: {
      color: t.muted,
      fontSize: 12.5,
      lineHeight: 18,
      marginTop: 4,
    },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: t.borderSoft,
    },
    cardHint: {
      color: t.primaryText,
      fontSize: 11,
      fontWeight: '700',
    },
    detailContent: {
      padding: 16,
      gap: 14,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: t.radiusPill,
      borderWidth: 1,
    },
    statusPillText: {
      fontSize: 11,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    categoryPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: t.radiusPill,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    categoryPillText: {
      color: t.inkSoft,
      fontSize: 11,
      fontWeight: '700',
    },
    detailTitle: {
      color: t.ink,
      fontSize: 19,
      fontWeight: '800',
      lineHeight: 25,
    },
    metaList: {
      gap: 6,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    metaText: {
      color: t.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    detailCard: {
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.canvas,
      padding: 14,
      gap: 6,
    },
    detailCardLabel: {
      color: t.muted,
      fontSize: 11,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    detailCardBody: {
      color: t.inkSoft,
      fontSize: 14,
      lineHeight: 21,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: t.primary,
      borderRadius: t.radiusControl,
      paddingVertical: 13,
      paddingHorizontal: 16,
    },
    primaryBtnText: {
      color: t.primaryOn,
      fontSize: 14,
      fontWeight: '800',
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: t.radiusControl,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    secondaryBtnText: {
      color: t.inkSoft,
      fontSize: 13,
      fontWeight: '700',
    },
    emptyWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 42,
      paddingHorizontal: 20,
      gap: 8,
    },
    emptyIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      color: t.ink,
      fontSize: 15,
      fontWeight: '800',
    },
    emptySub: {
      color: t.muted,
      fontSize: 12.5,
      textAlign: 'center',
      lineHeight: 18,
    },
  });
}
