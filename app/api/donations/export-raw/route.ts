import { NextRequest, NextResponse } from 'next/server'
import { SelectQuery } from '@/lib/database'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import Papa from 'papaparse'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions)
        if (!session || !session.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Query the Raw Table
        const query = `
            SELECT * 
            FROM donation_payment_requests 
            ORDER BY created_at DESC
        `;

        const rows = await SelectQuery(query, []);

        if (!rows || rows.length === 0) {
            return NextResponse.json({ error: 'No data found' }, { status: 404 })
        }

        // Convert to CSV
        const csv = Papa.unparse(rows);

        return new NextResponse(csv, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="donation_payment_requests_raw_${new Date().toISOString().split('T')[0]}.csv"`
            }
        });

    } catch (error) {
        console.error('Error exporting raw table:', error);
        return NextResponse.json(
            { error: 'Failed to export raw data' },
            { status: 500 }
        );
    }
}
