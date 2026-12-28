import 'dotenv/config';
import { Pool } from 'pg';

async function main() {
  const identifier = process.env.BOOTSTRAP_ADMIN_IDENTIFIER?.trim();
  if (!identifier) {
    throw new Error('Set BOOTSTRAP_ADMIN_IDENTIFIER to the exact email address or phone number of your existing FoodX account in .env.');
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT "id", "name", "email", "phone", "role"
       FROM "User"
       WHERE LOWER("email") = LOWER($1) OR "phone" = $1
       FOR UPDATE`,
      [identifier],
    );
    if (result.rowCount !== 1) {
      throw new Error(result.rowCount === 0
        ? 'No account matches BOOTSTRAP_ADMIN_IDENTIFIER. Register the account first and check the identifier.'
        : 'More than one account matched. Use the exact unique email address or phone number.');
    }
    const user = result.rows[0];
    if (user.role === 'ADMIN') {
      await client.query('COMMIT');
      process.stdout.write(`Account ${user.email ?? user.phone} is already an administrator.\n`);
      return;
    }
    await client.query(
      `UPDATE "User" SET "role" = 'ADMIN', "updatedAt" = NOW() WHERE "id" = $1`,
      [user.id],
    );
    await client.query('COMMIT');
    process.stdout.write(`Administrator access granted to ${user.name} (${user.email ?? user.phone}).\n`);
    process.stdout.write('Log out and log back in to receive an administrator access token.\n');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
