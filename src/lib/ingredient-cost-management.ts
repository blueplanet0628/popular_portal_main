import { supabase } from "./supabase";

export interface IngredientCost {
  id: string;
  notion_id: string | null;
  notion_last_edited: string | null;
  ingredient: string;
  price_per_oz: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateIngredientCostData {
  ingredient: string;
  price_per_oz?: number;
}

export interface UpdateIngredientCostData {
  ingredient?: string;
  price_per_oz?: number;
}

/**
 * Get all ingredient costs
 */
export async function getAllIngredientCosts(): Promise<IngredientCost[]> {
  const { data, error } = await supabase
    .from("ingredient_costs")
    .select("*")
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get a single ingredient cost by ID
 */
export async function getIngredientCostById(id: string): Promise<IngredientCost | null> {
  const { data, error } = await supabase
    .from("ingredient_costs")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Get ingredient cost by ingredient name
 */
export async function getIngredientCostByName(ingredient: string): Promise<IngredientCost | null> {
  const { data, error } = await supabase
    .from("ingredient_costs")
    .select("*")
    .eq("ingredient", ingredient)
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
 * Create a new ingredient cost
 */
export async function createIngredientCost(costData: CreateIngredientCostData): Promise<IngredientCost> {
  // Validate required fields
  if (!costData.ingredient) {
    throw new Error("Ingredient name is required");
  }

  if (costData.price_per_oz !== undefined && costData.price_per_oz < 0) {
    throw new Error("Price per oz must be greater than or equal to 0");
  }

  const { data, error } = await supabase
    .from("ingredient_costs")
    .insert([
      {
        ingredient: costData.ingredient,
        price_per_oz: costData.price_per_oz || null,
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
 * Update an existing ingredient cost
 */
export async function updateIngredientCost(
  id: string,
  updates: UpdateIngredientCostData
): Promise<IngredientCost> {
  // Validate price if provided
  if (updates.price_per_oz !== undefined && updates.price_per_oz < 0) {
    throw new Error("Price per oz must be greater than or equal to 0");
  }

  const { data, error } = await supabase
    .from("ingredient_costs")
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
 * Delete an ingredient cost
 */
export async function deleteIngredientCost(id: string): Promise<void> {
  const { error } = await supabase
    .from("ingredient_costs")
    .delete()
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Search ingredient costs by ingredient name
 */
export async function searchIngredientCosts(query: string): Promise<IngredientCost[]> {
  const { data, error } = await supabase
    .from("ingredient_costs")
    .select("*")
    .ilike("ingredient", `%${query}%`)
    .order("ingredient", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get ingredient costs count
 */
export async function getIngredientCostsCount(): Promise<number> {
  const { count, error } = await supabase
    .from("ingredient_costs")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Trigger Notion sync for ingredient costs
 */
export async function triggerIngredientCostsNotionSync() {
  const { data, error } = await supabase.functions.invoke('notion-sync');
  
  if (error) throw error;
  return data;
}

/**
 * Calculate total cost for ingredients
 * @param ingredients Array of {ingredient: string, quantity_oz: number}
 */
export async function calculateIngredientsCost(
  ingredients: Array<{ ingredient: string; quantity_oz: number }>
): Promise<{ total: number; breakdown: Array<{ ingredient: string; quantity_oz: number; price_per_oz: number; subtotal: number }> }> {
  const breakdown = [];
  let total = 0;

  for (const item of ingredients) {
    const cost = await getIngredientCostByName(item.ingredient);
    const pricePerOz = cost?.price_per_oz || 0;
    const subtotal = pricePerOz * item.quantity_oz;

    breakdown.push({
      ingredient: item.ingredient,
      quantity_oz: item.quantity_oz,
      price_per_oz: pricePerOz,
      subtotal,
    });

    total += subtotal;
  }

  return { total, breakdown };
}