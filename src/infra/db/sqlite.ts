/**
 * SQLite client shaped like `bun:sqlite`, which is what Drizzle's bun driver calls.
 * On Bun this is `bun:sqlite`. On Node.js it is `node:sqlite` behind that shape.
 */
export interface SqliteStatement {
  run(...params: unknown[]): {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  };
  all(...params: unknown[]): unknown;
  values(...params: unknown[]): unknown[][];
}

export interface SqliteTransaction {
  (): void;
  deferred(): void;
  immediate(): void;
  exclusive(): void;
}

export interface SqliteClient {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
  close(): void;
  transaction(fn: () => void): SqliteTransaction;
}

interface NodeStatement {
  run(...params: unknown[]): {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  };
  all(...params: unknown[]): unknown;
  setReturnArrays(on: boolean): void;
}

interface NodeDatabase {
  prepare(sql: string): NodeStatement;
  exec(sql: string): void;
  close(): void;
}

class NodeSqliteStatement implements SqliteStatement {
  constructor(private readonly statement: NodeStatement) {}

  run(...params: unknown[]) {
    return this.statement.run(...params);
  }

  all(...params: unknown[]) {
    return this.statement.all(...params);
  }

  values(...params: unknown[]) {
    this.statement.setReturnArrays(true);
    try {
      return this.statement.all(...params) as unknown[][];
    } finally {
      this.statement.setReturnArrays(false);
    }
  }
}

class NodeSqliteDatabase implements SqliteClient {
  constructor(private readonly database: NodeDatabase) {}

  prepare(sql: string): SqliteStatement {
    return new NodeSqliteStatement(this.database.prepare(sql));
  }

  exec(sql: string): void {
    this.database.exec(sql);
  }

  close(): void {
    this.database.close();
  }

  transaction(fn: () => void): SqliteTransaction {
    const run = (mode: "DEFERRED" | "IMMEDIATE" | "EXCLUSIVE") => {
      this.database.exec(`BEGIN ${mode}`);
      try {
        fn();
        this.database.exec("COMMIT");
      } catch (error) {
        this.database.exec("ROLLBACK");
        throw error;
      }
    };
    const wrapped = (() => run("DEFERRED")) as SqliteTransaction;
    wrapped.deferred = () => run("DEFERRED");
    wrapped.immediate = () => run("IMMEDIATE");
    wrapped.exclusive = () => run("EXCLUSIVE");
    return wrapped;
  }
}

function isBun(): boolean {
  return "Bun" in globalThis;
}

export async function openSqlite(filename: string): Promise<SqliteClient> {
  if (isBun()) {
    const specifier = "bun:sqlite";
    const mod = (await import(specifier)) as {
      Database: new (filename: string) => SqliteClient;
    };
    return new mod.Database(filename);
  }

  try {
    const mod = (await import("node:sqlite")) as {
      DatabaseSync: new (filename: string) => NodeDatabase;
    };
    return new NodeSqliteDatabase(new mod.DatabaseSync(filename));
  } catch (error) {
    throw new Error(
      `sms-bridge on Node.js requires node:sqlite. Use Node.js 24, or start Node.js 22 with --experimental-sqlite. ${error instanceof Error ? error.message : error}`,
    );
  }
}
