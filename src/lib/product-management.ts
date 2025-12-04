import { supabase } from "./supabase";

export interface Product {
  id: string;
  notion_id: string | null;
  notion_last_edited: string | null;
  product_name: string;
  category: string | null;
  clients: string | null;
  fda_ndc: string | null;
  formula_url: string | null;
  mmr_url: string | null;
  organic: boolean;
  status: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateProductData {
  product_name: string;
  category?: string;
  clients?: string;
  fda_ndc?: string;
  formula_url?: string;
  mmr_url?: string;
  organic?: boolean;
  status?: string;
}

export interface UpdateProductData {
  product_name?: string;
  category?: string;
  clients?: string;
  fda_ndc?: string;
  formula_url?: string;
  mmr_url?: string;
  organic?: boolean;
  status?: string;
}

/**
 * Get all products
 */
export async function getAllProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("product_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get products available for the current authenticated customer
 * Filters by matching customer's notion_id with products' clients field
 */
export async function getCustomerProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .rpc("get_customer_products");

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Filter products by user's notion_id
 * Checks if the product's clients field contains the user's notion_id
 * @param products - Array of products to filter
 * @param userNotionId - The user's notion_id from profiles table
 * @returns Filtered array of products matching the user's notion_id
 */
export function filterProductsByUserNotionId(products: Product[], userNotionId: string | null): Product[] {
  if (!userNotionId) {
    return [];
  }

  return products.filter((product) => {
    if (!product.clients) {
      return false;
    }

    // Split clients field by comma and trim whitespace
    const clientIds = product.clients
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    // Check if user's notion_id is in the product's clients
    return clientIds.includes(userNotionId);
  });
}

/**
 * Get a single product by ID
 */
export async function getProductById(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Get product by product name
 */
export async function getProductByName(productName: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("product_name", productName)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No rows returned
      return null;
    }
    throw new Error(error.message);
  }

  return data;
}

/**
 * Get products by category
 */
export async function getProductsByCategory(category: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("category", category)
    .order("product_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get products by status
 */
export async function getProductsByStatus(status: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("status", status)
    .order("product_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get organic products
 */
export async function getOrganicProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("organic", true)
    .order("product_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Create a new product
 */
export async function createProduct(productData: CreateProductData): Promise<Product> {
  // Validate required fields
  if (!productData.product_name) {
    throw new Error("Product name is required");
  }

  const { data, error } = await supabase
    .from("products")
    .insert([
      {
        product_name: productData.product_name,
        category: productData.category || null,
        clients: productData.clients || null,
        fda_ndc: productData.fda_ndc || null,
        formula_url: productData.formula_url || null,
        mmr_url: productData.mmr_url || null,
        organic: productData.organic || false,
        status: productData.status || null,
      },
    ])
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Update an existing product
 */
export async function updateProduct(
  id: string,
  updates: UpdateProductData
): Promise<Product> {
  const { data, error } = await supabase
    .from("products")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Delete a product
 */
export async function deleteProduct(id: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-product`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id }),
  });

  let parsed: { success?: boolean; error?: string } | null = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(parsed?.error || 'Failed to delete product');
  }

  if (!parsed?.success) {
    throw new Error(parsed?.error || 'Failed to delete product');
  }
}

/**
 * Search products by name, category, clients, or FDA-NDC
 */
export async function searchProducts(query: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .or(`product_name.ilike.%${query}%,category.ilike.%${query}%,clients.ilike.%${query}%,fda_ndc.ilike.%${query}%`)
    .order("product_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get products count
 */
export async function getProductsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get active products count
 */
export async function getActiveProductsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true })
    .in("status", ["Active", "Approved"]);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get organic products count
 */
export async function getOrganicProductsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true })
    .eq("organic", true);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get unique categories count
 */
export async function getCategoriesCount(): Promise<number> {
  const { data, error } = await supabase
    .from("products")
    .select("category")
    .not("category", "is", null);

  if (error) {
    throw new Error(error.message);
  }

  const uniqueCategories = new Set(data?.map(item => item.category));
  return uniqueCategories.size;
}

/**
 * Get all unique categories
 */
export async function getAllCategories(): Promise<string[]> {
  const { data, error } = await supabase
    .from("products")
    .select("category")
    .not("category", "is", null)
    .order("category", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const uniqueCategories = Array.from(new Set(data?.map(item => item.category).filter(Boolean)));
  return uniqueCategories as string[];
}

/**
 * Get all unique statuses
 */
export async function getAllStatuses(): Promise<string[]> {
  const { data, error } = await supabase
    .from("products")
    .select("status")
    .not("status", "is", null)
    .order("status", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const uniqueStatuses = Array.from(new Set(data?.map(item => item.status).filter(Boolean)));
  return uniqueStatuses as string[];
}

/**
 * Trigger Notion sync for products
 */
export async function triggerProductsNotionSync() {
  const { data, error } = await supabase.functions.invoke('notion-sync');
  
  if (error) throw error;
  return data;
}

/**
 * Resolve client notion_ids to brand names
 * @param clientsString - Single or comma-separated notion_id strings
 * @returns Comma-separated brand names or 'N/A' if not found
 */
export async function resolveClientNames(clientsString: string | null): Promise<string> {
  if (!clientsString || clientsString.trim() === '') {
    return 'N/A';
  }

  try {
    const clientIds = clientsString
      .split(',')
      .map(id => id.trim())
      .filter(id => id.length > 0);

    if (clientIds.length === 0) {
      return 'N/A';
    }

    // Query clients by notion_id
    const { data, error } = await supabase
      .from('clients')
      .select('notion_id, brand_name')
      .in('notion_id', clientIds);

    if (error) {
      console.error('Error resolving client names:', error);
      return 'N/A';
    }

    if (!data || data.length === 0) {
      return 'N/A';
    }

    // Create a map for quick lookup
    const clientMap = new Map(data.map(c => [c.notion_id, c.brand_name]));

    // Return brand names in the original order
    const resolvedNames = clientIds
      .map(id => clientMap.get(id))
      .filter((name): name is string => name !== undefined);

    return resolvedNames.length > 0 ? resolvedNames.join(', ') : 'N/A';
  } catch (error) {
    console.error('Error in resolveClientNames:', error);
    return 'N/A';
  }
}

/**
 * Extract first file URL from comma-separated URLs
 */
export function extractFirstFileUrl(fileUrls: string | null): string | null {
  if (!fileUrls) return null;
  const urls = fileUrls.split(',').map(url => url.trim());
  return urls[0] || null;
}

/**
 * Open file in new browser tab
 */
export function openFileInBrowser(fileUrls: string | null): void {
  const url = extractFirstFileUrl(fileUrls);
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    throw new Error('No file URL available');
  }
}

/**
 * Get all clients from profiles table
 */
export async function getClients(): Promise<Array<{ notion_id: string; brand_name: string; email: string }>> {
  const { data, error } = await supabase
    .from('clients')
    .select('notion_id, brand_name, email')
    .order('brand_name', { ascending: true });

  if (error) {
    console.error('Error fetching clients:', error);
    return [];
  }

  return data || [];
}

/**
 * Interface for product creation with files
 */
export interface CreateProductWithFilesData {
  productName: string;
  category?: string;
  clientNotionId?: string;
  fdaNdc?: string;
  organic?: boolean;
  status?: string;
  formulaFile?: File;
  mmrFile?: File;
}

/**
 * Create a new product with file uploads
 */
export async function createProductWithFiles(
  productData: CreateProductWithFilesData
): Promise<Product> {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    throw new Error('You must be logged in to create products');
  }

  const formData = new FormData();
  formData.append('productName', productData.productName);
  if (productData.category) formData.append('category', productData.category);
  if (productData.clientNotionId) formData.append('clientNotionId', productData.clientNotionId);
  if (productData.fdaNdc) formData.append('fdaNdc', productData.fdaNdc);
  formData.append('organic', (productData.organic || false).toString());
  if (productData.status) formData.append('status', productData.status);
  if (productData.formulaFile) formData.append('formulaFile', productData.formulaFile);
  if (productData.mmrFile) formData.append('mmrFile', productData.mmrFile);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const response = await fetch(
    `${supabaseUrl}/functions/v1/create-product`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || `Failed to create product (status: ${response.status})`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || 'Failed to create product');
  }

  return {
    id: result.productId,
    notion_id: result.notionId,
    notion_last_edited: null,
    product_name: productData.productName,
    category: productData.category || null,
    clients: productData.clientNotionId || null,
    fda_ndc: productData.fdaNdc || null,
    formula_url: result.formulaUrl || null,
    mmr_url: result.mmrUrl || null,
    organic: productData.organic || false,
    status: productData.status || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}