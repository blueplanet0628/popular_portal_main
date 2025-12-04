import { supabase } from './supabase';
import { Database } from '@/types/supabase';

type SOP = Database['public']['Tables']['sops']['Row'];
type SOPInsert = Database['public']['Tables']['sops']['Insert'];
type SOPUpdate = Database['public']['Tables']['sops']['Update'];

/**
 * Fetch all SOPs from the database
 */
export async function fetchSOPs() {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data as SOP[];
}

/**
 * Fetch a single SOP by ID
 */
export async function fetchSOPById(id: string) {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw error;
  return data as SOP;
}

/**
 * Fetch SOPs by product
 */
export async function fetchSOPsByProduct(product: string) {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .eq('product', product)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data as SOP[];
}

/**
 * Fetch SOPs by brand
 */
export async function fetchSOPsByBrand(brand: string) {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .eq('brand', brand)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data as SOP[];
}

/**
 * Fetch approved SOPs only
 */
export async function fetchApprovedSOPs() {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .eq('approved_by_maria', true)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data as SOP[];
}

/**
 * Create a new SOP
 */
export async function createSOP(sop: SOPInsert) {
  const { data, error } = await supabase
    .from('sops')
    .insert(sop)
    .select()
    .single();

  if (error) throw error;
  return data as SOP;
}

/**
 * Update an existing SOP
 */
export async function updateSOP(id: string, updates: SOPUpdate) {
  const { data, error } = await supabase
    .from('sops')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as SOP;
}

/**
 * Delete a SOP
 */
export async function deleteSOP(id: string) {
  const { error } = await supabase
    .from('sops')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

/**
 * Trigger Notion sync
 */
export async function triggerNotionSync() {
  const { data, error } = await supabase.functions.invoke('notion-sync');
  
  if (error) throw error;
  return data;
}

/**
 * Search SOPs by text
 */
export async function searchSOPs(searchTerm: string) {
  const { data, error } = await supabase
    .from('sops')
    .select('*')
    .or(`sop.ilike.%${searchTerm}%,product.ilike.%${searchTerm}%,brand.ilike.%${searchTerm}%,batch_id.ilike.%${searchTerm}%`)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data as SOP[];
}

/**
 * Get SOP statistics
 */
export async function getSOPStats() {
  const { data, error } = await supabase
    .from('sops')
    .select('approved_by_maria, mmr_sop_url');

  if (error) throw error;

  const total = data.length;
  const approved = data.filter(s => s.approved_by_maria).length;
  const pending = total - approved;
  const withDocuments = data.filter(s => s.mmr_sop_url).length;

  return {
    total,
    approved,
    pending,
    withDocuments,
  };
}