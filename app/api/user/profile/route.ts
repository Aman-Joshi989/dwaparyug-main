
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { UpdateQuery, SelectQuery } from "@/lib/database";
import { z } from "zod";

// Validation schema
const profileUpdateSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  mobileNo: z.string().min(10, "Mobile number must be at least 10 digits"),
});

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { user } = session;
    const body = await req.json();

    // Validate request body
    const validation = profileUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { message: "Validation failed", errors: validation.error.format() },
        { status: 400 }
      );
    }

    const { firstName, lastName, mobileNo } = validation.data;

    // Update user in database
    // We update first_name, last_name, mobile_no and updated_at
    // Email is NOT updated as per requirements
    // Full name is a generated column in the DB, so we don't need to update it

    // Note: The users table has 'mobile_no' column, ensure it matches

    const query = `
      UPDATE users 
      SET 
        first_name = $1, 
        last_name = $2, 
        mobile_no = $3, 
        updated_at = CURRENT_TIMESTAMP
      WHERE email = $4
      RETURNING id, first_name, last_name, email, mobile_no
    `;

    const result = await UpdateQuery(query, [
      firstName,
      lastName,
      mobileNo,
      user.email
    ], ['users']); // Invalidate 'users' cache tag

    if (result.rowCount === 0) {
      return NextResponse.json(
        { message: "User not found or update failed" },
        { status: 404 }
      );
    }

    const updatedUser = result.rows[0];

    return NextResponse.json({
      message: "Profile updated successfully",
      user: updatedUser
    });

  } catch (error: any) {
    console.error("Error updating profile:", error);
    return NextResponse.json(
      { message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { user } = session;

    const userQuery = `
        SELECT id, first_name, last_name, email, mobile_no
        FROM users
        WHERE email = $1
      `;
    const userResult = await SelectQuery(userQuery, [user.email]);

    if (userResult.length === 0) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    const dbUser = userResult[0];

    // Fetch stats
    const statsQuery = `
        SELECT 
            COALESCE(SUM(total_amount), 0) as total_impact,
            COUNT(id) as donation_count,
            COUNT(DISTINCT campaign_id) as campaigns_supported
        FROM donations
        WHERE user_id = $1
      `;
    const statsResult = await SelectQuery(statsQuery, [dbUser.id]);
    const stats = statsResult[0];

    return NextResponse.json({
      user: dbUser,
      stats: {
        totalImpact: parseFloat(stats.total_impact || 0),
        donationCount: parseInt(stats.donation_count || 0),
        campaignsSupported: parseInt(stats.campaigns_supported || 0)
      }
    });

  } catch (error: any) {
    console.error("Error fetching profile:", error);
    return NextResponse.json(
      { message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}
