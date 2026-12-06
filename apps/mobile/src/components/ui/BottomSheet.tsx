import { type ReactNode, useEffect, useMemo } from 'react';
import { Animated, Dimensions, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { useT } from '../../i18n';
import { AppText } from './AppText';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  testID?: string;
}

/**
 * BottomSheet — slide-up modal. Android back closes it first (Modal onRequestClose).
 * Expanded breakpoint (≥600dp): centred card instead of a bottom sheet.
 */
export function BottomSheet({ visible, onClose, title, children, testID }: BottomSheetProps) {
  const { theme, screen } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const screenHeight = Dimensions.get('window').height;
  const translateY = useMemo(() => new Animated.Value(screenHeight), [screenHeight]);
  const opacity = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (visible) {
      translateY.setValue(screenHeight);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, damping: 26, mass: 0.9, stiffness: 220, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, screenHeight, translateY, opacity]);

  const isWide = screen.isTablet;

  return (
    <Modal transparent visible={visible} onRequestClose={onClose} animationType="fade" statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View style={[styles.backdrop, { opacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('cancel')} />
        </Animated.View>
        <Animated.View
          testID={testID}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.card,
              paddingBottom: insets.bottom + 20,
              transform: [{ translateY }],
            },
            isWide
              ? { borderRadius: 24, width: 520, maxWidth: '92%', alignSelf: 'center', marginTop: 'auto', marginBottom: 24 }
              : { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.borderStrong },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: theme.colors.borderStrong }]} />
          {title ? (
            <AppText variant="heading" style={styles.title}>
              {title}
            </AppText>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(3,2,1,0.6)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    maxHeight: '88%',
  },
  grabber: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 14 },
  title: { marginBottom: 12 },
});
