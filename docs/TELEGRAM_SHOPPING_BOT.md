# Telegram-бот: добавление покупок

Функция работает в существующем Telegram-боте, используя Cloudflare Worker и ту же D1, что Telegram Mini App. Дополнительный сервер и работающий Mac не нужны.

## Команды

- `/start`, `/help`
- `/buy молоко, хлеб`
- `Добавь в покупки гель для стирки и лавровый лист`
- `Добавь в список покупок туалетную бумагу, порошок`

Поддерживаются 1–20 названий за сообщение, разделённых запятой, точкой с запятой, союзом «и» или переносом строки. Товары не добавляются повторно, если такая невыполненная позиция уже есть в списке. Бот принимает сообщения только в личном чате с разрешённого Telegram ID.

## Перед публикацией

1. Проверить PR и сборку Worker.
2. В локальном `worker/wrangler.jsonc` должен быть **ID существующей** базы `nash-dom-db`.
3. Проверить состояние миграций:
   ```bash
   cd ~/Documents/nash-dom-open-source/worker
   npx wrangler d1 migrations list DB --remote
   ```
4. После проверки списка применить миграцию `0003_telegram_webhook.sql`:
   ```bash
   npx wrangler d1 migrations apply DB --remote
   ```
   Не продолжать, если предлагаются неожиданные старые миграции или настройки базы не совпадают. Перед любыми миграциями рекомендуется резервная копия D1.
5. Создать отдельный секрет для webhook, **не** использовать `CHATGPT_SHOPPING_TOKEN` и **не** менять `TELEGRAM_BOT_TOKEN`. Сгенерировать его с помощью `openssl rand -hex 32` и сохранить в менеджере паролей.
6. Установить секрет:
   ```bash
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   ```
   Секрет должен совпадать с параметром Telegram `setWebhook.secret_token`. Не записывать секрет в GitHub, терминальную историю или сообщения.
7. После слияния PR выполнить `git pull origin main` и `npx wrangler deploy`.

## Настроить webhook Telegram

Telegram использует `setWebhook` для доставки сообщений на `https://nash-dom-api.polinaeliseeva4.workers.dev/api/telegram/webhook`.

Перед включением проверьте, что выбран **тот самый бот**, который открывает Mini App. Получить его токен можно у @BotFather. Не печатайте токен в чате.

Используйте защищённый ввод в интерактивном zsh (значения не подставляются в текст команды и не записываются в shell history):

```bash
read -s "BOT_TOKEN?Telegram bot token: "; echo
read -s "WEBHOOK_SECRET?Webhook secret: "; echo
curl -sS -X POST "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook" \
  --data-urlencode "url=https://nash-dom-api.polinaeliseeva4.workers.dev/api/telegram/webhook" \
  --data-urlencode "secret_token=${WEBHOOK_SECRET}" \
  --data-urlencode 'allowed_updates=["message"]' \
  --data-urlencode "drop_pending_updates=false"
unset BOT_TOKEN WEBHOOK_SECRET
```

Ожидается JSON с `"ok":true`. Не публиковать полный запрос или окружение. Для проверки достаточно команды `/help` в личном чате бота.

**Важно:** Telegram `setWebhook` переключает того же бота с `getUpdates` на webhook. Если локальный `backend/bot.py` запущен, остановить его. Не менять вебхук другого бота.

## Проверка

- [ ] Неавторизованный POST на webhook без секретного заголовка возвращает 401
- [ ] `/help` в Telegram возвращает подсказку
- [ ] `/buy Тестовая покупка` добавляет товар в Mini App → Покупки
- [ ] Повтор команды сообщает, что товар уже есть
- [ ] Один и тот же Telegram `update_id` не обрабатывается повторно
- [ ] Сообщения от неразрешённых аккаунтов не изменяют D1
- [ ] Список покупок в Mini App отображает изменения после обновления

## Ограничения

Это не ChatGPT-интеграция. Бот понимает ограниченные команды, а не произвольные сложные фразы. Webhook хранит идентификаторы уже обработанных обновлений в отдельной таблице. Для личного использования достаточно текущих ограничений; перед публикацией для других установок потребуется дополнительное тестирование и политика очистки старых записей.
