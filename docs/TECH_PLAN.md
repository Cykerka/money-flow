# MONEY FLOW — Технический план

Соответствует `docs/SPEC.md` (ТЗ v3). План утверждён пользователем 30.11.2026, реализация начата.

## 1. Ключевые архитектурные решения

1. **«Факты → вычисления».** В БД — только факты (транзакции, лимиты, цели, взносы). Все производные
   величины (баланс, потребление бюджета, прогресс целей, Safe to Spend, прогнозы) — чистые функции
   `packages/engine`. Вычисленное нигде не хранится → рассинхронизировать показатели невозможно.
2. **Единый движок.** `@moneyflow/engine` — платформенно-нейтральный TS (без Node/DOM API), работает
   в приложении, в Node (тесты) и в Deno (Edge Functions). Одна реализация = одинаковые числа везде.
3. **AI не считает деньги.** LLM возвращает типизированные намерения (JSON-патч); все числа — из
   движка через dry-run (`diff.ts`). Proposal без результата dry-run отклоняется бэкендом.
4. **Android-first.** Брейкпоинты compact/medium/expanded, safe areas, Back/жесты, клавиатура; каждая
   фаза проверяется на реальном устройстве через dev-client/preview APK; релиз: APK (preview) +
   AAB (production) через EAS.
5. **Деньги — integer cents (BIGINT).** Никаких float. Одна валюта на профиль (ТЗ п. 20).
6. **Online-first + офлайн-очередь для фактов** (транзакции, взносы; идемпотентные ключи).
   Полный offline-first отложен.

## 2. Противоречия ТЗ и решения

| # | Проблема | Решение |
|---|---|---|
| 1 | Expo Go не тянет нативные модули (OCR, push) | expo-dev-client с Phase 1 |
| 2 | Взаимозависимость показателей | только факты в БД; всё остальное — пересчёт из снимка |
| 3 | «AI не придумывает числа» vs «AI предлагает» | dry-run: LLM — патч, числа — движок |
| 4 | Минимизация данных к AI vs контекст чата | в LLM уходят агрегаты, без PII; история чата только у нас |
| 5 | Двойной учёт расходов (п. 8 ТЗ) | формализованные правила + обязательные тесты |
| 6 | Геймификация vs «не поощряй экономию» | streak = «дни в рамках плана», валидация челленджей |
| 7 | Мультивалютность | одна валюта на профиль в v1 (как в ТЗ) |
| 8 | Офлайн | online-first + очередь записи фактов |
| 9 | Платные точки | EAS (лимит free-сборок), Supabase free (пауза неактивности), LLM (лимит сообщений/пользователя) |
| 10 | Онбординг не попал в фазы ТЗ | добавлен: базовый в Phase 3, полный с AI-планом в Phase 8 |

Альтернативы: NativeWind ↔ Restyle (пока StyleSheet+токены, NativeWind при верифицируемой установке);
victory-native (Skia) ↔ gifted-charts; Zustand ↔ Jotai; Edge Functions ↔ отдельный backend (для v1 хватает).

## 3. Архитектура

```
Android App (Expo/RN/TS)
  UI: Expo Router (5 табов) + токены темы
  State: TanStack Query + Zustand
  Services: supabase-js (SecureStore), sync, notifications, OCR, i18n
  └─ packages/engine (чистый TS) — общий с бэкендом
  Локально: SQLite (кэш + офлайн-очередь), SecureStore (сессия)
        │ HTTPS (JWT)
Supabase: Auth · PostgreSQL + RLS (факты) · Edge Functions (Deno)
  ai-chat / ai-plan / export-data / delete-account
  └─ импортируют @moneyflow/engine (dry-run) · LLM-ключи только в секретах
        │ (только из Edge Functions)
LLM-провайдер (адаптер OpenAI/Anthropic/Gemini)
OCR: ML Kit on-device (текст не покидает устройство)
```

Слои: `app/ (роуты) → features/ → components/ → services/ → engine`; зависимости только вниз.

## 4. Алгоритмы

### Safe to Spend (окно [сегодня, следующий доход))
```
STS = B − P_b − S_g − E_p
B   = баланс (факты)
P_b = неподписанные обязательства в окне (planned expenses без transaction_id + списания подписок)
S_g = плановые взносы в цели (темпы Multiple Goals × дни окна), ещё НЕ внесённые
E_p = остатки лимитов бюджетов текущего месяца (limit − потрачено на дату)
```
Анти-двойной-учёт: (1) проведённая транзакция уже в B → не в P_b и не в E_p;
(2) obligation считается в P_b только до появления своей транзакции;
(3) внесённый взнос уже уменьшил B → в S_g только будущие;
(4) нет графика дохода/счетов → статус `insufficient_data`, число не выдумывается.
Daily = STS/дней; Weekly = STS×7/дней; Monthly = STS×30/дней.

### Multiple Goals
Capacity = доход − фиксированные − emergency. Для каждой активной цели:
required = remaining/monthsLeft. Σ required ≤ capacity → полное финансирование.
Иначе: стратегия A (пропорциональное масштабирование, по умолчанию) или B (защита высших
приоритетов: priority DESC, deadline ASC; младшие помечаются «под угрозой»). Любое изменение
цели → пересчёт всех + diff до подтверждения.

### Smart Budget (Σ всегда = доход, каждый шаг объясним)
fixed (фикс. расходы + подписки) → emergency (10%, настраивается) → goals (темпы Multiple Goals)
→ категории (медиана расходов за 3 полных месяца, cap по остатку) → free reserve.

### Прогнозы
base = доход − средние расходы (≥2 полных месяца) − темпы целей; optimistic/pessimistic = ∓10% расходов.
Горизонты 1/3/6/12 мес; всегда дисклеймер «прогноз, не гарантия».

### AI-конвейер (Chat to Change / What If / Planner / Coach)
```
сообщение → Edge Function ai-chat (JWT, zod, rate limit, минимизация данных)
→ LLM → типизированный intent (JSON-патч) → движок dry-run (before/after/diff)
→ карточка предложения → Accept → применение ОБЫЧНЫМИ мутациями + change_log → пересчёт
   Edit → форма; Cancel → ничего. What If = dry-run без записи (архитектурно пути записи нет).
```

## 5. БД (см. `supabase/migrations/0001_init.sql`)

16 таблиц: profiles, accounts, categories, transactions (idempotency_key), budgets/budget_items,
goals/goal_contributions (взносы со знаком), incomes, planned_expenses (transaction_id = «оплачено»),
subscriptions, chat_sessions/chat_messages (proposal jsonb + статус), change_log (before/after,
только SELECT клиенту), user_stats, achievements.
RLS на всех таблицах (`auth.uid() = user_id`); change_log пишется security-definer триггером
(append-only аудит → Undo); новый пользователь → профиль + 10 системных категорий триггером.

## 6. Android: адаптация и сборка

- Брейкпоинты: <360dp compact · 360–600 medium (эталон) · ≥600 expanded (планшеты/складные:
  2 колонки, master-detail, max-width контента). Landscape — своя раскладка.
- SafeAreaView на каждом экране; KeyboardAvoidingView/keyboard-controller; тачи ≥48dp;
  типографика с maxFontSizeMultiplier; ScrollView/FlatList для длинного контента.
- Back: стек expo-router; BackHandler: сначала закрываются модалки, выход — только с Home
  (double-back-to-exit); predictive back включить и протестировать.
- Матрица: маленький (360dp) / обычный (412dp) / крупный (428dp+) смартфон / планшет (800dp+);
  повороты, split-screen, клавиатура, fontScale 1.3, dark/light, жесты/3 кнопки.
- APK: `eas build -p android --profile preview` (установка на устройство); AAB:
  `--profile production` (Google Play). Dev на устройстве: `npx expo run:android --device`.
  Альтернатива: prebuild + Gradle. Чек-лист проверки APK — в README.

## 7. Тестирование

- Vitest — движок: кейс ТЗ (1500−300−250−350=600), все правила анти-двойного-учёта,
  распределение 3 конкурирующих целей, Σ бюджета = доход, прогнозы, streak. Покрытие ≥90%.
- Контрактные тесты Edge Functions; Detox E2E критических путей; ручная матрица устройств каждую фазу.
- Ошибки: ErrorBoundary на экран, retry в Query, офлайн-баннер, optimistic + откат,
  типизированные InsufficientData → пустые состояния, идемпотентный синк.

## 8. Фазы (15)

| # | Фаза | Реализуется | Зависит | Критерий завершения |
|---|---|---|---|---|
| 1 | Foundation | монорепо, engine+тесты, схема БД, auth, dev-client, EAS, CI | — | ✅ вход/выход, сессия переживает рестарт, движок зелёный, APK на устройстве |
| 2 | Design & Nav | токены, UI-кит, 5 табов, Back, клавиатура, dark/light, i18n | 1 | нет обрезаний/гориз. скролла на всей матрице |
| 3 | Dashboard + базовый онбординг | Home с агрегатами движка, пустые состояния | 1–2 | агрегаты сходятся с ручным подсчётом |
| 4 | Transactions | CRUD, категории, поиск/фильтры, офлайн-очередь | 1–3 | офлайн-добавление без дублей; транзакция сразу в Home |
| 5 | Smart Budget | распределение, лимиты, diff, change_log | 3–4 | Σ=доход; правки логируются |
| 6 | Multiple Goals | цели, взносы, приоритеты, cross-goal diff | 4–5 | влияние на другие цели показывается до сохранения |
| 7 | Safe to Spend + полный онбординг | STS daily/weekly/monthly, insufficient_data | 4–6 | тесты ТЗ зелёные; пересчёт после любой мутации |
| 8 | AI + Chat to Change | Edge Functions, intent→dry-run→Accept, история | 4–7 | изменения только после Accept; Undo работает |
| 9 | Statistics | Skia-графики, Insights из движка | 4, 8 | выводы только на реальных данных |
| 10 | What If | dry-run-симуляции | 5–8 | БД не меняется (тест) |
| 11 | Subs & Calendar | подписки, напоминания, календарь | 4, 7 | напоминания приходят; списания в P_b |
| 12 | Gamification | streak «в плане», бейджи, челленджи | 5–7 | нет механик вредной экономии |
| 13 | Receipt Scanner | камера + ML Kit OCR + подтверждение | 2, 4 | 9 шагов ТЗ; расход только после подтверждения |
| 14 | Forecasting | 3 сценария × 5 горизонтов | 4–6, 9 | дисклеймеры везде; «обновлено» после транзакций |
| 15 | Security & Release | hardening, E2E, матрица, APK/AAB, Play | все | чек-лист пройден на устройстве; AAB собран |

Оценка: ~26–34 недели при одном разработчике; фазы 9–14 частично параллелизуемы.
Функциональность не упрощается: двойной учёт, подтверждения AI, Undo, офлайн-транзакции — в архитектуре.

## 9. Что нужно от владельца

Supabase-проект (URL + anon key в `.env`); EAS/Expo аккаунт для сборок; Android-устройство для
проверки каждой фазы; LLM-ключ (Phase 8) — только в секреты Edge Functions.
