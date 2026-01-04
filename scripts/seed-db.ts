import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

process.env.DATABASE_URL = "postgresql://neondb_owner:npg_5kL8tOduZcKX@ep-silent-wind-a1evvsps-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
console.log('✅ Loaded DATABASE_URL hardcoded');


if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL missing after manual check');
    process.exit(1);
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false,
    },
});

async function main() {
    const client = await pool.connect();
    try {
        console.log('🚀 Connected to database...');

        const sqlPath = path.join(process.cwd(), 'tables.sql');
        if (!fs.existsSync(sqlPath)) {
            throw new Error(`tables.sql not found at ${sqlPath}`);
        }

        const sql = fs.readFileSync(sqlPath, 'utf-8');

        console.log('📝 executing tables.sql...');
        // Execute the whole file as one query block
        // Splitting by semicolon might be safer but for init scripts usually one go is fine if pg supports it (it does)
        await client.query(sql);

        console.log('✅ Database initialized successfully');
    } catch (error) {
        console.error('❌ Error seeding database:', error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

main();
