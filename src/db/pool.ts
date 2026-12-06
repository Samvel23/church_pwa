import "server-only";

import {
  Pool,
  type PoolClient,
  type QueryResult,
  type QueryResultRow,
} from "pg";

const globalForPostgres = globalThis as typeof globalThis & {
  postgresPool?: Pool;
};

export const pool =
  globalForPostgres.postgresPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPostgres.postgresPool = pool;
}

export const query = <Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[],
): Promise<QueryResult<Row>> => pool.query<Row>(text, [...values]);

export const withTransaction = async <Result>(
  operation: (client: PoolClient) => Promise<Result>,
): Promise<Result> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        "Database transaction and rollback failed",
      );
    }

    throw error;
  } finally {
    client.release();
  }
};
