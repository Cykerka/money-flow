import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ComponentProps, ReactNode } from 'react';

import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Chip } from '../../src/components/ui/Chip';
import { AssistantTemplateSheet, type TemplateSpec } from '../../src/components/AssistantTemplateSheet';
import { categoryName } from '../../src/constants/categories';
import { useT, useI18nStore } from '../../src/i18n';
import type { TranslationKey } from '../../src/i18n/locales/en';
import { useDataStore } from '../../src/store/data';
import { useSettingsStore } from '../../src/store/settings';
import { useTheme } from '../../src/theme';
import {
  answerFreeText,
  answerIntent,
  type AssistantArgs,
  type AssistantContext,
  type AssistantIntent,
  type AssistantProposal,
} from '../../src/utils/assistant';
import { formatMoney } from '../../src/utils/format';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TemplateDef {
  key: TranslationKey;
  intent: AssistantIntent;
  icon: IoniconName;
  needsCategory?: boolean;
  needsGoal?: boolean;
  needsAmount?: boolean;
}

const TEMPLATE_DEFS: TemplateDef[] = [
  { key: 'tplSts', intent: 'sts', icon: 'wallet-outline' },
  { key: 'tplSpent', intent: 'spent', icon: 'bar-chart-outline' },
  { key: 'tplTop', intent: 'top', icon: 'flame-outline' },
  { key: 'tplCatLeft', intent: 'catLeft', icon: 'pie-chart-outline', needsCategory: true },
  { key: 'tplGoalWhen', intent: 'goalWhen', icon: 'flag-outline', needsGoal: true },
  { key: 'tplGoalsProg', intent: 'goals', icon: 'stats-chart-outline' },
  { key: 'tplSet', intent: 'set', icon: 'options-outline', needsCategory: true, needsAmount: true },
  { key: 'tplReduce', intent: 'reduce', icon: 'remove-circle-outline', needsCategory: true, needsAmount: true },
  { key: 'tplAfford', intent: 'afford', icon: 'cart-outline', needsAmount: true },
  { key: 'tplSubs', intent: 'subs', icon: 'repeat-outline', needsAmount: true },
  { key: 'tplWhatIf', intent: 'whatIf', icon: 'trending-up-outline', needsAmount: true },
  { key: 'tplIncome', intent: 'income', icon: 'cash-outline', needsAmount: true },
  { key: 'tplHelp', intent: 'help', icon: 'help-circle-outline' },
];

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposal?: AssistantProposal;
  resolution?: 'applied' | 'cancelled';
}

/**
 * Assistant — a real, local, deterministic chat. Templates and free text both
 * run through the same engine used by the screens, so every answer is a fact
 * about the current plan. Limit changes are proposals: nothing is written
 * until the user presses Apply.
 */
export default function AssistantScreen() {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const profile = useDataStore((s) => s.profile);
  const transactions = useDataStore((s) => s.transactions);
  const goals = useDataStore((s) => s.goals);
  const budgets = useDataStore((s) => s.budgets);
  const bills = useDataStore((s) => s.bills);
  const setBudget = useDataStore((s) => s.setBudget);
  const removeBudget = useDataStore((s) => s.removeBudget);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: 'greeting', role: 'assistant', text: t('assistantGreeting') },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<TemplateSpec | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const idRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'greeting'
        ? [{ ...prev[0], text: t('assistantGreeting') }]
        : prev,
    );
  }, [locale, t]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const nextId = () => {
    idRef.current += 1;
    return `m-${Date.now().toString(36)}-${idRef.current}`;
  };

  const context = (): AssistantContext => ({
    profile,
    transactions,
    goals,
    budgets,
    bills,
    currency,
    locale,
    t,
  });

  const append = (message: ChatMessage) => setMessages((prev) => [...prev, message]);

  const ask = (userText: string, compute: () => { text: string; proposal?: AssistantProposal }) => {
    append({ id: nextId(), role: 'user', text: userText });
    setTyping(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const reply = compute();
      append({
        id: nextId(),
        role: 'assistant',
        text: reply.text,
        proposal: reply.proposal,
      });
      setTyping(false);
      timerRef.current = null;
    }, 420);
  };

  const argsSummary = (args: AssistantArgs): string => {
    const parts: string[] = [];
    if (args.categoryId) parts.push(categoryName(args.categoryId, locale));
    if (args.goalId) parts.push(goals.find((goal) => goal.id === args.goalId)?.name ?? '');
    if (args.amountCents) parts.push(formatMoney(args.amountCents, currency, locale));
    return parts.filter(Boolean).join(' · ');
  };

  const runTemplate = (def: TemplateSpec, args: AssistantArgs) => {
    const summary = argsSummary(args);
    ask(summary ? `${def.label} — ${summary}` : def.label, () =>
      answerIntent(def.intent, args, context()),
    );
  };

  const onTemplate = (def: TemplateDef) => {
    const label = t(def.key);
    if (!def.needsCategory && !def.needsGoal && !def.needsAmount) {
      runTemplate({ intent: def.intent, label }, {});
      return;
    }
    setActiveTemplate({
      intent: def.intent,
      label,
      needsCategory: def.needsCategory,
      needsGoal: def.needsGoal,
      needsAmount: def.needsAmount,
    });
  };

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    ask(text, () => answerFreeText(text, context()));
  };

  const applyProposal = (message: ChatMessage) => {
    if (!message.proposal) return;
    if (message.proposal.newLimitCents === null) {
      removeBudget(message.proposal.categoryId);
    } else {
      setBudget(message.proposal.categoryId, message.proposal.newLimitCents);
    }
    setMessages((prev) => [
      ...prev.map((item) =>
        item.id === message.id ? { ...item, resolution: 'applied' as const } : item,
      ),
      { id: nextId(), role: 'assistant', text: t('assistantApplied') },
    ]);
  };

  const rejectProposal = (message: ChatMessage) => {
    setMessages((prev) => [
      ...prev.map((item) =>
        item.id === message.id ? { ...item, resolution: 'cancelled' as const } : item,
      ),
      { id: nextId(), role: 'assistant', text: t('assistantRejected') },
    ]);
  };

  const moneyOrDash = (cents: number | null) =>
    cents === null ? '—' : formatMoney(cents, currency, locale);

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="title">{t('assistantTitle')}</AppText>
            <AppText variant="caption" color="secondary">
              {t('assistantHint')}
            </AppText>
          </View>
          <View style={[styles.botIcon, { backgroundColor: theme.colors.cardRaised }]}>
            <Ionicons name="sparkles" size={20} color={theme.colors.primary} />
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((message) => (
            <FadeInRow
              key={message.id}
              style={[
                styles.bubbleWrap,
                message.role === 'user' ? styles.bubbleWrapUser : styles.bubbleWrapAssistant,
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  message.role === 'user'
                    ? { backgroundColor: 'rgba(242,193,78,0.14)', borderColor: 'rgba(242,193,78,0.35)' }
                    : { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                ]}
              >
                <AppText variant="body">{message.text}</AppText>
                {message.proposal ? (
                  <View style={[styles.proposal, { borderColor: theme.colors.borderStrong }]}>
                    <AppText variant="label" color="primary">
                      {message.proposal.title}
                    </AppText>
                    <View style={styles.proposalRow}>
                      <AppText variant="caption" color="secondary">
                        {t('assistantProposalBefore')}
                      </AppText>
                      <AppText variant="body" style={styles.proposalValues} numberOfLines={1} adjustsFontSizeToFit>
                        {moneyOrDash(message.proposal.beforeSts)} → {moneyOrDash(message.proposal.afterSts)}
                      </AppText>
                    </View>
                    {message.resolution ? (
                      <Chip
                        label={
                          message.resolution === 'applied'
                            ? t('assistantProposalDone')
                            : t('assistantProposalCancelled')
                        }
                        tone={message.resolution === 'applied' ? 'success' : 'neutral'}
                      />
                    ) : (
                      <View style={styles.proposalActions}>
                        <Button
                          label={t('assistantProposalApply')}
                          onPress={() => applyProposal(message)}
                          style={styles.proposalButton}
                        />
                        <Button
                          label={t('assistantProposalCancel')}
                          variant="ghost"
                          onPress={() => rejectProposal(message)}
                          style={styles.proposalButton}
                        />
                      </View>
                    )}
                  </View>
                ) : null}
              </View>
            </FadeInRow>
          ))}

          {typing ? (
            <View style={[styles.bubbleWrap, styles.bubbleWrapAssistant]}>
              <View style={[styles.bubble, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <View style={styles.typingRow}>
                  <TypingDots color={theme.colors.primary} />
                  <AppText variant="caption" color="secondary">
                    {t('assistantTyping')}
                  </AppText>
                </View>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.templatesBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.templatesContent}
            keyboardShouldPersistTaps="handled"
          >
            {TEMPLATE_DEFS.map((def) => (
              <Pressable
                key={def.key}
                onPress={() => onTemplate(def)}
                accessibilityRole="button"
                accessibilityLabel={t(def.key)}
                style={({ pressed }) => [
                  styles.templateChip,
                  {
                    borderColor: theme.colors.border,
                    backgroundColor: pressed ? theme.colors.cardRaised : theme.colors.card,
                  },
                ]}
                testID={`tpl-${def.key}`}
              >
                <Ionicons name={def.icon} size={15} color={theme.colors.primary} />
                <AppText variant="caption" style={styles.templateLabel} numberOfLines={1}>
                  {t(def.key)}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.inputBar, { borderTopColor: theme.colors.border, backgroundColor: theme.colors.card }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('assistantPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            style={[
              styles.input,
              {
                color: theme.colors.text,
                backgroundColor: theme.colors.cardRaised,
                borderColor: theme.colors.border,
              },
            ]}
            multiline
            maxLength={220}
            onSubmitEditing={send}
            returnKeyType="send"
            blurOnSubmit={false}
          />
          <Pressable
            onPress={send}
            disabled={!input.trim()}
            accessibilityRole="button"
            accessibilityLabel={t('assistantSend')}
            style={({ pressed }) => [
              styles.sendButton,
              {
                backgroundColor: theme.colors.primary,
                opacity: !input.trim() ? 0.4 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="send" size={18} color={theme.colors.primaryText} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <AssistantTemplateSheet
        template={activeTemplate}
        onClose={() => setActiveTemplate(null)}
        onSubmit={(args) => {
          if (!activeTemplate) return;
          const template = activeTemplate;
          setActiveTemplate(null);
          runTemplate(template, args);
        }}
      />
    </SafeAreaView>
  );
}

/** Fades a new chat bubble in with a short upward drift. */
function FadeInRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const progress = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduce]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Three softly pulsing dots used while the assistant prepares a reply. */
function TypingDots({ color }: { color: string }) {
  const dots = useRef([
    new Animated.Value(0.25),
    new Animated.Value(0.25),
    new Animated.Value(0.25),
  ]).current;

  useEffect(() => {
    const loops = dots.map((dot, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 160),
          Animated.timing(dot, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.25, duration: 480, useNativeDriver: true }),
          Animated.delay((2 - index) * 160),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [dots]);

  return (
    <View style={styles.typingDots}>
      {dots.map((dot, index) => (
        <Animated.View key={index} style={[styles.typingDot, { backgroundColor: color, opacity: dot }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerText: { flex: 1, gap: 4 },
  botIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  bubbleWrap: { flexDirection: 'row' },
  bubbleWrapUser: { justifyContent: 'flex-end' },
  bubbleWrapAssistant: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '88%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  typingDots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typingDot: { width: 5, height: 5, borderRadius: 3 },
  proposal: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginTop: 2,
  },
  proposalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  proposalValues: { fontWeight: '600', fontVariant: ['tabular-nums'], flexShrink: 1 },
  proposalActions: { flexDirection: 'row', gap: 8 },
  proposalButton: { flex: 1, minHeight: 42 },
  templatesBar: { paddingBottom: 8 },
  templatesContent: { paddingHorizontal: 16, gap: 8 },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 44,
    maxWidth: 220,
  },
  templateLabel: { flexShrink: 1 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  sendButton: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
