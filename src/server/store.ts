import {sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import {jsonb, pgTable, text} from 'drizzle-orm/pg-core';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {Pool} from 'pg';

export const records = pgTable('diagnostic_records', {
	id: text('id').primaryKey(),
	kind: text('kind').notNull(),
	owner: text('owner').notNull(),
	data: jsonb('data').notNull(),
});
export interface Entry {
	id: string;
	kind: string;
	owner: string;
	data: unknown;
}
export interface Store {
	get<T>(kind: string, id: string): Promise<T | undefined>;
	put<T>(kind: string, id: string, owner: string, data: T): Promise<void>;
	list<T>(kind: string, owner?: string): Promise<T[]>;
}
let queue: Promise<unknown> = Promise.resolve();
const pool = process.env.DATABASE_URL ? new Pool({connectionString: process.env.DATABASE_URL, max: 5}) : undefined;
export const database = pool ? drizzle(pool) : undefined;

// Storage callbacks must contain only short data operations, never network delivery.
export async function transaction<T>(callback: (store: Store) => Promise<T>): Promise<T> {
	if (database)
		return database.transaction(async (tx) => {
			await tx.execute(sql`select pg_advisory_xact_lock(920271)`);
			const store: Store = {
				async get<V>(kind: string, id: string) {
					const result = await tx.execute(
						sql`select data from diagnostic_records where id=${`${kind}:${id}`} and kind=${kind}`,
					);

					return (result.rows[0] as {data: V} | undefined)?.data;
				},
				async put(kind, id, owner, data) {
					await tx
						.insert(records)
						.values({id: `${kind}:${id}`, kind, owner, data})
						.onConflictDoUpdate({target: records.id, set: {owner, data}});
				},
				async list<V>(kind: string, owner?: string) {
					const result =
						owner === undefined
							? await tx.execute(sql`select data from diagnostic_records where kind=${kind}`)
							: await tx.execute(
									sql`select data from diagnostic_records where kind=${kind} and owner=${owner}`,
								);

					return result.rows.map((row) => (row as {data: V}).data);
				},
			};

			return callback(store);
		});

	if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_STORAGE !== 'true')
		throw new Error('DATABASE_URL is required in production');
	const task = queue.then(async () => {
		const namespace = process.env.LOCAL_STORAGE_NAMESPACE;

		if (namespace && !/^[a-zA-Z0-9_-]{1,80}$/.test(namespace)) throw new Error('Invalid local storage namespace');
		const baseDirectory = path.join(process.cwd(), '.local');
		const localDirectory = namespace ? path.join(baseDirectory, namespace) : baseDirectory;
		await mkdir(localDirectory, {recursive: true, mode: 0o700});
		const file = path.join(localDirectory, 'store.json');
		let entries: Entry[];
		try {
			entries = JSON.parse(await readFile(file, 'utf8')) as Entry[];
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
			entries = [];
		}
		const store: Store = {
			get<V>(kind: string, id: string) {
				return Promise.resolve(
					entries.find((entry) => entry.kind === kind && entry.id === id)?.data as V | undefined,
				);
			},
			put(kind, id, owner, data) {
				const entry = {kind, id, owner, data};
				const index = entries.findIndex((item) => item.kind === kind && item.id === id);

				if (index < 0) entries.push(entry);
				else entries[index] = entry;

				return Promise.resolve();
			},
			list<V>(kind: string, owner?: string) {
				return Promise.resolve(
					entries
						.filter((entry) => entry.kind === kind && (owner === undefined || entry.owner === owner))
						.map((entry) => entry.data as V),
				);
			},
		};
		const result = await callback(store);
		await writeFile(`${file}.tmp`, JSON.stringify(entries), {mode: 0o600});
		await rename(`${file}.tmp`, file);

		return result;
	});
	queue = task.catch(() => undefined);

	return task;
}

export function closeStore(): Promise<void> {
	return pool ? pool.end() : Promise.resolve();
}
