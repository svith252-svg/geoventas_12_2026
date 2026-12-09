// ====================================================================
// Servicio de Persistencia y Control de Sesión de Usuario (Web & Multiplataforma)
// Gestiona inactividad máxima (20 min), duración máxima absoluta (8 horas)
// y expiración segura de credenciales.
// ====================================================================

const USER_SESSION_KEY = 'appterrenos_user_session';
const ACTIVE_TAB_KEY = 'appterrenos_active_tab';

// Política de seguridad configurable (120 min inactividad, 8 horas duración máxima)
const parsedInactivityMin = 120;
const parsedMaxHours = 8;

export const AUTH_POLICY = {
  INACTIVITY_LIMIT_MS: parsedInactivityMin * 60 * 1000,       // 20 minutos por defecto
  MAX_SESSION_DURATION_MS: parsedMaxHours * 60 * 60 * 1000,   // 8 horas por defecto
  ACTIVITY_DEBOUNCE_MS: 10 * 1000,                            // Debounce de 10s para persistencia
};

export interface StoredSessionPayload {
  user: any;
  token?: string;
  refreshToken?: string;
  createdAt: number;     // Timestamp del login inicial
  lastActivity: number;  // Timestamp de la última acción del usuario
}

// Almacén seguro en memoria para tokens en Web y soporte de rotación
let inMemoryAuthToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
let inMemoryStorage: Record<string, string> = {};
let lastPersistedTouch = 0;

type ExpiredCallback = (reason: string) => void;
const expiredCallbacks = new Set<ExpiredCallback>();

/**
 * Suscribe un manejador para cuando la sesión expire por inactividad o tiempo máximo
 */
export function onSessionExpired(cb: ExpiredCallback): () => void {
  expiredCallbacks.add(cb);
  return () => {
    expiredCallbacks.delete(cb);
  };
}

/**
 * Notifica a los observadores que la sesión ha expirado
 */
export function notifySessionExpired(reason = 'expired'): void {
  expiredCallbacks.forEach((cb) => {
    try {
      cb(reason);
    } catch (e) {
      console.warn('[SessionStorage] Error en listener de sesión expirada:', e);
    }
  });
}

function getRawStorageItem(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(key);
    }
    return inMemoryStorage[key] || null;
  } catch {
    return inMemoryStorage[key] || null;
  }
}

function setRawStorageItem(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(key, value);
    } else {
      inMemoryStorage[key] = value;
    }
  } catch (error) {
    console.warn(`[SessionStorage] Error escribiendo clave ${key}:`, error);
  }
}

function removeRawStorageItem(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(key);
    }
    delete inMemoryStorage[key];
  } catch (error) {
    console.warn(`[SessionStorage] Error eliminando clave ${key}:`, error);
  }
}

function getRawPayload(): StoredSessionPayload | null {
  const data = getRawStorageItem(USER_SESSION_KEY);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (!parsed || typeof parsed !== 'object' || !parsed.createdAt || !parsed.lastActivity) {
      return null;
    }
    return parsed as StoredSessionPayload;
  } catch {
    return null;
  }
}

function saveRawPayload(payload: StoredSessionPayload): void {
  setRawStorageItem(USER_SESSION_KEY, JSON.stringify(payload));
}

/**
 * Comprueba si la sesión es válida respecto a los límites de inactividad (20m) y duración máxima (8h)
 */
export function checkSessionValidity(payload: StoredSessionPayload | null): {
  isValid: boolean;
  reason?: 'none' | 'inactivity' | 'max_duration' | 'corrupt';
} {
  if (!payload || !payload.user || !payload.createdAt || !payload.lastActivity) {
    return { isValid: false, reason: 'corrupt' };
  }

  const now = Date.now();

  // 1. Verificar inactividad (20 minutos)
  if (now - payload.lastActivity > AUTH_POLICY.INACTIVITY_LIMIT_MS) {
    return { isValid: false, reason: 'inactivity' };
  }

  // 2. Verificar duración máxima absoluta desde login (8 horas)
  if (now - payload.createdAt > AUTH_POLICY.MAX_SESSION_DURATION_MS) {
    return { isValid: false, reason: 'max_duration' };
  }

  return { isValid: true, reason: 'none' };
}

/**
 * Guarda los datos del usuario autenticado registrando el timestamp de creación y actividad
 */
export function saveUserSession(userData: any): void {
  try {
    const now = Date.now();
    const token = userData?.token || '';
    const refreshToken = userData?.refreshToken || '';
    inMemoryAuthToken = token || null;
    inMemoryRefreshToken = refreshToken || null;

    const payload: StoredSessionPayload = {
      user: userData,
      token: token || undefined,
      refreshToken: refreshToken || undefined,
      createdAt: now,
      lastActivity: now,
    };
    lastPersistedTouch = now;
    saveRawPayload(payload);
  } catch (error) {
    console.warn('[SessionStorage] Error al guardar sesión:', error);
  }
}

/**
 * Obtiene los datos del usuario autenticado si la sesión sigue vigente
 */
export function getUserSession(): any | null {
  try {
    const payload = getRawPayload();
    if (!payload) return null;

    const validity = checkSessionValidity(payload);
    if (!validity.isValid) {
      clearUserSession();
      return null;
    }

    // Blindaje contra manipulacion en navegador: validar y sincronizar rol con el payload del JWT
    if (payload.token && payload.user) {
      try {
        const parts = payload.token.split('.');
        if (parts.length === 3 && typeof atob === 'function') {
          const jwtPayload = JSON.parse(atob(parts[1]));
          const rolJwt = jwtPayload.role || jwtPayload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];
          if (rolJwt && payload.user.rol !== rolJwt) {
            payload.user.rol = rolJwt;
            payload.user.role = rolJwt;
            payload.user.perfil = rolJwt;
          }
        }
      } catch {
        // En caso de entorno sin atob nativo, se conserva el rol almacenado
      }
    }

    return payload.user;
  } catch (error) {
    console.warn('[SessionStorage] Error al recuperar sesión:', error);
    return null;
  }
}

/**
 * Elimina la sesión persistente (al cerrar sesión explícitamente o por expiración)
 */
export function clearUserSession(): void {
  try {
    inMemoryAuthToken = null;
    inMemoryRefreshToken = null;
    removeRawStorageItem(USER_SESSION_KEY);
    removeRawStorageItem(ACTIVE_TAB_KEY);
  } catch (error) {
    console.warn('[SessionStorage] Error al limpiar sesión:', error);
  }
}

/**
 * Obtiene el token de la sesión actual de forma segura
 */
export function getSessionToken(): string | null {
  if (inMemoryAuthToken) return inMemoryAuthToken;

  try {
    const payload = getRawPayload();
    if (!payload) return null;

    const validity = checkSessionValidity(payload);
    if (!validity.isValid) {
      clearUserSession();
      return null;
    }

    const token = payload.token || payload.user?.token || null;
    if (token) inMemoryAuthToken = token;
    return token;
  } catch {
    return null;
  }
}

/**
 * Obtiene el refresh token de la sesión actual
 */
export function getRefreshToken(): string | null {
  if (inMemoryRefreshToken) return inMemoryRefreshToken;

  try {
    const payload = getRawPayload();
    if (!payload) return null;

    const refreshToken = payload.refreshToken || payload.user?.refreshToken || null;
    if (refreshToken) inMemoryRefreshToken = refreshToken;
    return refreshToken;
  } catch {
    return null;
  }
}

/**
 * Actualiza los tokens de sesión tras una renovación exitosa
 */
export function actualizarTokensSesion(nuevoToken: string, nuevoRefreshToken?: string): void {
  inMemoryAuthToken = nuevoToken;
  if (nuevoRefreshToken) {
    inMemoryRefreshToken = nuevoRefreshToken;
  }

  try {
    const payload = getRawPayload();
    if (payload) {
      payload.token = nuevoToken;
      if (nuevoRefreshToken) {
        payload.refreshToken = nuevoRefreshToken;
      }
      if (payload.user) {
        payload.user.token = nuevoToken;
        if (nuevoRefreshToken) {
          payload.user.refreshToken = nuevoRefreshToken;
        }
      }
      payload.lastActivity = Date.now();
      saveRawPayload(payload);
    }
  } catch (error) {
    console.warn('[SessionStorage] Error al actualizar tokens:', error);
  }
}

/**
 * Actualiza la última actividad del usuario si la sesión es válida.
 */
export function touchUserActivity(force = false): boolean {
  try {
    const payload = getRawPayload();
    if (!payload) return false;

    const validity = checkSessionValidity(payload);
    if (!validity.isValid) {
      clearUserSession();
      notifySessionExpired(validity.reason || 'expired');
      return false;
    }

    const now = Date.now();

    if (now - payload.createdAt > AUTH_POLICY.MAX_SESSION_DURATION_MS) {
      clearUserSession();
      notifySessionExpired('max_duration');
      return false;
    }

    if (!force && now - lastPersistedTouch < AUTH_POLICY.ACTIVITY_DEBOUNCE_MS) {
      return true;
    }

    payload.lastActivity = now;
    lastPersistedTouch = now;
    saveRawPayload(payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Guarda la pestaña activa actual para restablecerla al refrescar
 */
export function saveActiveTab(tab: string): void {
  setRawStorageItem(ACTIVE_TAB_KEY, tab);
}

/**
 * Obtiene la pestaña activa guardada
 */
export function getActiveTab(): string | null {
  return getRawStorageItem(ACTIVE_TAB_KEY);
}

// Registrar eventos de interacción en Web para mantener la sesión viva
if (typeof window !== 'undefined' && window.addEventListener) {
  const registrarActividad = () => {
    try {
      touchUserActivity();
    } catch {}
  };
  window.addEventListener('click', registrarActividad, { passive: true });
  window.addEventListener('keydown', registrarActividad, { passive: true });
}

export default {
  saveUserSession,
  getUserSession,
  clearUserSession,
  getSessionToken,
  getRefreshToken,
  actualizarTokensSesion,
  touchUserActivity,
  saveActiveTab,
  getActiveTab,
  onSessionExpired,
  notifySessionExpired,
};
