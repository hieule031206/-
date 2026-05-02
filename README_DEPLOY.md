# Deploy (Production)

## 1) Chuẩn bị môi trường

- Node.js >= 20
- Tạo file `.env` (copy từ `.env.example`)

## 2) Khởi tạo DB (SQLite) + seed

```bash
npm run db:push
npm run db:seed
```

## 3) Build & Start

```bash
npm run build
npm run start
```

## 4) Healthcheck

- API: `/api/health`

## 5) Deploy bằng Docker

```bash
docker compose up --build -d
```

