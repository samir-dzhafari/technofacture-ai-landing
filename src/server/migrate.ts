import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {Pool} from 'pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new Pool({connectionString: process.env.DATABASE_URL});
try {
	await pool.query(await readFile(path.join(process.cwd(), 'migrations/0001_diagnostic.sql'), 'utf8'));
	console.info('Diagnostic migration applied.');
} finally {
	await pool.end();
}
