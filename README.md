<p align="center">
  <img src="docs/banner.svg" alt="MONEY FLOW — личные финансы в потоке" width="100%"/>
</p>

<p align="center">
  <a href="https://github.com/Cykerka/money-flow/releases/latest">
    <img src="https://img.shields.io/badge/%E2%AC%87%20%D0%A1%D0%BA%D0%B0%D1%87%D0%B0%D1%82%D1%8C%20APK-0.1.5-F2C14E?style=for-the-badge&labelColor=0B0A08&logo=android&logoColor=F2C14E" alt="Скачать APK"/>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android 7.0+"/>
  <img src="https://img.shields.io/badge/Expo-SDK%2052-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo SDK 52"/>
  <img src="https://img.shields.io/badge/React%20Native-0.76-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React Native 0.76"/>
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Offline-100%25-F2C14E?style=flat-square" alt="100% offline"/>
  <img src="https://img.shields.io/badge/License-MIT-9A7B2F?style=flat-square" alt="MIT License"/>
</p>

<p align="center">
  <b>Спокойное приложение для личных финансов.</b><br/>
  Бюджет, цели, обязательства и один честный ответ на вопрос «сколько я могу потратить сегодня?»
</p>

<p align="center">
  <i>A calm, offline personal finance app for Android. Gold on black, no cloud, no noise.</i>
</p>

---

## ⬇️ Скачать

Готовый APK лежит в **[Releases](https://github.com/Cykerka/money-flow/releases/latest)**:

| Файл | Версия | Размер |
|---|---|---|
| **[MONEY_FLOW-0.1.5.apk](https://github.com/Cykerka/money-flow/releases/download/v0.1.5/MONEY_FLOW-0.1.5.apk)** | 0.1.5 (versionCode 6) | ~71 МБ |

**Требования:** Android 7.0+ (API 24). Интернет и аккаунт не нужны — приложение работает полностью офлайн.

> APK подписан тестовым ключом и предназначен для установки напрямую. Обновления ставятся «поверх» без потери данных. В Google Play приложение не публиковалось.

---

## ✨ Что это

MONEY FLOW — нативное Android-приложение (React Native, не WebView), которое считает ваши деньги
по одной понятной модели. Вы вводите доход, стартовый баланс, траты, лимиты и цели — приложение
показывает, что происходит сейчас и что будет дальше.

Никакой регистрации, синхронизации и рекламы. Все данные хранятся **только на устройстве**.

---

## 📱 Как выглядит

<p align="center">
  <img src="docs/screenshots/01-home.png" width="240" alt="Главная — Safe to Spend"/>
  <img src="docs/screenshots/02-goals.png" width="240" alt="Цели накоплений"/><br/>
  <img src="docs/screenshots/03-activity.png" width="240" alt="Операции"/>
  <img src="docs/screenshots/04-assistant.png" width="240" alt="Ассистент"/>
</p>

<p align="center"><sub>Скриншоты сняты с релизной сборки 0.1.5 на Android. Демо-данные.</sub></p>

---

## 🧭 Возможности

| | |
|---|---|
| 💰 **Safe to Spend** | Главная цифра: сколько можно потратить сегодня, чтобы дожить до зарплаты и не сломать цели. Учитывает доход, обязательства, бюджеты и накопления. |
| 🎯 **Цели** | Копите на конкретное: сумма, срок, приоритет. Приложение само распределяет свободные деньги между целями и честно считает дату достижения. |
| 📊 **Бюджеты** | Лимиты по категориям с прогрессом и предупреждениями. Видно, где вы уже вышли за рамки. |
| 🧾 **Операции** | Доходы и расходы по категориям, заметки, история по дням. Всё пересчитывается мгновенно. |
| 📅 **Обязательства** | Регулярные и разовые счета (аренда, коммуналка, подписки) — чтобы они не съедали «свободные» деньги внезапно. |
| 🤖 **Ассистент** | Готовые сценарии: «что если откладывать больше», «могу ли я позволить покупку», «когда достигну цели», «сколько уходит на категорию». Считает встроенный движок, без интернета. |
| 🌍 **Языки и валюты** | Русский, английский, французский. 16 валют: EUR, USD, GBP, CHF, CNY, JPY, RUB, UAH, PLN, CZK, TRY, AMD, AED, KZT, INR, KRW. |
| 🌙 **Дизайн** | Тёмная тема «gold on black», аккуратная типографика, плавные числа и адаптация под телефоны и планшеты. |

---

## 🧮 Как считается Safe to Spend

Все цифры считает один детерминированный движок (`packages/engine`) в целых центах — без
плавающей точки и расхождений между экранами.

```
Safe to Spend = доступные деньги
              − обязательства до следующего дохода
              − зарезервированные лимиты бюджета
              − взносы в цели
              ÷ дни до следующего дохода
```

Меняете доход, трату или цель — пересчитывается всё сразу: главная, бюджеты, цели и ассистент.

---

## 📲 Установка

1. Скачайте `MONEY_FLOW-0.1.5.apk` из [Releases](https://github.com/Cykerka/money-flow/releases/latest).
2. Откройте файл на телефоне.
3. Если Android спросит — разрешите установку из этого источника
   («Настройки → Безопасность → Установка неизвестных приложений»).
4. Нажмите **Установить** и откройте MONEY FLOW.

При первом запуске короткое онбординг-знакомство: доход, стартовый баланс, дата зарплаты и
процент резерва. Дальше — главный экран с Safe to Spend.

> Если при обновлении Android предупредит о «неизвестном разработчике» — это нормально для
> APK вне Google Play. Подпись не меняется от версии к версии, поэтому данные сохраняются.

---

## 🛠 Сборка из исходников

**Нужно:** Node.js 18+, JDK 17, Android SDK (platform 35, build-tools 35).

```bash
# 1. Клонировать и установить зависимости
git clone https://github.com/Cykerka/money-flow.git
cd money-flow
npm install

# 2. Проверить движок и типы
npm run engine:test
npm run mobile:typecheck

# 3. Сгенерировать нативный Android-проект
cd apps/mobile
npx expo prebuild --platform android --clean

# 4. Собрать release APK
cd android
./gradlew assembleRelease
```

Готовый файл:

```
apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

Для сборки в облаке Expo (без Android SDK):

```bash
npm install -g eas-cli
cd apps/mobile
eas login
eas build -p android --profile preview   # APK
eas build -p android --profile production # AAB для Google Play
```

### Структура проекта

```
apps/mobile/            Expo-приложение
  app/                  Экраны (Expo Router): главная, бюджеты, цели, активность, ассистент
  src/
    components/         UI-кит: карточки, шторки, кнопки, анимации
    constants/          Категории и иконки
    i18n/               Локали: en, ru, fr + валюты
    services/           Точка интеграции с backend (не требуется для офлайна)
    store/              Zustand: данные, настройки, сессия
    theme/              Золотая палитра и типографика
    utils/              Форматирование денег и дат, обёртки движка
packages/engine/        Финансовый движок: бюджеты, цели, прогнозы, Safe to Spend + тесты
docs/                   SPEC.md, TECH_PLAN.md, баннер
supabase/migrations/    Схема БД для будущей облачной версии (не используется офлайн-сборкой)
scripts/                Генерация иконок и вспомогательные скрипты
```

---

## 🔒 Приватность

- **Нет аккаунта** — приложение не просит email, телефон или вход.
- **Нет сети** — все расчёты локальные; аналитика и трекеры отсутствуют.
- **Нет облака** — данные лежат в приватной папке приложения на устройстве.
- Удаление приложения или очистка данных удаляет всё безвозвратно. Резервной копии в облаке нет —
  это осознанный выбор в пользу приватности.

---

## 🧱 Технологии

- **Expo SDK 52** + **React Native 0.76** + **TypeScript 5.6**
- **Expo Router** — навигация по 5 вкладкам
- **Zustand** — состояние, **expo-file-system** — локальное хранение
- **Собственный финансовый движок** — чистый TypeScript, целые центы, покрыт тестами (Vitest)
- **Vitest** — тесты движка, **tsc** — строгая проверка типов

---

## 📌 Версия 0.1.5

- Финальный сплэш: логотип, таглайн и золотая линия выровнены.
- Тёмные системные панели на всех экранах.
- Стабильная подпись и обновление поверх предыдущих версий.

История изменений — в [Releases](https://github.com/Cykerka/money-flow/releases).

---

## 📄 Лицензия

[MIT](LICENSE) © 2026 MONEY FLOW

<p align="center"><sub>Сделано спокойно. Считает честно. Работает без интернета.</sub></p>
