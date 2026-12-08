# AnimeTop на Cloudflare Pages

Проект публикуется как статический сайт с API на Cloudflare Pages Functions. База данных и учетные записи остаются в Supabase.

## Локальный запуск

Требуется Node.js 20 или новее.

```bash
npm install
npm run dev
```

Wrangler запускает сайт на `http://localhost:8788`. Для локальной работы API создайте `.dev.vars` в корне проекта:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Ключ нужен только среде Pages Functions. Не добавляйте его в HTML или JavaScript фронтенда и не коммитьте `.dev.vars`.

## Настройка Supabase

Создайте таблицы, выполнив SQL из [schema.sql](schema.sql) в SQL Editor проекта Supabase. Если таблицы уже созданы, повторно запускайте этот скрипт только после сохранения данных: он удаляет существующие таблицы перед созданием.

## Публикация

1. Создайте проект Cloudflare Pages, подключив Git-репозиторий. Укажите корень проекта как корень сборки, команду сборки оставьте пустой, каталог вывода — `public`.
2. В настройках Pages добавьте переменные `SUPABASE_URL` и `SUPABASE_KEY` для Production и Preview. Для `SUPABASE_KEY` используйте Supabase service role key и отметьте значение как секрет.
3. При ручной публикации установите зависимости и выполните `npm run deploy`. Wrangler попросит авторизоваться и выберет Pages-проект `animetop`.

Скрипт `npm start` также запускает локальный сервер Pages через Wrangler.

## API и изображения

Регистрация, вход, списки, поиск пользователей и друзья обслуживаются Pages Functions в `functions/`. Поиск обложек использует публичный Jikan API; изображения отдаются через `/api/image/:id` и кэшируются на CDN. Функция `/download-images` ищет идентификаторы аниме, но больше не сохраняет файлы на локальный диск — файловая система Cloudflare Workers эфемерна.
