import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { AppText } from './AppText';
import { Card } from './Card';
import { useTheme } from '../../theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface EmptyStateProps {
  icon: IoniconName;
  title: string;
  description: string;
  footer?: ReactNode;
}

/** EmptyState — beautiful empty screens instead of blank pages (spec 24). */
export function EmptyState({ icon, title, description, footer }: EmptyStateProps) {
  const { theme } = useTheme();
  return (
    <View style={styles.wrapper}>
      <Card style={styles.card}>
        <View style={[styles.iconWrap, { backgroundColor: theme.colors.skeleton, borderRadius: theme.radii.xl }]}>
          <Ionicons name={icon} size={28} color={theme.colors.primary} />
        </View>
        <AppText variant="heading" center style={styles.title}>
          {title}
        </AppText>
        <AppText variant="caption" color="secondary" center>
          {description}
        </AppText>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, justifyContent: 'center', padding: 16 },
  card: { maxWidth: 520, width: '100%', alignSelf: 'center', alignItems: 'center' },
  iconWrap: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { marginBottom: 8 },
  footer: { marginTop: 16, alignSelf: 'stretch' },
});
