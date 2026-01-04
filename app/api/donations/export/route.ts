import { NextRequest, NextResponse } from 'next/server'
import { SelectQuery } from '@/lib/database'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import Papa from 'papaparse'

// Force dynamic to prevent caching of the export
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
    try {
        // Check authentication
        const session = await getServerSession(authOptions)

        if (!session || !session.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            )
        }

        const { searchParams } = new URL(request.url);

        const search = searchParams.get('search');
        const campaignId = searchParams.get('campaign_id');
        const userId = searchParams.get('user_id');
        const donationType = searchParams.get('donation_type');
        const minAmount = searchParams.get('min_amount');
        const maxAmount = searchParams.get('max_amount');
        const isPublic = searchParams.get('is_public');
        const impactGenerated = searchParams.get('impact_generated');
        const startDate = searchParams.get('start_date');
        const endDate = searchParams.get('end_date');
        const sortBy = searchParams.get('sortBy') || 'donation_date';
        const sortOrder = searchParams.get('sortOrder') || 'DESC';

        let whereClause = " AND dpr.status = 'paid'"; // PRIMARY FILTER: Only Paid Requests
        const params: any[] = [];
        let paramIndex = 1;

        // Search: check donor name (User) or Campaign Title
        if (search) {
            whereClause += ` AND (CONCAT(u.first_name, ' ', u.last_name) ILIKE $${paramIndex} OR c.title ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        if (campaignId) {
            whereClause += ` AND dpr.campaign_id = $${paramIndex}`;
            params.push(parseInt(campaignId));
            paramIndex++;
        }

        if (userId) {
            whereClause += ` AND dpr.user_id = $${paramIndex}`;
            params.push(parseInt(userId));
            paramIndex++;
        }

        if (donationType && donationType !== 'all') {
            whereClause += ` AND dpr.donation_type = $${paramIndex}`;
            params.push(donationType);
            paramIndex++;
        }

        if (minAmount) {
            whereClause += ` AND dpr.amount >= $${paramIndex}`;
            params.push(parseFloat(minAmount));
            paramIndex++;
        }

        if (maxAmount) {
            whereClause += ` AND dpr.amount <= $${paramIndex}`;
            params.push(parseFloat(maxAmount));
            paramIndex++;
        }

        if (isPublic !== null && isPublic !== '') {
            if (isPublic === 'true') {
                whereClause += ` AND d.is_public = true`;
            } else {
                whereClause += ` AND (d.is_public = false OR d.is_public IS NULL)`;
            }
        }

        if (impactGenerated !== null && impactGenerated !== '') {
            if (impactGenerated === 'true') {
                whereClause += ` AND d.impact_generated = true`;
            } else {
                whereClause += ` AND (d.impact_generated = false OR d.impact_generated IS NULL)`;
            }
        }

        if (startDate) {
            whereClause += ` AND dpr.created_at >= $${paramIndex}`;
            params.push(startDate);
            paramIndex++;
        }

        if (endDate) {
            whereClause += ` AND dpr.created_at <= $${paramIndex}`;
            params.push(endDate);
            paramIndex++;
        }

        const allowedSortColumns = [
            'donation_amount', 'total_amount', 'donation_date',
            'donation_type', 'donor_name', 'campaign_title', 'created_at'
        ];
        const validSortBy = allowedSortColumns.includes(sortBy) ? sortBy : 'donation_date';
        const validSortOrder = ['ASC', 'DESC'].includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

        // Query Source: donation_payment_requests (dpr) is the Truth for Payments
        // Fetch ALL matching donations
        const query = `
      SELECT 
        dpr.id as payment_id,
        CONCAT(u.first_name, ' ', u.last_name) as donor_name,
        u.email as donor_email,
        u.mobile_no as donor_mobile,
        c.title as campaign_title,
        cc.name as campaign_category,
        dpr.amount as total_amount, 
        dpr.donation_type,
        dpr.created_at as donation_date,
        dpr.razorpay_order_id,
        COALESCE(d.razorpay_payment_id, 'Pending') as razorpay_payment_id,
        COALESCE(d.donation_amount, dpr.amount) as donation_amount,
        COALESCE(d.tip_amount, 0) as tip_amount,
        COALESCE(d.is_public, false) as is_public,
        COALESCE(d.donated_on_behalf_of, '') as donated_on_behalf_of,
        COALESCE(d.donor_message, '') as donor_message,
        COALESCE(d.impact_generated, false) as impact_generated,
        COALESCE(d.beneficiaries_reached, 0) as beneficiaries_reached,
        CASE WHEN d.id IS NOT NULL THEN 'Verified' ELSE 'Unreconciled' END as status
      FROM donation_payment_requests dpr
      LEFT JOIN donations d ON d.donation_payment_request_id = dpr.id
      LEFT JOIN users u ON dpr.user_id = u.id
      LEFT JOIN campaigns c ON dpr.campaign_id = c.id
      LEFT JOIN campaign_categories cc ON c.category_id = cc.id
      WHERE 1=1 ${whereClause}
      ORDER BY 
        CASE 
          WHEN '${validSortBy}' = 'donor_name' THEN CONCAT(u.first_name, ' ', u.last_name)
          WHEN '${validSortBy}' = 'campaign_title' THEN c.title
          ELSE NULL
        END ${validSortOrder},
        CASE 
          WHEN '${validSortBy}' = 'donation_amount' THEN dpr.amount
          WHEN '${validSortBy}' = 'total_amount' THEN dpr.amount
          ELSE NULL
        END ${validSortOrder},
        CASE 
          WHEN '${validSortBy}' = 'donation_date' THEN dpr.created_at
          WHEN '${validSortBy}' = 'created_at' THEN dpr.created_at
          ELSE NULL
        END ${validSortOrder},
        dpr.created_at DESC
    `;

        const donations = await SelectQuery(query, params);

        // Format for CSV
        const csvData = donations.map((row: any) => ({
            'Donor Name': row.donor_name || 'Anonymous',
            'Campaign': row.campaign_title || '',
            'Amount': row.total_amount,
            'Type': row.donation_type === 'product_based' ? 'Product' : 'Direct',
            'Donation Date': new Date(row.donation_date).toLocaleString('en-IN')
        }));

        const csv = Papa.unparse(csvData);

        // Create response with CSV headers
        return new NextResponse(csv, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="donations_${new Date().toISOString().split('T')[0]}.csv"`
            }
        });

    } catch (error) {
        console.error('Error exporting donations:', error);
        return NextResponse.json(
            { error: 'Failed to export donations' },
            { status: 500 }
        );
    }
}
