// lib/email-service.ts
import nodemailer from 'nodemailer'
import puppeteer from 'puppeteer'
import { SelectQuery } from '@/lib/database'

interface EmailAttachment {
  filename: string
  content: Buffer
  contentType: string
}

interface SendEmailOptions {
  to: string
  subject: string
  html: string
  attachments?: EmailAttachment[]
  from?: string
}

export interface DonationEmailData {
  donationId: number
  userEmail: string
  userName: string
  campaignTitle: string
  donationAmount: number
  tipAmount: number
  totalAmount: number
  donationType: string
  donationDate: string
  razorpayPaymentId: string
  items?: any[]
  personalization?: any
}

// Create reusable transporter object using the SMTP transport
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  try {
    // Verify connection configuration
    await transporter.verify()

    const mailOptions = {
      from: options.from || `"${process.env.ORGANIZATION_NAME || 'Organization'}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      attachments: options.attachments?.map(att => ({
        filename: att.filename,
        content: att.content,
        contentType: att.contentType
      }))
    }

    const info = await transporter.sendMail(mailOptions)

    console.log('Email sent successfully:', {
      messageId: info.messageId,
      to: options.to,
      subject: options.subject
    })

    return true
  } catch (error) {
    console.error('Error sending email:', error)
    throw new Error(`Failed to send email: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

// Generate PDF receipt for donation - FIXED VERSION

export async function generateDonationPDFReceipt(data: DonationEmailData): Promise<Buffer> {
  console.log('Generating PDF receipt for donation:', data.donationId)

  // Generate HTML content for PDF
  const htmlContent = `<!DOCTYPE html>
<html class="light" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>Donation Receipt</title>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;700;900&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#627bea",
                        "background-light": "#f6f6f8",
                        "background-dark": "#111421",
                        "surface-light": "#ffffff",
                        "surface-dark": "#1a1d2d",
                    },
                    fontFamily: {
                        "display": ["Public Sans", "sans-serif"]
                    },
                    borderRadius: { "DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "full": "9999px" },
                },
            },
        }
    </script>
<style>
        body {
            font-family: "Public Sans", sans-serif;
        }
        @media print {
            body { background: white; }
            .no-print { display: none; }
            main { box-shadow: none !important; border: none !important; margin: 0 !important; width: 100% !important; max-width: none !important; }
        }
    </style>
</head>
<body class="bg-slate-100 text-slate-900 min-h-screen p-4 md:p-10 flex justify-center items-start">
<main class="w-full max-w-[820px] bg-white shadow-2xl rounded-sm overflow-hidden ring-1 ring-slate-900/5 my-4 md:my-8 relative">
<div class="h-3 bg-primary w-full print:bg-primary"></div>
<div class="p-8 md:p-16">
<div class="flex flex-col md:flex-row justify-between items-start mb-14 border-b border-slate-100 pb-10">
<div class="flex flex-col">
<div class="flex items-center gap-3 mb-5">
<div class="bg-primary/10 p-2.5 rounded-lg text-primary print:bg-slate-100 print:text-slate-900">
<span class="material-symbols-outlined text-3xl">volunteer_activism</span>
</div>
<span class="text-2xl font-bold text-slate-900 tracking-tight">${process.env.ORGANIZATION_NAME || 'Global Hope Foundation'}</span>
</div>
<div class="text-slate-500 text-sm space-y-1.5 leading-relaxed font-medium">
<p>${process.env.ORGANIZATION_ADDRESS || '123 Charity Lane, New York, NY 10012'}</p>
<p>${process.env.ORGANIZATION_PHONE || '(555) 123-4567'} • ${process.env.ORGANIZATION_EMAIL || 'info@globalhope.org'}</p>
<p>EIN: ${process.env.ORGANIZATION_PAN || '12-3456789'}</p>
</div>
</div>
<div class="mt-10 md:mt-0 md:text-right w-full md:w-auto">
<h1 class="text-5xl font-black text-slate-900 uppercase tracking-wide">Receipt</h1>
<p class="text-lg text-slate-500 font-bold mt-2">#DON-${data.donationId}</p>
<div class="mt-4 inline-flex items-center gap-1.5 bg-green-50 text-green-700 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider border border-green-200 print:border-slate-300 print:bg-transparent print:text-slate-900">
<span class="material-symbols-outlined text-sm">check_circle</span>
                        Paid Successfully
                    </div>
</div>
</div>
<div class="grid grid-cols-1 md:grid-cols-2 gap-12 mb-14">
<div>
<h3 class="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Billed To</h3>
<div class="text-slate-900">
<p class="font-bold text-xl mb-1">${data.userName}</p>
<p class="text-slate-600 leading-relaxed">${data.personalization?.donorCountry || ''}<br/></p>
<p class="text-slate-600 mt-2 font-medium">${data.userEmail}</p>
</div>
</div>
<div>
<h3 class="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Payment Details</h3>
<div class="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 text-sm">
<span class="text-slate-500 font-medium">Date Paid:</span>
<span class="font-bold text-slate-900">${new Date(data.donationDate).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
<span class="text-slate-500 font-medium">Payment Method:</span>
<span class="font-bold text-slate-900">Online</span>
<span class="text-slate-500 font-medium">Campaign:</span>
<span class="font-bold text-primary print:text-slate-900">${data.campaignTitle}</span>
<span class="text-slate-500 font-medium">Transaction ID:</span>
<span class="font-bold text-slate-900 font-mono text-xs mt-0.5">${data.razorpayPaymentId}</span>
</div>
</div>
</div>
<div class="mb-12">
<h3 class="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-4">Donation Breakdown</h3>
<table class="w-full text-left border-collapse">
<thead>
<tr>
<th class="py-3 px-4 bg-slate-50 print:bg-slate-50 font-bold text-slate-900 text-sm border-y border-slate-200 uppercase tracking-wider rounded-l-lg">Item Description</th>
<th class="py-3 px-4 bg-slate-50 print:bg-slate-50 font-bold text-slate-900 text-sm border-y border-slate-200 text-center uppercase tracking-wider w-24">Qty</th>
<th class="py-3 px-4 bg-slate-50 print:bg-slate-50 font-bold text-slate-900 text-sm border-y border-slate-200 text-right uppercase tracking-wider w-36 rounded-r-lg">Amount</th>
</tr>
</thead>
<tbody class="text-sm">
${data.items && data.items.length > 0 ? data.items.map(item => `
<tr>
<td class="py-5 px-4 border-b border-slate-100">
<p class="font-bold text-slate-900 text-base">${item.name || 'Product'}</p>
</td>
<td class="py-5 px-4 border-b border-slate-100 text-center text-slate-600 font-bold">${item.quantity}</td>
<td class="py-5 px-4 border-b border-slate-100 text-right font-bold text-slate-900 text-base">₹${(item.price * item.quantity).toFixed(2)}</td>
</tr>
`).join('') : `
<tr>
<td class="py-5 px-4 border-b border-slate-100">
<p class="font-bold text-slate-900 text-base">General Donation</p>
<p class="text-slate-500 text-xs mt-1 font-medium">Direct contribution to the campaign</p>
</td>
<td class="py-5 px-4 border-b border-slate-100 text-center text-slate-600 font-bold">1</td>
<td class="py-5 px-4 border-b border-slate-100 text-right font-bold text-slate-900 text-base">₹${data.donationAmount.toFixed(2)}</td>
</tr>
`}
${data.tipAmount > 0 ? `
<tr>
<td class="py-5 px-4 border-b border-slate-100">
<p class="font-bold text-slate-900 text-base">Platform Support</p>
<p class="text-slate-500 text-xs mt-1 font-medium">Optional support for platform fees</p>
</td>
<td class="py-5 px-4 border-b border-slate-100 text-center text-slate-600 font-bold">1</td>
<td class="py-5 px-4 border-b border-slate-100 text-right font-bold text-slate-900 text-base">₹${data.tipAmount.toFixed(2)}</td>
</tr>
` : ''}
</tbody>
</table>
</div>
<div class="flex flex-col md:flex-row justify-between gap-10 mb-16">
<div class="md:w-7/12 order-2 md:order-1">
<div class="bg-slate-50 print:bg-slate-50 rounded-xl p-6 border border-slate-100 print:border-slate-200 h-full">
<div class="flex items-center gap-2.5 mb-3">
<span class="material-symbols-outlined text-primary print:text-slate-800 text-xl">favorite</span>
<span class="font-bold text-slate-900 text-base">Thank you for your generosity!</span>
</div>
<p class="text-sm text-slate-600 leading-relaxed font-medium">
                            Your support helps us continue our mission. We truly appreciate your commitment to making a difference in our community. Every dollar counts towards a better future.
                        </p>
</div>
</div>
<div class="md:w-4/12 order-1 md:order-2">
<div class="space-y-4">
<div class="flex justify-between text-sm text-slate-600 font-medium">
<span>Subtotal</span>
<span class="font-bold text-slate-900">₹${data.totalAmount.toFixed(2)}</span>
</div>
<div class="flex justify-between text-sm text-slate-600 font-medium">
<span>Tax Deductible</span>
<span class="font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded text-xs print:text-slate-900 print:bg-transparent print:p-0 border border-green-100 print:border-none">Yes (100%)</span>
</div>
<div class="h-px bg-slate-200 w-full my-2"></div>
<div class="flex justify-between items-end">
<span class="text-slate-900 font-bold mb-1">Total Paid</span>
<span class="text-4xl font-black text-primary print:text-slate-900 leading-none">₹${data.totalAmount.toFixed(2)}</span>
</div>
<p class="text-right text-xs text-slate-400 font-medium">All amounts in INR</p>
</div>
</div>
</div>
<div class="text-center border-t border-slate-100 pt-10">
<p class="text-xs text-slate-500 mb-2 font-semibold">
                    ${process.env.ORGANIZATION_NAME || 'Global Hope Foundation'} is a registered non-profit organization. 
                </p>
<p class="text-xs text-slate-400 italic">
                    No goods or services were provided in exchange for this contribution. Please retain this receipt for your tax records.
                </p>
</div>
</div>
</main>

</body></html>`

  // Environment detection and browser launch
  const isVercel = !!process.env.VERCEL || !!process.env.VERCEL_ENV || process.env.NODE_ENV === 'production'
  let browser = null

  try {
    let launchOptions: any = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    }

    if (isVercel) {
      console.log('Running on Vercel - using @sparticuz/chromium')
      try {
        const chromium: any = (await import('@sparticuz/chromium')).default
        const puppeteerCore = await import('puppeteer-core')

        launchOptions = {
          args: [
            ...chromium.args,
            '--hide-scrollbars',
            '--disable-web-security',
          ],
          defaultViewport: chromium.defaultViewport,
          executablePath: await chromium.executablePath(),
          headless: true,
        }

        browser = await puppeteerCore.launch(launchOptions)
      } catch (err) {
        console.error('Failed to load Vercel puppeteer packages:', err)
        // Fallback to standard puppeteer if packages fail (dev environment)
        console.log('Falling back to standard puppeteer')
        browser = await puppeteer.launch(launchOptions)
      }
    } else {
      console.log('Running locally - using standard puppeteer')
      browser = await puppeteer.launch(launchOptions)
    }

    if (!browser) throw new Error('Failed to launch browser')

    const page = await browser.newPage()

    // Set content with robust options
    await page.setContent(htmlContent, {
      waitUntil: 'networkidle0',
      timeout: 30000
    })

    // Generate PDF
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '10mm',
        right: '10mm',
        bottom: '10mm',
        left: '10mm'
      },
      preferCSSPageSize: true
    })

    return Buffer.from(pdfBuffer)

  } catch (error) {
    console.error('Error in generateDonationPDFReceipt:', error)
    throw error
  } finally {
    if (browser) {
      await browser.close().catch(console.error)
    }
  }
}

// Generate HTML email template for donation confirmation
function generateDonationEmailHTML(data: DonationEmailData): string {
  const itemsHTML = data.items && data.items.length > 0
    ? `
      <div style="margin: 20px 0;">
        <h3 style="color: #333; margin-bottom: 10px;">Donated Items:</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Item</th>
              <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">Quantity</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">Price</th>
              <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.map(item => `
              <tr>
                <td style="padding: 10px; border: 1px solid #ddd;">${item.name || 'Product'}</td>
                <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${item.quantity}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #ddd;">₹${item.price}</td>
                <td style="padding: 10px; text-align: right; border: 1px solid #ddd;">₹${(item.price * item.quantity)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `
    : ''

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Donation Confirmation</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">Thank You for Your Donation! 🙏</h1>
      </div><div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <p style="font-size: 16px; margin-bottom: 20px;">Dear ${data.userName},</p>
        
        <p style="font-size: 16px; margin-bottom: 20px;">
          Thank you for your generous donation to <strong>${process.env.ORGANIZATION_NAME || 'our organization'}</strong>! 
          Your contribution makes a real difference and helps us continue our mission to serve the community.
        </p>
        
        <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h2 style="color: #667eea; margin-top: 0; font-size: 20px;">Donation Summary</h2>
          
          <table style="width: 100%; margin: 10px 0;">
            <tr>
              <td style="padding: 8px 0;"><strong>Receipt Number:</strong></td>
              <td style="padding: 8px 0; text-align: right;">DON-${data.donationId}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Date:</strong></td>
              <td style="padding: 8px 0; text-align: right;">${new Date(data.donationDate).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Campaign:</strong></td>
              <td style="padding: 8px 0; text-align: right;">${data.campaignTitle}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Payment ID:</strong></td>
              <td style="padding: 8px 0; text-align: right; font-family: monospace; font-size: 11px;">${data.razorpayPaymentId}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Donation Type:</strong></td>
              <td style="padding: 8px 0; text-align: right;">${data.donationType === 'direct' ? 'Direct Donation' : 'Product Based'}</td>
            </tr>
          </table>
        </div>
        
        ${itemsHTML}
        
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <table style="width: 100%; color: white;">
            <tr>
              <td style="padding: 5px 0;">Donation Amount:</td>
              <td style="padding: 5px 0; text-align: right; font-size: 16px;">₹${data.donationAmount}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0;">Platform Tip:</td>
              <td style="padding: 5px 0; text-align: right; font-size: 16px;">₹${data.tipAmount}</td>
            </tr>
            <tr style="border-top: 2px solid rgba(255,255,255,0.3);">
              <td style="padding: 10px 0 0 0;"><strong>Total Amount:</strong></td>
              <td style="padding: 10px 0 0 0; text-align: right; font-size: 22px;"><strong>₹${data.totalAmount}</strong></td>
            </tr>
          </table>
        </div>
        
            <div style="background: #e8f5e9; padding: 15px; border-left: 4px solid #4caf50; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #2e7d32;">
            <strong>📄 PDF Receipt Attached</strong><br>
            A detailed receipt has been attached to this email for your records. Please save it for tax filing purposes.
          </p>
        </div>
        
        <div style="margin-top: 30px; padding: 20px; background: #f8f9fa; border-radius: 8px;">
          <h3 style="margin-top: 0; color: #333;">What's Next?</h3>
          <ul style="padding-left: 20px; color: #555;">
            <li>Your donation will be processed within 24-48 hours</li>
            <li>You will receive updates on how your contribution is making an impact</li>
            <li>Keep this receipt for your tax filing records</li>
          </ul>
        </div>
        
        <p style="font-size: 14px; color: #666; margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
          If you have any questions about your donation or need additional documentation, 
          please don't hesitate to contact us at <a href="mailto:${process.env.ORGANIZATION_EMAIL}" style="color: #667eea;">${process.env.ORGANIZATION_EMAIL}</a> 
          or call us at ${process.env.ORGANIZATION_PHONE}.
        </p>
        
        <p style="font-size: 16px; margin-top: 30px;">
          With heartfelt gratitude,<br>
          <strong>${process.env.ORGANIZATION_NAME || 'DWAPARYUG FOUNDATION'}</strong>
        </p>
      </div>
      
      <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
        <p style="margin: 5px 0;">${process.env.ORGANIZATION_NAME || 'DWAPARYUG FOUNDATION'}</p>
        <p style="margin: 5px 0;">${process.env.ORGANIZATION_ADDRESS || ''}</p>
        <p style="margin: 5px 0;">Email: ${process.env.ORGANIZATION_EMAIL || ''} | Phone: ${process.env.ORGANIZATION_PHONE || ''}</p>
        <p style="margin: 15px 0 5px 0;">This is an automated email. Please do not reply to this message.</p>
        <p style="margin: 5px 0;">© ${new Date().getFullYear()} ${process.env.ORGANIZATION_NAME || 'Organization'}. All rights reserved.</p>
      </div>
    </body>
    </html>
  `
}

// Send donation confirmation email with PDF receipt
export async function sendDonationConfirmationEmail(donationId: number): Promise<boolean> {
  try {
    // Fetch complete donation details
    const donationQuery = `
      SELECT 
        d.id,
        d.user_id,
        d.donation_amount,
        d.tip_amount,
        (d.donation_amount + d.tip_amount) as total_amount,
        d.donation_type,
        d.donation_date,
        d.razorpay_payment_id,
        d.donated_on_behalf_of,
        d.donor_message,
        u.full_name,
        u.email,
        c.title as campaign_title,
        po.custom_message,
        po.donor_name as personalization_behalf_of,
        po.donation_purpose,
        po.special_instructions,
        po.donor_name as personalization_donor_name,
        po.donor_country
      FROM donations d
      LEFT JOIN users u ON d.user_id = u.id
      LEFT JOIN campaigns c ON d.campaign_id = c.id
      LEFT JOIN personalization_options po ON po.donation_id = d.id
      WHERE d.id = $1
    `

    const donationResult = await SelectQuery(donationQuery, [donationId])
    console.log("🚀 ~ sendDonationConfirmationEmail ~ donationResult:", donationResult)

    if (!donationResult || donationResult.length === 0) {
      throw new Error('Donation not found')
    }

    const donation = donationResult[0]
    console.log("🚀 ~ sendDonationConfirmationEmail ~ donation:", donation)

    if (!donation.email) {
      console.error('User email not found for donation:', donationId)
      throw new Error('User email not found')
    }

    // Fetch donation items if product-based
    let items: any = []
    if (donation.donation_type === 'product_based') {
      const itemsQuery = `
        SELECT 
          di.quantity,
          di.price_per_unit as price,
          ip.name
        FROM donation_items di
        LEFT JOIN campaign_products cp ON di.campaign_product_id = cp.id
        LEFT JOIN indipendent_products ip ON cp.indipendent_product_id  = ip.id
        WHERE di.donation_id = $1
      `
      items = await SelectQuery(itemsQuery, [donationId])
    }

    const emailData: DonationEmailData = {
      donationId: donation.id,
      userEmail: donation.email,
      userName: donation.full_name || donation.personalization_donor_name || 'Donor',
      campaignTitle: donation.campaign_title || 'General Campaign',
      donationAmount: parseFloat(donation.donation_amount || 0),
      tipAmount: parseFloat(donation.tip_amount || 0),
      totalAmount: parseFloat(donation.total_amount || 0),
      donationType: donation.donation_type,
      donationDate: donation.donation_date,
      razorpayPaymentId: donation.razorpay_payment_id,
      items: items,
      personalization: {
        donatedOnBehalfOf: donation.donated_on_behalf_of || donation.personalization_behalf_of,
        customMessage: donation.donor_message || donation.custom_message,
        donationPurpose: donation.donation_purpose,
        specialInstructions: donation.special_instructions,
        donorCountry: donation.donor_country
      }
    }

    // Generate PDF receipt
    console.log('Generating PDF receipt for donation:', donationId)
    const pdfBuffer = await generateDonationPDFReceipt(emailData)

    // Send email
    console.log('Sending donation confirmation email to:', emailData.userEmail)

    await sendEmail({
      to: emailData.userEmail,
      subject: `Thank You for Your Donation - Receipt #DON-${donationId}`,
      html: generateDonationEmailHTML(emailData),
      attachments: [
        {
          filename: `Donation_Receipt_DON-${donationId}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ]
    })

    console.log(`✅ Donation confirmation email sent successfully to ${emailData.userEmail} for donation ID: ${donationId}`)
    return true
  } catch (error) {
    console.error('Error sending donation confirmation email:', error)
    throw error
  }
}

// Helper function for sending OTP emails
export async function sendOTPEmail(
  recipientEmail: string,
  otp: string,
  recipientName?: string
): Promise<boolean> {
  const emailBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f8f9fa; padding: 30px; }
        .otp-box { background: white; border: 2px dashed #667eea; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px; }
        .otp-code { font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; }
        .footer { background: #343a40; color: white; padding: 20px; text-align: center; border-radius: 0 0 10px 10px; }
        .warning { color: #e74c3c; font-size: 14px; margin-top: 15px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Email Verification</h1>
          <p>Please verify your email address</p>
        </div>
        
        <div class="content">
          <p>Hello ${recipientName || 'User'},</p>
          <p>Thank you for registering with us. To complete your registration, please use the following One-Time Password (OTP):</p>
          
          <div class="otp-box">
            <div class="otp-code">${otp}</div>
          </div>
          
          <p>This OTP is valid for <strong>10 minutes</strong> only. Please do not share this code with anyone.</p>
          
          <div class="warning">
            <strong>Security Notice:</strong> If you did not request this verification, please ignore this email or contact our support team.
          </div>
        </div>
        
        <div class="footer">
          <p>${process.env.ORGANIZATION_NAME || 'Your Organization'}</p>
          <p style="font-size: 12px; margin-top: 10px;">This is an automated message. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `

  return await sendEmail({
    to: recipientEmail,
    subject: 'Email Verification - OTP',
    html: emailBody
  })
}

// Helper function to send 80G certificate email
export async function send80GCertificateEmail(
  recipientEmail: string,
  certificateData: any,
  pdfBuffer: Buffer
): Promise<boolean> {
  try {
    const emailBody = generate80GCertificateEmailBody(certificateData)

    const emailOptions: SendEmailOptions = {
      to: recipientEmail,
      subject: `80G Tax Exemption Certificate - ${certificateData?.certificate_number}`,
      html: emailBody,
      attachments: [{
        filename: `80G_Certificate_${certificateData?.certificate_number.replace(/\//g, '_')}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      }]
    }

    return await sendEmail(emailOptions)
  } catch (error) {
    console.error('Error sending 80G certificate email:', error)
    throw error
  }
}

// Helper function to generate the 80G certificate email body
function generate80GCertificateEmailBody(certificateData: any): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background-color: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
        .content { padding: 20px; }
        .footer { margin-top: 30px; padding: 15px; background-color: #f8f9fa; border-radius: 5px; }
        .amount { font-weight: bold; color: #28a745; font-size: 18px; }
        .certificate-number { font-weight: bold; color: #007bff; }
      </style>
    </head>
    <body>
      <div class="header">
        <h2>80G Tax Exemption Certificate</h2>
        <p>Dear ${certificateData?.donor?.name || 'Donor'},</p>
      </div>
      
      <div class="content">
        <p>Thank you for your generous donation(s). We are pleased to provide you with your 80G tax exemption certificate.</p>
      
        <h3>Certificate Details:</h3>
        <ul>
          <li><strong>Certificate Number:</strong> <span class="certificate-number">${certificateData?.certificate_number}</span></li>
          <li><strong>Financial Year:</strong> ${certificateData?.financial_year}</li>
          <li><strong>Total Donation Amount:</strong> <span class="amount">₹${certificateData?.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></li>
<li><strong>Amount in Words:</strong> ${certificateData?.amount_in_words}</li>
<li><strong>Issue Date:</strong> ${new Date(certificateData?.issue_date).toLocaleDateString('en-IN')}</li>
</ul>
    <p>This certificate is valid for claiming tax deduction under Section 80G of the Income Tax Act, 1961.</p>
  
    <p><strong>Important Notes:</strong></p>
    <ul>
      <li>Please retain this certificate for your tax filing records</li>
      <li>This certificate covers all your donations for the specified financial year</li>
      <li>For any queries regarding this certificate, please contact us</li>
    </ul>
  </div>

  <div class="footer">
    <p><strong>${certificateData?.organization?.name || process.env.ORGANIZATION_NAME}</strong><br>
    ${certificateData?.organization?.address || process.env.ORGANIZATION_ADDRESS}<br>
    Email: ${certificateData?.organization?.email || process.env.ORGANIZATION_EMAIL}<br>
    Phone: ${certificateData?.organization?.phone || process.env.ORGANIZATION_PHONE}<br>
    Website: ${certificateData?.organization?.website || process.env.ORGANIZATION_WEBSITE}</p>
  
    <p style="margin-top: 15px; font-size: 12px; color: #666;">
      This is an automatically generated email. Please do not reply to this email.
    </p>
  </div>
</body>
</html>
`
}