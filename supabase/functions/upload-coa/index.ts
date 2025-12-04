import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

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

    const formData = await req.formData()

    const orderId = formData.get('orderId') as string
    const coaFile = formData.get('coaFile') as File | null

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'Order ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!coaFile) {
      return new Response(
        JSON.stringify({ error: 'COA file is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Verify the order exists and is in QC status
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('id, status')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: 'Order not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (order.status !== 'qc') {
      return new Response(
        JSON.stringify({ error: 'Order must be in QC status to upload COA' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const bucketName = 'order-documents'

    try {
      const { data: buckets } = await supabaseAdmin.storage.listBuckets()
      const bucketExists = buckets?.some(b => b.name === bucketName)

      if (!bucketExists) {
        await supabaseAdmin.storage.createBucket(bucketName, {
          public: true,
        })
      }
    } catch (error) {
      console.error('Error checking/creating bucket:', error)
    }

    const sanitizeFileName = (fileName: string): string => {
      const ext = fileName.substring(fileName.lastIndexOf('.'))
      const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'))
      const sanitized = nameWithoutExt
        .replace(/[^a-zA-Z0-9\s-]/g, '')
        .replace(/\s+/g, '_')
        .toLowerCase()
      return sanitized ? `${sanitized}${ext}` : `file${ext}`
    }

    let coaUrl: string | null = null

    try {
      const sanitizedFileName = sanitizeFileName(coaFile.name)
      const coaFileName = `orders/${orderId}/coa_${Date.now()}_${sanitizedFileName}`
      const coaBuffer = await coaFile.arrayBuffer()

      const { error: uploadError } = await supabaseAdmin.storage
        .from(bucketName)
        .upload(coaFileName, new Uint8Array(coaBuffer), {
          contentType: coaFile.type,
        })

      if (uploadError) {
        console.error('COA upload error:', uploadError)
        return new Response(
          JSON.stringify({ error: 'Failed to upload COA file' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const { data: { publicUrl } } = supabaseAdmin.storage
        .from(bucketName)
        .getPublicUrl(coaFileName)

      coaUrl = publicUrl

      // Update the order with the COA URL
      const { error: updateError } = await supabaseAdmin
        .from('orders')
        .update({ coa_url: coaUrl })
        .eq('id', orderId)

      if (updateError) {
        console.error('Order update error:', updateError)
        return new Response(
          JSON.stringify({ error: 'Failed to update order with COA URL' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

    } catch (error) {
      console.error('COA upload error:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to upload COA file' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({
        success: true,
        coaUrl: coaUrl,
        message: 'COA uploaded successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})