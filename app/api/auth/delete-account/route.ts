import { NextResponse } from 'next/server'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function POST(request: Request) {
  try {
    // Get the authenticated user from the session
    const authClient = createRouteHandlerClient({ cookies: () => cookies() })
    const { data: authData, error: authErr } = await authClient.auth.getUser()

    if (authErr || !authData?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = authData.user.id

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 })
    }

    // Create service role client to delete the user (only service role can do this)
    const serviceClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    })

    // Delete the user using the admin API
    // This will also trigger the cascade delete for the profile via the trigger
    const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId)

    if (deleteError) {
      console.error('[v0] Error deleting user:', deleteError)
      return NextResponse.json({ error: deleteError.message || 'Failed to delete account' }, { status: 500 })
    }

    // Sign out the user on the client side (they're already deleted server-side)
    await authClient.auth.signOut()

    return NextResponse.json(
      { message: 'Account deleted successfully' },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('[v0] Unexpected error during account deletion:', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 })
  }
}
