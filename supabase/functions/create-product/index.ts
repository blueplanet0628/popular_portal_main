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

    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profileError || callerProfile?.role !== 'admin') {
      return new Response(
        JSON.stringify({ error: 'Only admins can create products' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const formData = await req.formData()
    
    const productName = formData.get('productName') as string
    const category = formData.get('category') as string
    const clientNotionId = formData.get('clientNotionId') as string
    const fdaNdc = formData.get('fdaNdc') as string
    const organic = formData.get('organic') === 'true'
    const status = formData.get('status') as string
    const formulaFile = formData.get('formulaFile') as File | null
    const mmrFile = formData.get('mmrFile') as File | null

    if (!productName) {
      return new Response(
        JSON.stringify({ error: 'Product name is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const productId = crypto.randomUUID()
    const notionId = productId

    const { error: insertError } = await supabaseAdmin
      .from('products')
      .insert({
        id: productId,
        notion_id: notionId,
        product_name: productName,
        category: category || null,
        clients: clientNotionId || null,
        fda_ndc: fdaNdc || null,
        organic: organic,
        status: status || null,
      })

    if (insertError) {
      console.error('Product insert error:', insertError)
      return new Response(
        JSON.stringify({ error: insertError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let formulaUrl: string | null = null
    let mmrUrl: string | null = null

    const bucketName = 'product-documents'
    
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

    if (formulaFile) {
      try {
        const sanitizedFileName = sanitizeFileName(formulaFile.name)
        const formulaFileName = `products/${productId}/formula_${Date.now()}_${sanitizedFileName}`
        const formulaBuffer = await formulaFile.arrayBuffer()
        
        const { error: uploadError } = await supabaseAdmin.storage
          .from('product-documents')
          .upload(formulaFileName, new Uint8Array(formulaBuffer), {
            contentType: formulaFile.type,
          })

        if (uploadError) {
          console.error('Formula upload error:', uploadError)
        } else {
          const { data: { publicUrl } } = supabaseAdmin.storage
            .from('product-documents')
            .getPublicUrl(formulaFileName)
          
          formulaUrl = publicUrl

          const { error: fileRecordError } = await supabaseAdmin
            .from('product_files')
            .insert({
              product_id: productId,
              file_type: 'formula',
              file_path: formulaFileName,
              file_url: formulaUrl,
              file_size: formulaFile.size,
            })

          if (fileRecordError) {
            console.warn('Warning: Could not record formula file entry', fileRecordError)
          }

          const { error: updateError } = await supabaseAdmin
            .from('products')
            .update({ formula_url: formulaUrl })
            .eq('id', productId)

          if (updateError) {
            console.warn('Warning: Could not update product with formula URL', updateError)
          }
        }
      } catch (error) {
        console.error('Error uploading formula file:', error)
      }
    }

    if (mmrFile) {
      try {
        const sanitizedMMRFileName = sanitizeFileName(mmrFile.name)
        const mmrFileName = `products/${productId}/mmr_${Date.now()}_${sanitizedMMRFileName}`
        const mmrBuffer = await mmrFile.arrayBuffer()
        
        const { error: uploadError } = await supabaseAdmin.storage
          .from('product-documents')
          .upload(mmrFileName, new Uint8Array(mmrBuffer), {
            contentType: mmrFile.type,
          })

        if (uploadError) {
          console.error('MMR upload error:', uploadError)
        } else {
          const { data: { publicUrl } } = supabaseAdmin.storage
            .from('product-documents')
            .getPublicUrl(mmrFileName)
          
          mmrUrl = publicUrl

          const { error: fileRecordError } = await supabaseAdmin
            .from('product_files')
            .insert({
              product_id: productId,
              file_type: 'mmr',
              file_path: mmrFileName,
              file_url: mmrUrl,
              file_size: mmrFile.size,
            })

          if (fileRecordError) {
            console.warn('Warning: Could not record MMR file entry', fileRecordError)
          }

          const { error: updateError } = await supabaseAdmin
            .from('products')
            .update({ mmr_url: mmrUrl })
            .eq('id', productId)

          if (updateError) {
            console.warn('Warning: Could not update product with MMR URL', updateError)
          }
        }
      } catch (error) {
        console.error('Error uploading MMR file:', error)
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        productId, 
        notionId,
        formulaUrl,
        mmrUrl,
        message: 'Product created successfully' 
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
