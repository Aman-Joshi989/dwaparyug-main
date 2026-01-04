
import nodemailer from 'nodemailer';
import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

// Manual .env parsing since dotenv might not be installed
function loadEnv() {
    try {
        const envPath = path.resolve(process.cwd(), '.env');
        if (fs.existsSync(envPath)) {
            const dbConfig = fs.readFileSync(envPath, 'utf8');
            const lines = dbConfig.split('\n');
            lines.forEach(line => {
                const match = line.match(/^([^=]+)=(.*)$/);
                if (match) {
                    const key = match[1].trim();
                    const value = match[2].trim().replace(/^"(.*)"$/, '$1');
                    process.env[key] = value;
                }
            });
            console.log('✅ Loaded .env file');
        } else {
            console.log('⚠️ .env file not found');
        }
    } catch (error) {
        console.error('Error loading .env:', error);
    }
}

loadEnv();

async function verifySMTP() {
    console.log('Testing SMTP Connection...');
    const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
        console.error('❌ Missing SMTP configuration in .env');
        console.log('Required: SMTP_HOST, SMTP_USER, SMTP_PASS');
        return false;
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: 587,
        secure: false,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS,
        },
    });

    try {
        await transporter.verify();
        console.log('✅ SMTP Connection Successful');
        return true;
    } catch (error) {
        console.error('❌ SMTP Connection Failed:', error);
        return false;
    }
}

async function verifyPuppeteer() {
    console.log('Testing Puppeteer PDF Generation...');
    try {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setContent('<h1>Test PDF</h1>', { waitUntil: 'domcontentloaded' });
        await page.pdf({ format: 'A4' });
        await browser.close();
        console.log('✅ Puppeteer PDF Generation Successful');
        return true;
    } catch (error) {
        console.error('❌ Puppeteer PDF Generation Failed:', error);
        return false;
    }
}

async function main() {
    const smtpOk = await verifySMTP();
    const puppeteerOk = await verifyPuppeteer();

    if (smtpOk && puppeteerOk) {
        console.log('\n✨ ALL CHECKS PASSED: Email and PDF systems are ready.');
        process.exit(0);
    } else {
        console.error('\n⚠️ CHECKS FAILED: Please fix the issues above.');
        process.exit(1);
    }
}

main();
