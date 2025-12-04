import { supabase } from "./supabase";

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  company_name: string | null;
  contact_name: string | null;
  phone: string | null;
  shipping_address: string | null;
  clients_id: string | null;
  brand_name: string | null;
  avatar_url: string | null;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
  last_sign_in_at?: string | null;
}

export interface CreateUserData {
  email: string;
  password: string;
  role: string;
  contactName?: string;
  phone?: string;
  shippingAddress?: string;
  brandName?: string;
}

/**
 * Get all users (admin only)
 */
export async function getAllUsers(): Promise<UserProfile[]> {
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (profilesError) {
    throw new Error(profilesError.message);
  }

  if (!profiles || profiles.length === 0) {
    return [];
  }

  // Get brand names from clients table
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("notion_id, brand_name");

  if (clientsError) {
    console.warn("Warning: Could not fetch brand names", clientsError);
  }

  // Create a map of notion_id -> brand_name for fast lookup
  const brandMap = new Map(
    (clients || []).map((client) => [client.notion_id, client.brand_name])
  );

  // Merge brand_name into profiles
  return profiles.map((profile) => ({
    ...profile,
    brand_name: profile.notion_id ? brandMap.get(profile.notion_id) || null : null,
  }));
}

/**
 * Get a single user by ID
 */
export async function getUserById(userId: string): Promise<UserProfile | null> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  if (!profile) {
    return null;
  }

  // Get brand name from clients table if notion_id exists
  let brandName = null;
  if (profile.notion_id) {
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("brand_name")
      .eq("notion_id", profile.notion_id)
      .single();

    if (!clientError && client) {
      brandName = client.brand_name;
    }
  }

  return {
    ...profile,
    brand_name: brandName,
  };
}

/**
 * Update user role (admin only)
 */
export async function updateUserRole(
  userId: string,
  newRole: string
): Promise<void> {
  const { error } = await supabase.rpc("update_user_role", {
    user_id: userId,
    new_role: newRole,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Update user status (activate/deactivate)
 */
export async function updateUserStatus(
  userId: string,
  isActive: boolean
): Promise<void> {
  const functionName = isActive ? "activate_user" : "deactivate_user";
  
  const { error } = await supabase.rpc(functionName, {
    user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Delete user (admin only)
 * Note: This permanently deletes the user from the system
 */
export async function deleteUser(userId: string): Promise<void> {
  // Get current user
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) {
    throw new Error("You must be logged in to delete users");
  }

  // Call Edge Function to delete user (with service role privileges)
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const response = await fetch(
    `${supabaseUrl}/functions/v1/delete-user`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ userId }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || `Failed to delete user (status: ${response.status})`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || "Failed to delete user");
  }
}

/**
 * Create a new user (admin only)
 */
export async function createUser(userData: CreateUserData): Promise<void> {
  // Get current session for authorization
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("You must be logged in to create users");
  }

  // Call Edge Function to create user
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const response = await fetch(
    `${supabaseUrl}/functions/v1/create-user`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
        role: userData.role,
        contactName: userData.contactName,
        phone: userData.phone,
        shippingAddress: userData.shippingAddress,
        brandName: userData.brandName,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || `Failed to create user (status: ${response.status})`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || "Failed to create user");
  }
}

/**
 * Update user profile information
 */
export async function updateUserProfile(
  userId: string,
  updates: Partial<{
    contact_name: string;
    company_name: string;
    phone: string;
    shipping_address: string;
    clients_id: string;
    avatar_url: string;
  }>
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Get users by role
 */
export async function getUsersByRole(role: string): Promise<UserProfile[]> {
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*")
    .eq("role", role)
    .order("created_at", { ascending: false });

  if (profilesError) {
    throw new Error(profilesError.message);
  }

  if (!profiles || profiles.length === 0) {
    return [];
  }

  // Get brand names from clients table
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("notion_id, brand_name");

  if (clientsError) {
    console.warn("Warning: Could not fetch brand names", clientsError);
  }

  // Create a map of notion_id -> brand_name for fast lookup
  const brandMap = new Map(
    (clients || []).map((client) => [client.notion_id, client.brand_name])
  );

  // Merge brand_name into profiles
  return profiles.map((profile) => ({
    ...profile,
    brand_name: profile.notion_id ? brandMap.get(profile.notion_id) || null : null,
  }));
}

/**
 * Get active users count
 */
export async function getActiveUsersCount(): Promise<number> {
  const { count, error } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Search users by query
 */
export async function searchUsers(query: string): Promise<UserProfile[]> {
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*")
    .or(
      `email.ilike.%${query}%,contact_name.ilike.%${query}%,company_name.ilike.%${query}%`
    )
    .order("created_at", { ascending: false });

  if (profilesError) {
    throw new Error(profilesError.message);
  }

  if (!profiles || profiles.length === 0) {
    return [];
  }

  // Get brand names from clients table
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("notion_id, brand_name");

  if (clientsError) {
    console.warn("Warning: Could not fetch brand names", clientsError);
  }

  // Create a map of notion_id -> brand_name for fast lookup
  const brandMap = new Map(
    (clients || []).map((client) => [client.notion_id, client.brand_name])
  );

  // Merge brand_name into profiles
  return profiles.map((profile) => ({
    ...profile,
    brand_name: profile.notion_id ? brandMap.get(profile.notion_id) || null : null,
  }));
}

/**
 * Resend verification email
 */
export async function resendVerificationEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Reset user password (admin only)
 */
export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }

  const { error } = await supabase.auth.admin.updateUserById(userId, {
    password: newPassword,
  });

  if (error) {
    throw new Error(error.message);
  }
}