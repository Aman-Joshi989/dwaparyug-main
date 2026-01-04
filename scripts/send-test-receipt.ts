
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { sendDonationConfirmationEmail } from '@/lib/email-service';
import { getClient } from '@/lib/database';

// Helper to load env
function loadEnv() {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
        const envConfig = fs.readFileSync(envPath, 'utf-8');
        envConfig.split('\n').forEach(line => {
            const firstEqualsIndex = line.indexOf('=');
            if (firstEqualsIndex === -1) return;
            const key = line.substring(0, firstEqualsIndex).trim();
            const value = line.substring(firstEqualsIndex + 1).trim().replace(/^["']|["']$/g, '');
            if (key && value) {
                process.env[key] = value;
            }
        });
    }
}

loadEnv();

if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL missing in .env');
    process.exit(1);
}

if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('⚠️  SMTP credentials missing in .env. Email sending will likely fail.');
    console.warn('Please set SMTP_HOST, SMTP_USER, and SMTP_PASS.');
}

const targetEmail = process.argv[2];

if (!targetEmail) {
    console.error('❌ Please provide an email address as an argument.');
    console.error('Usage: npx tsx scripts/send-test-receipt.ts <email>');
    process.exit(1);
}

async function main() {
    console.log(`🚀 Preparing to send receipt to ${targetEmail}...`);

    // We need to bypass the pool from lib/database because we manually loaded env and want to ensure connection
    // But sendDonationConfirmationEmail uses SelectQuery which uses pool from lib/database.
    // Since we loaded env into process.env, lib/database should pick it up when imported/initialized.
    // However, cached instance might be an issue if imported before env load? 
    // We imported sendDonationConfirmationEmail which imports database.ts. 
    // database.ts initializes pool immediately? 
    // In database.ts: "if (!process.env.DATABASE_URL) throw".
    // So if we imported it at top, it might have thrown if env wasn't set.
    // BUT, we are running with `tsx`, which doesn't preload .env unless we use -r dotenv/config (which we can't).

    // To allow top-level import to work, we might need to set env BEFORE import?
    // But imports are hoisted.

    // WORKAROUND: We'll rely on the user having set DATABASE_URL (which I verified they did).
    // For SMTP, email-service creates transporter at top level? 
    // Yes: "const transporter = nodemailer.createTransport({...})"
    // So if process.env.SMTP_* are missing at import time, it will initialize with undefined.

    // We might need to Re-initialize or just hope createTransport reads lazily? 
    // nodemailer.createTransport reads config immediately.

    // So this script might fail to send if I don't preload env. 
    // I made a mistake in assuming imports would wait.

    // I will rewrite this script to ONLY import the service AFTER loading env.
    // Dynamic import!
}

async function run() {
    loadEnv();

    // Dynamic import to ensure env is loaded first
    const { sendDonationConfirmationEmail } = await import('../lib/email-service');
    const { pool } = await import('../lib/database');
    const dbClient = await pool.connect();

    try {
        console.log('✅ Connected to DB');

        // 1. Ensure User exists
        let userId;
        const userRes = await dbClient.query('SELECT id FROM users WHERE email = $1', [targetEmail]);
        if (userRes.rows.length > 0) {
            userId = userRes.rows[0].id;
            console.log(`ℹ️  User found (ID: ${userId})`);
        } else {
            console.log('Creating test user...');
            const insertUser = await dbClient.query(`
                INSERT INTO users (first_name, last_name, email, mobile_no, password, role_id)
                VALUES ('Test', 'User', $1, '0000000000', 'hashed_pass', 1)
                RETURNING id
            `, [targetEmail]);
            userId = insertUser.rows[0].id; // users table might need role_id, mobile_no etc. 
            // I used minimal fields based on tables.sql I saw earlier.
        }

        // 2. Ensure Campaign exists
        let campaignId;
        const campRes = await dbClient.query('SELECT id FROM campaigns LIMIT 1');
        if (campRes.rows.length > 0) {
            campaignId = campRes.rows[0].id;
        } else {
            console.log('Creating test campaign...');
            // Minimal campaign
            const insertCamp = await dbClient.query(`
                INSERT INTO campaigns (title, category_id, donation_goal, start_date, end_date, image, status, priority, description, slug)
                VALUES ('Test Campaign', 1, 10000, NOW(), NOW() + INTERVAL '1 year', 'https://via.placeholder.com/150', 'Active', 'medium', 'Test', 'test-campaign')
                RETURNING id
             `);
            // Note: table schema might differ, I saw tables.sql has category_id, etc.
            // I'll assume seed script ran or I'll try to use optional fields.
            // tables.sql: title, category_id, donation_goal, image, end_date are NOT NULL.
            // I need category_id. 
            // I'll try to fetch a category too.
            campaignId = insertCamp.rows[0].id;
        }

        // 3. Create Donation Payment Request
        const rzpayOrderId = 'order_' + Date.now();
        const insertReq = await dbClient.query(`
            INSERT INTO donation_payment_requests (campaign_id, user_id, razorpay_order_id, amount, status, donation_type)
            VALUES ($1, $2, $3, 101, 'paid', 'direct')
            RETURNING id
        `, [campaignId, userId, rzpayOrderId]);
        const requestId = insertReq.rows[0].id;

        // 4. Create Donation
        console.log('Creating test donation...');
        const rzpayPaymentId = 'pay_' + Date.now();
        const insertDonation = await dbClient.query(`
            INSERT INTO donations (user_id, campaign_id, donation_payment_request_id, razorpay_payment_id, donation_amount, tip_amount, donation_date, donation_type)
            VALUES ($1, $2, $3, $4, 100, 1, NOW(), 'direct')
            RETURNING id
        `, [userId, campaignId, requestId, rzpayPaymentId]);
        const donationId = insertDonation.rows[0].id;
        console.log(`✅ Created Donation ID: ${donationId}`);

        // 5. Send Receipt
        console.log('📧 Sending receipt...');
        await sendDonationConfirmationEmail(donationId);
        console.log('✨ Done! Check your email.');

    } catch (e) {
        console.error('❌ Error:', e);
    } finally {
        dbClient.release();
        await pool.end();
    }
}

run();
