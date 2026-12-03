import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, AlertCircle, Store, ShieldCheck, Users, Briefcase, Wrench } from 'lucide-react';
import { loginUser } from '../api/services';
import { setStoredUser, getDefaultHomePath, setSuperadminShopFilter } from '../lib/auth';
import type { Role } from '../api/db';

const ROLE_PORTALS: { id: Role; label: string; subtitle: string; icon: typeof ShieldCheck }[] = [
  { id: 'Superadmin', label: 'Superadmin', subtitle: 'Weaves + CFC', icon: ShieldCheck },
  { id: 'Admin', label: 'Shop Admin', subtitle: 'Weaves or CFC', icon: Store },
  { id: 'HR', label: 'HR Portal', subtitle: 'Staff & Leaves', icon: Users },
  { id: 'Sales', label: 'Sales Desk', subtitle: 'Walk-in Enquiries', icon: Briefcase },
  { id: 'Installation', label: 'Installation', subtitle: 'Field Team', icon: Wrench },
];

export function Login() {
  const navigate = useNavigate();
  const [selectedPortal, setSelectedPortal] = useState<Role>('Superadmin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setLoading(true);
      const res = await loginUser({ email, password });
      const user = res.user;
      setStoredUser(user);
      if (user.role === 'Superadmin') {
        setSuperadminShopFilter('All');
      }
      navigate(getDefaultHomePath(user.role));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid email or password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const activeInfo = ROLE_PORTALS.find((p) => p.id === selectedPortal) || ROLE_PORTALS[0];

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 font-sans">
      <div className="max-w-lg w-full bg-card border border-border rounded-2xl shadow-xl overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4 mx-auto">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-center text-primary mb-1">Workspace Login</h2>
          <p className="text-center text-muted mb-6 text-sm">
            Sign in with your assigned role account for Weaves &amp; CFC.
          </p>

          {/* Role Portal Selector */}
          <div className="grid grid-cols-5 gap-1.5 mb-6 bg-secondary/40 p-1.5 rounded-xl border border-border/60">
            {ROLE_PORTALS.map((portal) => {
              const Icon = portal.icon;
              const active = selectedPortal === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => setSelectedPortal(portal.id)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg text-center transition-all ${
                    active
                      ? 'bg-card text-primary shadow-sm border border-primary/30 font-semibold'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1" />
                  <span className="text-[11px] leading-tight">{portal.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mb-5 px-3 py-2 rounded-lg bg-primary/5 border border-primary/15 flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">{activeInfo.label} Login</span>
            <span className="text-muted">{activeInfo.subtitle}</span>
          </div>

          {error && (
            <div className="mb-5 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-foreground"
                placeholder="name@auradesign.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-foreground"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-medium hover:bg-primary/90 transition-colors shadow-md mt-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : `Sign In`}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/" className="text-sm text-muted hover:text-primary transition-colors">
              &larr; Back to Website
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
