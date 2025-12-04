import { supabase } from './supabase';

export interface ProcessingOut {
  id: string;
  notion_id?: string;
  date?: string;
  cases?: number;
  exp?: string;
  invoice_number?: string;
  order_id?: string;
  product?: string;
  qty?: number;
  untitled_database?: string;
  notion_last_edited?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProcessingOutFilters {
  orderID?: string;
  product?: string;
  dateFrom?: string;
  dateTo?: string;
  invoiceNumber?: string;
}

export async function getProcessingOutRecords(filters?: ProcessingOutFilters) {
  try {
    let query = supabase
      .from('processing_out')
      .select('*')
      .order('date', { ascending: false });

    if (filters?.orderID) {
      query = query.ilike('order_id', `%${filters.orderID}%`);
    }

    if (filters?.product) {
      query = query.ilike('product', `%${filters.product}%`);
    }

    if (filters?.dateFrom) {
      query = query.gte('date', filters.dateFrom);
    }

    if (filters?.dateTo) {
      query = query.lte('date', filters.dateTo);
    }

    if (filters?.invoiceNumber) {
      query = query.ilike('invoice_number', `%${filters.invoiceNumber}%`);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing out records:', error);
    return { data: null, error };
  }
}

export async function getProcessingOutById(id: string) {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing out record:', error);
    return { data: null, error };
  }
}

export async function createProcessingOut(processingOut: Omit<ProcessingOut, 'id' | 'created_at' | 'updated_at'>) {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .insert([processingOut])
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error creating processing out record:', error);
    return { data: null, error };
  }
}

export async function updateProcessingOut(id: string, updates: Partial<ProcessingOut>) {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating processing out record:', error);
    return { data: null, error };
  }
}

export async function deleteProcessingOut(id: string) {
  try {
    const { error } = await supabase
      .from('processing_out')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error deleting processing out record:', error);
    return { error };
  }
}

export async function getProcessingOutStats() {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .select('cases, qty, date');

    if (error) throw error;

    const today = new Date();
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const thisYear = new Date(today.getFullYear(), 0, 1);

    const stats = {
      totalRecords: data?.length || 0,
      totalCases: data?.reduce((sum, record) => sum + (record.cases || 0), 0) || 0,
      totalQty: data?.reduce((sum, record) => sum + (record.qty || 0), 0) || 0,
      thisMonth: data?.filter(record => new Date(record.date) >= thisMonth).length || 0,
      thisYear: data?.filter(record => new Date(record.date) >= thisYear).length || 0,
    };

    return { data: stats, error: null };
  } catch (error) {
    console.error('Error fetching processing out stats:', error);
    return { data: null, error };
  }
}

export async function getProcessingOutByOrderId(orderId: string) {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .select('*')
      .ilike('order_id', `%${orderId}%`)
      .order('date', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing out records by order ID:', error);
    return { data: null, error };
  }
}

export async function getProcessingOutByProduct(product: string) {
  try {
    const { data, error } = await supabase
      .from('processing_out')
      .select('*')
      .ilike('product', `%${product}%`)
      .order('date', { ascending: false });

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching processing out records by product:', error);
    return { data: null, error };
  }
}