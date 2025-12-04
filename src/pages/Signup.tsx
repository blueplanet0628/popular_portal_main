import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { UserRole } from '@/contexts/RoleContext';
import { Header } from '@/components/Header';
import { supabase } from '@/lib/supabase';

interface Client {
  id: string;
  notion_id: string | null;
  brand_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
}

export default function Signup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedBrandName, setSelectedBrandName] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  // Fetch clients when component mounts or when role changes to customer
  useEffect(() => {
    if (role === 'customer') {
      fetchClients();
    } else {
      setClients([]);
      setSelectedClientId('');
      setSelectedBrandName('');
    }
  }, [role]);

  const fetchClients = async () => {
    setLoadingClients(true);
    try {
      const { data, error } = await supabase
        .rpc('get_available_clients');

      if (error) {
        console.error('Error fetching clients:', error);
        setError(`Failed to load brand names: ${error.message}`);
      } else {
        console.log('Clients data fetched:', data);
        setClients(data || []);
      }
    } catch (err) {
      console.error('Error:', err);
      setError(`Failed to load brand names: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoadingClients(false);
    }
  };

  const handleBrandSelect = (clientId: string) => {
    setSelectedClientId(clientId);
    
    const selectedClient = clients.find(
      (client) => (client.notion_id || client.id) === clientId
    );
    
    if (selectedClient) {
      setSelectedBrandName(selectedClient.brand_name);
      if (selectedClient.contact_name) {
        setContactName(selectedClient.contact_name);
      }
      if (selectedClient.email) {
        setEmail(selectedClient.email);
      }
      if (selectedClient.phone) {
        setPhone(selectedClient.phone);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    // Validation
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    // Validate shipping address for customers
    if (role === 'customer' && !shippingAddress.trim()) {
      setError('Shipping address is required for customer accounts');
      return;
    }

    // Validate brand selection for customers
    if (role === 'customer' && !selectedClientId) {
      setError('Brand name selection is required for customer accounts');
      return;
    }

    setLoading(true);

    const metadata: Record<string, string> = { role, contactName, phone, shippingAddress };
    if (role === 'customer') {
      metadata.notionId = selectedClientId;
      metadata.companyName = selectedBrandName;
    }

    const { error } = await signUp(email, password, metadata);

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
      // Redirect to login after 2 seconds
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-purple-50 to-pink-50">
      <Header />
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">Create Account</CardTitle>
          <CardDescription className="text-center">
            Sign up for your PurOlea Portal account
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <AlertDescription>
                  Account created successfully! Please check your email to verify your account. Redirecting to login...
                </AlertDescription>
              </Alert>
            )}
            
            {/* Account Type and Brand Name - Top Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="role">Account Type *</Label>
                <Select value={role} onValueChange={(value) => setRole(value as UserRole)} disabled={loading || success}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select account type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="customer">Customer</SelectItem>
                    <SelectItem value="pm">Production Manager</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {role === 'customer' && (
                <div className="space-y-2">
                  <Label htmlFor="brandName">Brand Name *</Label>
                  <Select 
                    value={selectedClientId} 
                    onValueChange={handleBrandSelect}
                    disabled={loading || success || loadingClients}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={loadingClients ? "Loading..." : "Select brand"} />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.notion_id || client.id}>
                          {client.brand_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {clients.length === 0 && !loadingClients && (
                    <p className="text-sm text-red-500">No brands available. Contact support.</p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="contactName">Contact Name *</Label>
              <Input
                id="contactName"
                type="text"
                placeholder="Your Full Name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
                disabled={loading || success}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone *</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                disabled={loading || success}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading || success}
              />
            </div>
            {role === 'customer' && (
              <div className="space-y-2">
                <Label htmlFor="shippingAddress">Shipping Address *</Label>
                <Input
                  id="shippingAddress"
                  type="text"
                  placeholder="123 Main St, City, State, ZIP"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required={role === 'customer'}
                  disabled={loading || success}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="password">Password *</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading || success}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password *</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={loading || success}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={loading || success}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                'Sign Up'
              )}
            </Button>
            <p className="text-sm text-center text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login" className="text-primary hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
      </div>
    </div>
  );
}