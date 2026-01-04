import { NextRequest, NextResponse } from 'next/server'
import { generateDonationPDFReceipt, DonationEmailData } from '@/lib/email-service'

export async function GET(request: NextRequest) {
    try {
        const mockData: DonationEmailData = {
            donationId: 1001,
            userEmail: 'test@example.com',
            userName: 'John Doe',
            campaignTitle: 'Education for All',
            donationAmount: 500,
            tipAmount: 50,
            totalAmount: 550,
            donationType: 'direct',
            donationDate: new Date().toISOString(),
            razorpayPaymentId: 'pay_1234567890',
            items: [],
            personalization: {
                donorCountry: 'India'
            }
        }

        console.log('Generating test PDF...')
        const pdfBuffer = await generateDonationPDFReceipt(mockData)

        return new NextResponse(pdfBuffer, {
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': 'attachment; filename="test-receipt.pdf"',
            },
        })
    } catch (error) {
        console.error('Test PDF generation failed:', error)
        return NextResponse.json(
            { error: 'PDF generation failed', details: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        )
    }
}
