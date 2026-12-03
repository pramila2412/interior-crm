import { useEffect, useState } from 'react';
import { getUsers, addUser, deleteUser } from '../api/services';
import type { User, Role, UserShop } from '../api/db';
import { UserPlus, Trash2, Store } from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { getStoredUser } from '../lib/auth';

const ALL_ROLES: Role[] = ['Sales', 'Installation', 'HR', 'Admin', 'Superadmin'];

export function Users() {
  const currentUser = getStoredUser();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('admin123');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('Sales');
  const [shop, setShop] = useState<UserShop>(
    currentUser?.role === 'Admin' && currentUser.shop !== 'Both' ? currentUser.shop : 'Weaves'
  );
  const [emailError, setEmailError] = useState('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    const data = await getUsers();
    setUsers(data);
    setLoading(false);
  };

  const validateEmail = (emailValue: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue);
  };

  const handleRoleChange = (newRole: Role) => {
    setRole(newRole);
    if (newRole === 'Superadmin' || newRole === 'HR' || newRole === 'Installation') {
      setShop('Both');
    } else if (shop === 'Both') {
      setShop(currentUser?.role === 'Admin' && currentUser.shop !== 'Both' ? currentUser.shop : 'Weaves');
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    if (!name || !email) return;

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    await addUser({
      name,
      email: email.trim().toLowerCase(),
      password: password || 'admin123',
      phone,
      role,
      shop,
    });
    setName('');
    setEmail('');
    setPassword('admin123');
    setPhone('');
    setRole('Sales');
    setShop(currentUser?.role === 'Admin' && currentUser.shop !== 'Both' ? currentUser.shop : 'Weaves');
    await loadUsers();
  };

  const handleDelete = async (id: string) => {
    await deleteUser(id);
    await loadUsers();
  };

  const getRoleBadge = (r: Role) => {
    switch (r) {
      case 'Superadmin':
        return 'bg-terracotta/10 text-terracotta border-terracotta/20';
      case 'Admin':
        return 'bg-olive/10 text-olive border-olive/20';
      case 'HR':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Sales':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Installation':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-stone/10 text-stone border-stone/20';
    }
  };

  const visibleUsers =
    currentUser?.role === 'Admin' && currentUser.shop !== 'Both'
      ? users.filter((u) => u.shop === currentUser.shop || u.shop === 'Both' || u.role === 'Installation')
      : users;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-primary">Staff Management</h1>
          <p className="text-sm text-muted mt-1">
            Manage logins and shop assignments across Weaves and CFC
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="bg-card p-6 rounded-xl border border-border shadow-sm h-fit">
          <h2 className="text-xl font-semibold mb-4">Add New Staff</h2>
          <form onSubmit={handleAddUser} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-muted mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground"
                placeholder="Arjun Menon"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-muted mb-1">Email (Login ID)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError('');
                }}
                className={`w-full px-3 py-2 bg-background border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground ${
                  emailError ? 'border-accent' : 'border-border'
                }`}
                placeholder="arjun@auradesign.com"
                required
              />
              {emailError && <p className="text-xs text-accent mt-1">{emailError}</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Password</label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                  placeholder="admin123"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Role</label>
                <SelectInput value={role} onChange={(e) => handleRoleChange(e.target.value as Role)}>
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === 'Installation' ? 'Installation Person' : r === 'Sales' ? 'Sales Person' : r}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Assigned Shop</label>
                <SelectInput value={shop} onChange={(e) => setShop(e.target.value as UserShop)}>
                  <option value="Weaves">Weaves</option>
                  <option value="CFC">CFC</option>
                  <option value="Both">Both Shops</option>
                </SelectInput>
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-primary text-primary-foreground flex items-center justify-center gap-2 py-2.5 rounded-md hover:bg-primary/90 transition-colors font-medium text-sm"
            >
              <UserPlus className="w-4 h-4" />
              Create Account
            </button>
          </form>
        </div>

        {/* Table */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background/50 border-b border-border text-sm text-muted">
                  <th className="p-4 font-medium">Name &amp; Phone</th>
                  <th className="p-4 font-medium">Email</th>
                  <th className="p-4 font-medium">Role</th>
                  <th className="p-4 font-medium">Shop</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-muted">
                      Loading...
                    </td>
                  </tr>
                ) : (
                  visibleUsers.map((user) => (
                    <tr key={user.id} className="border-b border-border last:border-0 text-sm">
                      <td className="p-4">
                        <div className="font-medium text-foreground">{user.name}</div>
                        {user.phone && <div className="text-xs text-muted">{user.phone}</div>}
                      </td>
                      <td className="p-4 text-muted">{user.email}</td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadge(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground bg-secondary/60 px-2.5 py-0.5 rounded-md">
                          <Store className="w-3 h-3 text-primary" />
                          {user.shop || 'Both'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-2 text-muted hover:text-terracotta transition-colors rounded-md hover:bg-terracotta/10 inline-flex"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
