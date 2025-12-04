import { supabase } from "./supabase";

// =====================================================
// DROPDOWN OPTIONS INTERFACES
// =====================================================

export interface Customer {
  id: string;
  contact_name: string;
  email: string;
}

export interface Supplier {
  id: string;
  supplier_name: string;
}

// =====================================================
// PACKAGING INTERFACES
// =====================================================

export interface Packaging {
  id: string;
  notion_id: string | null;
  notion_last_edited: string | null;
  packaging: string;
  boxes: number | null;
  customer: string | null;
  description: string | null;
  lot_number: string | null;
  qty_per_box: number | null;
  received: string | null;
  stock: number | null;
  suppliers: string | null;
  total: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePackagingData {
  packaging: string;
  boxes?: number;
  customer?: string;
  description?: string;
  lot_number?: string;
  qty_per_box?: number;
  received?: string;
  stock?: number;
  suppliers?: string;
  total?: number;
  notion_id?: string;
}

export interface UpdatePackagingData {
  packaging?: string;
  boxes?: number;
  customer?: string;
  description?: string;
  lot_number?: string;
  qty_per_box?: number;
  received?: string;
  stock?: number;
  suppliers?: string;
  total?: number;
  notion_id?: string;
}

// =====================================================
// INGREDIENTS INTERFACES
// =====================================================

export interface Ingredient {
  id: string;
  notion_id: string | null;
  notion_last_edited: string | null;
  ingredient: string;
  customer: string | null;
  inci: string | null;
  lot_number: string | null;
  quantity_available_oz: number | null;
  remaining_stock: number | null;
  status: string | null;
  stock_used: number | null;
  exp_certificate: string | null;
  suppliers: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateIngredientData {
  ingredient: string;
  customer?: string;
  inci?: string;
  lot_number?: string;
  quantity_available_oz?: number;
  remaining_stock?: number;
  status?: string;
  stock_used?: number;
  exp_certificate?: string;
  suppliers?: string;
  notion_id?: string;
}

export interface UpdateIngredientData {
  ingredient?: string;
  customer?: string;
  inci?: string;
  lot_number?: string;
  quantity_available_oz?: number;
  remaining_stock?: number;
  status?: string;
  stock_used?: number;
  exp_certificate?: string;
  suppliers?: string;
  notion_id?: string;
}

// =====================================================
// DROPDOWN FETCH FUNCTIONS
// =====================================================

/**
 * Get all customers (from profiles table)
 */
export async function getCustomersForDropdown(): Promise<Customer[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, contact_name, email")
    .eq("is_active", true)
    .order("contact_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get all suppliers
 */
export async function getSuppliersForDropdown(): Promise<Supplier[]> {
  const { data, error } = await supabase
    .from("suppliers")
    .select("id, supplier_name")
    .order("supplier_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

// =====================================================
// PACKAGING FUNCTIONS
// =====================================================

/**
 * Get all packaging items
 */
export async function getAllPackaging(): Promise<Packaging[]> {
  const { data, error } = await supabase
    .from("packaging")
    .select("*")
    .order("packaging", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get a single packaging item by ID
 */
export async function getPackagingById(id: string): Promise<Packaging | null> {
  const { data, error } = await supabase
    .from("packaging")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Search packaging by name, customer, or supplier
 */
export async function searchPackaging(query: string): Promise<Packaging[]> {
  const { data, error } = await supabase
    .from("packaging")
    .select("*")
    .or(`packaging.ilike.%${query}%,customer.ilike.%${query}%,suppliers.ilike.%${query}%,description.ilike.%${query}%`)
    .order("packaging", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Create a new packaging item via edge function
 * Automatically sets notion_id to the generated UUID
 */
export async function createPackaging(packagingData: CreatePackagingData): Promise<Packaging> {
  if (!packagingData.packaging) {
    throw new Error("Packaging name is required");
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-packaging`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(packagingData),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create packaging");
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || "Failed to create packaging");
  }

  return result.data;
}

/**
 * Update an existing packaging item
 */
export async function updatePackaging(
  id: string,
  updates: UpdatePackagingData
): Promise<Packaging> {
  return updateInventoryItem<Packaging>({
    type: 'packaging',
    id,
    updates,
  });
}

/**
 * Delete a packaging item
 */
export async function deletePackaging(id: string): Promise<void> {
  await deleteInventoryItem({ type: 'packaging', id });
}

/**
 * Get packaging items with low stock (stock < qty_per_box)
 */
export async function getLowStockPackaging(): Promise<Packaging[]> {
  const { data, error } = await supabase
    .from("packaging")
    .select("*")
    .not("stock", "is", null)
    .not("qty_per_box", "is", null)
    .order("packaging", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  // Filter in JavaScript since Supabase doesn't support column comparison directly
  return (data || []).filter(item => 
    item.stock !== null && 
    item.qty_per_box !== null && 
    item.stock < item.qty_per_box
  );
}

/**
 * Get packaging count
 */
export async function getPackagingCount(): Promise<number> {
  const { count, error } = await supabase
    .from("packaging")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

// =====================================================
// INGREDIENTS FUNCTIONS
// =====================================================

/**
 * Get all ingredients
 */
export async function getAllIngredients(): Promise<Ingredient[]> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get a single ingredient by ID
 */
export async function getIngredientById(id: string): Promise<Ingredient | null> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Search ingredients by name, INCI, customer, or supplier
 */
export async function searchIngredients(query: string): Promise<Ingredient[]> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .or(`ingredient.ilike.%${query}%,inci.ilike.%${query}%,customer.ilike.%${query}%,suppliers.ilike.%${query}%`)
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Create a new ingredient via edge function
 * Automatically sets notion_id to the generated UUID and status to APPROVED
 */
export async function createIngredient(ingredientData: CreateIngredientData): Promise<Ingredient> {
  if (!ingredientData.ingredient) {
    throw new Error("Ingredient name is required");
  }

  const dataToInsert = {
    ...ingredientData,
    status: ingredientData.status || "APPROVED",
  };

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-ingredient`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(dataToInsert),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to create ingredient");
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || "Failed to create ingredient");
  }

  return result.data;
}

/**
 * Update an existing ingredient
 */
export async function updateIngredient(
  id: string,
  updates: UpdateIngredientData
): Promise<Ingredient> {
  return updateInventoryItem<Ingredient>({
    type: 'ingredient',
    id,
    updates,
  });
}

/**
 * Delete an ingredient
 */
export async function deleteIngredient(id: string): Promise<void> {
  await deleteInventoryItem({ type: 'ingredient', id });
}

/**
 * Get ingredients with low or depleted stock (remaining_stock <= 0)
 */
export async function getLowStockIngredients(): Promise<Ingredient[]> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .not("remaining_stock", "is", null)
    .lte("remaining_stock", 0)
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get ingredients by status
 */
export async function getIngredientsByStatus(status: string): Promise<Ingredient[]> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .eq("status", status)
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get ingredients count
 */
export async function getIngredientsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("ingredients")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

interface InventoryUpdatePayload {
  type: 'packaging' | 'ingredient';
  id: string;
  updates: Record<string, unknown>;
}

interface InventoryDeletePayload {
  type: 'packaging' | 'ingredient';
  id: string;
}

async function updateInventoryItem<T>({ type, id, updates }: InventoryUpdatePayload): Promise<T> {
  let normalizedUpdates: Record<string, unknown> = { ...updates };

  if (type === 'ingredient') {
    const ingredientUpdates = normalizedUpdates as {
      quantity_available_oz?: number | null;
      remaining_stock?: number | null;
    };
    const hasQuantity = Object.prototype.hasOwnProperty.call(ingredientUpdates, 'quantity_available_oz') && ingredientUpdates.quantity_available_oz !== undefined;
    const hasRemaining = Object.prototype.hasOwnProperty.call(ingredientUpdates, 'remaining_stock') && ingredientUpdates.remaining_stock !== undefined;

    if (hasQuantity && !hasRemaining) {
      ingredientUpdates.remaining_stock = ingredientUpdates.quantity_available_oz ?? null;
    } else if (!hasQuantity && hasRemaining) {
      ingredientUpdates.quantity_available_oz = ingredientUpdates.remaining_stock ?? null;
    }

    normalizedUpdates = { ...normalizedUpdates, ...ingredientUpdates };
  }

  const sanitizedUpdates = Object.fromEntries(
    Object.entries(normalizedUpdates).filter(([, value]) => value !== undefined)
  );

  if (Object.keys(sanitizedUpdates).length === 0) {
    throw new Error('No updates provided');
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-inventory-stock`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ type, id, updates: sanitizedUpdates }),
  });

  let parsed: { success?: boolean; data?: T; error?: string } | null = null;
  try {
    parsed = await response.json();
  } catch (error) {
    // ignore JSON parse errors, handled below
  }

  if (!response.ok) {
    throw new Error(parsed?.error || 'Failed to update inventory');
  }

  if (!parsed?.success || !parsed.data) {
    throw new Error(parsed?.error || 'Failed to update inventory');
  }

  return parsed.data as T;
}

async function deleteInventoryItem({ type, id }: InventoryDeletePayload): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-inventory-item`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ type, id }),
  });

  let parsed: { success?: boolean; error?: string } | null = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(parsed?.error || 'Failed to delete inventory item');
  }

  if (!parsed?.success) {
    throw new Error(parsed?.error || 'Failed to delete inventory item');
  }
}

// =====================================================
// UTILITY FUNCTIONS
// =====================================================

/**
 * Determine packaging stock status
 * Returns 'low' if stock < qty_per_box, otherwise 'good'
 */
export function getPackagingStockStatus(item: Packaging): 'low' | 'good' {
  if (item.stock === null || item.qty_per_box === null) {
    return 'good';
  }
  return item.stock < item.qty_per_box ? 'low' : 'good';
}

/**
 * Determine ingredient stock status
 * Returns 'critical' if remaining_stock <= 0, otherwise 'good'
 */
export function getIngredientStockStatus(item: Ingredient): 'critical' | 'good' {
  if (item.remaining_stock === null) {
    return 'good';
  }
  return item.remaining_stock <= 0 ? 'critical' : 'good';
}

/**
 * Format date for display
 */
export function formatDate(dateString: string | null): string {
  if (!dateString) return 'N/A';
  
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  } catch {
    return 'Invalid Date';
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
 * Resolve supplier notion_ids to supplier names
 * Handles comma-separated notion_ids or single notion_id
 */
export async function resolveSupplierNames(suppliersString: string | null): Promise<string> {
  if (!suppliersString || suppliersString.trim() === '') {
    return 'N/A';
  }

  try {
    // Split by comma and trim to handle multiple suppliers
    const notionIds = suppliersString.split(',').map(id => id.trim()).filter(id => id);
    
    if (notionIds.length === 0) {
      return 'N/A';
    }

    // Query by notion_id (not UUID id)
    if (notionIds.length > 1) {
      const { data, error } = await supabase
        .from('suppliers')
        .select('notion_id, supplier_name')
        .in('notion_id', notionIds);

      if (error || !data) {
        return 'N/A';
      }

      // Return comma-separated supplier names in the order they were provided
      return notionIds
        .map(id => data.find(s => s.notion_id === id)?.supplier_name)
        .filter(Boolean)
        .join(', ') || 'N/A';
    } else {
      // Single supplier - query by notion_id
      const { data, error } = await supabase
        .from('suppliers')
        .select('supplier_name')
        .eq('notion_id', notionIds[0])
        .single();

      return data?.supplier_name || 'N/A';
    }
  } catch (error) {
    console.error('Error resolving supplier names:', error);
    return 'N/A';
  }
}