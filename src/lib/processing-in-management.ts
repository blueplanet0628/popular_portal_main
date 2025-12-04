import { supabase } from './supabase';

export interface ProcessingIn {
  id: string;
  notion_id?: string;
  date?: string;
  boxes?: number;
  client?: string;
  exp_certificate?: string;
  ingredients?: string;
  lot_number?: string;
  packaging?: string;
  qty_per_box?: number;
  supplier?: string;
  total?: number;
  weight?: string;
  notion_last_edited?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProcessingInFilters {
  client?: string;
  supplier?: string;
  dateFrom?: string;
  dateTo?: string;
  lotNumber?: string;
}

export async function getProcessingInRecords(filters?: ProcessingInFilters) {
  try {
    let query = supabase
      .from('processing_in')
      .select('*')
      .order('date', { ascending: false });

    if (filters?.client) {
      query = query.ilike('client', `%${filters.client}%`);
    }

    if (filters?.supplier) {
      query = query.ilike('supplier', `%${filters.supplier}%`);
    }

    if (filters?.dateFrom) {
      query = query.gte('date', filters.dateFrom);
    }

    if (filters?.dateTo) {
      query = query.lte('date', filters.dateTo);
    }

    if (filters?.lotNumber) {
      query = query.ilike('lot_number', `%${filters.lotNumber}%`);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing in records:', error);
    return { data: null, error };
  }
}

export async function getProcessingInById(id: string) {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing in record:', error);
    return { data: null, error };
  }
}

export async function createProcessingIn(processingIn: Omit<ProcessingIn, 'id' | 'created_at' | 'updated_at'>) {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .insert([processingIn])
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error creating processing in record:', error);
    return { data: null, error };
  }
}

export async function updateProcessingIn(id: string, updates: Partial<ProcessingIn>) {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating processing in record:', error);
    return { data: null, error };
  }
}

export async function deleteProcessingIn(id: string) {
  try {
    const { error } = await supabase
      .from('processing_in')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error deleting processing in record:', error);
    return { error };
  }
}

export async function getProcessingInStats() {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .select('boxes, total, date');

    if (error) throw error;

    const today = new Date();
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const thisYear = new Date(today.getFullYear(), 0, 1);

    const stats = {
      totalRecords: data?.length || 0,
      totalBoxes: data?.reduce((sum, record) => sum + (record.boxes || 0), 0) || 0,
      totalValue: data?.reduce((sum, record) => sum + (record.total || 0), 0) || 0,
      thisMonth: data?.filter(record => new Date(record.date) >= thisMonth).length || 0,
      thisYear: data?.filter(record => new Date(record.date) >= thisYear).length || 0,
    };

    return { data: stats, error: null };
  } catch (error) {
    console.error('Error fetching processing in stats:', error);
    return { data: null, error };
  }
}

export async function getProcessingInByClient(client: string) {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .select('*')
      .ilike('client', `%${client}%`)
      .order('date', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing in records by client:', error);
    return { data: null, error };
  }
}

export async function getProcessingInBySupplier(supplier: string) {
  try {
    const { data, error } = await supabase
      .from('processing_in')
      .select('*')
      .ilike('supplier', `%${supplier}%`)
      .order('date', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing in records by supplier:', error);
    return { data: null, error };
  }
}