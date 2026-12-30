import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Payment } from '../types';
import { formatCurrency } from '../lib/format';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function RevenueChart({
  payments,
  currencySymbol = '₹',
}: {
  payments: Payment[];
  currencySymbol?: string;
}) {
  const bars = useMemo(() => {
    const now = new Date();
    const list: Array<{ key: string; label: string; total: number; isCurrent: boolean }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const total = payments
        .filter((p) => p.paidAt.slice(0, 7) === key)
        .reduce((sum, p) => sum + p.amount, 0);
      list.push({
        key,
        label: MONTH_LABELS[d.getMonth()],
        total,
        isCurrent: i === 0,
      });
    }
    return list;
  }, [payments]);

  const maxVal = Math.max(...bars.map((b) => b.total), 1000);

  return (
    <View style={styles.container}>
      <View style={styles.chartRow}>
        {bars.map((bar) => {
          const pct = Math.max(8, Math.round((bar.total / maxVal) * 100));
          return (
            <View key={bar.key} style={styles.barCol}>
              <Text style={[styles.barAmount, bar.isCurrent && { color: colors.accent }]}>
                {bar.total > 0 ? `${Math.round(bar.total / 1000)}k` : '—'}
              </Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      height: `${bar.total > 0 ? pct : 4}%`,
                      backgroundColor: bar.isCurrent ? colors.accent : colors.surfaceHighlight,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, bar.isCurrent && { color: colors.text }]}>
                {bar.label}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerText}>6-month fee collections</Text>
        <Text style={styles.footerValue}>
          Peak: {formatCurrency(maxVal, currencySymbol)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 132,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barAmount: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 6,
  },
  track: {
    flex: 1,
    width: '100%',
    maxWidth: 34,
    backgroundColor: colors.bgElevated,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
  },
  footer: {
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  footerValue: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
});
