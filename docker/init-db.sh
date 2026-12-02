#!/bin/sh
set -eu
cd /app

bun run src/infra/db/migrate.ts

count=$(bun -e 'import { Database } from "bun:sqlite"; const db = new Database(process.env.DB_PATH || "/app/data/sms-bridge.db"); const row = db.query("select count(*) as c from profiles").get(); console.log(row.c);')

if [ "$count" = "0" ]; then
  bun run src/infra/db/seed.ts
fi
