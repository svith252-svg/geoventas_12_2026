export function workspaceHome(role?: string): string {
  const normalized = (role || '').toLowerCase();
  if (normalized.includes('admin')) {
    return '/admin';
  }
  return '/dashboard';
}
