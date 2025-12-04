import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
        },
      }
    )

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const ingredientData = await req.json()

    if (!ingredientData.ingredient) {
      return new Response(
        JSON.stringify({ error: 'Ingredient name is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const ingredientId = crypto.randomUUID()

    let customerName = ingredientData.customer
    if (ingredientData.customer && ingredientData.customer.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('company_name')
        .eq('id', ingredientData.customer)
        .single()
      if (profile?.company_name) {
        customerName = profile.company_name
      }
    }

    let supplierNotionId = ingredientData.suppliers
    if (ingredientData.suppliers && ingredientData.suppliers.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      const { data: supplier } = await supabaseAdmin
        .from('suppliers')
        .select('notion_id')
        .eq('id', ingredientData.suppliers)
        .single()
      if (supplier?.notion_id) {
        supplierNotionId = supplier.notion_id
      }
    }

    const dataToInsert = {
      id: ingredientId,
      notion_id: ingredientId,
      status: ingredientData.status || 'APPROVED',
      ...ingredientData,
      customer: customerName,
      suppliers: supplierNotionId,
    }

    const { data, error: insertError } = await supabaseAdmin
      .from('ingredients')
      .insert(dataToInsert)
      .select()
      .single()

    if (insertError) {
      console.error('Ingredient insert error:', insertError)
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        data,
        message: 'Ingredient created successfully' 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
