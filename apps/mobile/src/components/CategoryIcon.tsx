import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { getCategory } from '../constants/categories';
import { useTheme } from '../theme';

interface CategoryIconProps {
  categoryId: string;
  size?: number;
  tone?: 'primary' | 'danger' | 'success';
}

/** Rounded category badge — same visual language on Home, Activity and Budget. */
export function CategoryIcon({ categoryId, size = 40, tone = 'primary' }: CategoryIconProps) {
  const { theme } = useTheme();
  const category = getCategory(categoryId);
  const color =
    tone === 'danger' ? theme.colors.danger : tone === 'success' ? theme.colors.success : theme.colors.primary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.cardRaised,
      }}
    >
      <Ionicons name={category?.icon ?? 'ellipse-outline'} size={size * 0.5} color={color} />
    </View>
  );
}
