import type { Role, ShopName, UserShop } from '../api/db';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  shop: UserShop;
  phone?: string;
}

const STORAGE_KEY = 'adminUser';
const SUPERADMIN_SHOP_FILTER_KEY = 'superadminShopFilter';

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      id: parsed.id || '',
      name: parsed.name || 'User',
      email: parsed.email || '',
      role: parsed.role || 'Admin',
      shop: parsed.shop || (parsed.role === 'Admin' || parsed.role === 'Sales' ? 'Weaves' : 'Both'),
      phone: parsed.phone || '',
    };
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function clearStoredUser() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Returns the active shop filter for API / list views:
 * - Superadmin: uses selected shop filter ('All' | 'Weaves' | 'CFC')
 * - Admin / Sales: strictly locked to their assigned shop ('Weaves' or 'CFC')
 * - HR / Installation: 'All' (cross-shop)
 */
export function getActiveShopScope(user?: AuthUser | null): ShopName | 'All' {
  const current = user ?? getStoredUser();
  if (!current) return 'All';
  if (current.role === 'Admin' || current.role === 'Sales') {
    return current.shop === 'CFC' ? 'CFC' : 'Weaves';
  }
  if (current.role === 'Measurement' && (current.shop === 'Weaves' || current.shop === 'CFC')) {
    return current.shop;
  }
  if (current.role === 'Superadmin') {
    const saved = localStorage.getItem(SUPERADMIN_SHOP_FILTER_KEY);
    if (saved === 'Weaves' || saved === 'CFC') return saved;
  }
  return 'All';
}

export function setSuperadminShopFilter(shop: ShopName | 'All') {
  localStorage.setItem(SUPERADMIN_SHOP_FILTER_KEY, shop);
}

export function getDefaultShopForCreation(user?: AuthUser | null): ShopName {
  const scope = getActiveShopScope(user);
  return scope === 'CFC' ? 'CFC' : 'Weaves';
}

export function filterByShopScope<T extends { shop?: string }>(
  items: T[],
  scope?: ShopName | 'All'
): T[] {
  const active = scope ?? getActiveShopScope();
  if (active === 'All') return items;
  return items.filter((item) => (item.shop || 'Weaves') === active);
}

export function getDefaultHomePath(role?: Role): string {
  switch (role) {
    case 'Measurement':
      return '/admin/measurements';
    case 'Installation':
      return '/admin/installations';
    case 'HR':
      return '/admin/leaves';
    case 'Sales':
      return '/admin/projects';
    default:
      return '/admin';
  }
}
