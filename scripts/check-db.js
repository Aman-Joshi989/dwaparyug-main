const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Load .env manually
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf8');
    envConfig.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) {
            process.env[key.trim()] = value.trim().replace(/^['"]|['"]$/g, '');
        }
    });
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function checkData() {
    try {
        const client = await pool.connect();
        console.log('Connected to DB');

        const donationsCount = await client.query('SELECT COUNT(*) FROM donations');
        console.log('Donations Count:', donationsCount.rows[0].count);

        const requestsCount = await client.query('SELECT COUNT(*) FROM donation_payment_requests');
        console.log('Payment Requests Count:', requestsCount.rows[0].count);

        const paidRequests = await client.query("SELECT COUNT(*) FROM donation_payment_requests WHERE status = 'paid'");
        console.log('Paid Payment Requests:', paidRequests.rows[0].count);

        // Check for "orphaned" paid requests (paid but no donation)
        const orphans = await client.query(`
      SELECT count(*) 
      FROM donation_payment_requests dpr 
      LEFT JOIN donations d ON d.donation_payment_request_id = dpr.id 
      WHERE dpr.status = 'paid' AND d.id IS NULL
    `);
        console.log('Orphaned Paid Requests (Potential Missing Donations):', orphans.rows[0].count);

        client.release();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkData();
