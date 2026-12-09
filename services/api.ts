// ====================================================================
// Servicio de ConexiÃ³n a la Web API .NET (AppTerrenos.API) en TypeScript
// Utiliza la variable de entorno EXPO_PUBLIC_API_URL definida en .env
// ====================================================================

import { Platform } from 'react-native';
import {
  ApiResponse,
  DashboardResumen,
  Proyecto,
  Lote,
  Manzana,
  Cliente,
  Asesor,
  Pago,
  ResumenCobros,
  Usuario,
  Empresa,
  ReporteLoteImpresion,
  Prestamo,
  PrestamoCreateDto,
  PrestamoPago,
  RegistrarPrestamoPagoDto,
  Caja,
  AperturaCajaDto,
  CierreCajaDto,
  Egreso,
  RegistrarEgresoDto,
  ProyectoPublicoDto,
  PlanillaComision,
  ClienteEmpresa,
  RegistrarPlanillaComisionDto,
  PlanillaComisionResumen,
  TramoComision,
  RegistrarTramoComisionDto,
  CalcularComisionResultado,
  Departamento,
  DepartamentoCatalogoOficial,
  UbicacionCatalogoOficial,
  RegistrarDepartamentoDto,
  ActualizarDepartamentoDto,
  Provincia,
  RegistrarProvinciaDto,
  ActualizarProvinciaDto,
  Distrito,
  RegistrarDistritoDto,
  ActualizarDistritoDto,
  Ciudad,
  RegistrarCiudadDto,
  ActualizarCiudadDto,
  SimulacionCredito,
  RegistrarSimulacionDto,
  FiltroSimulacionesDto,
  ConfiguracionSistema,
} from '../types';
import {
  getSessionToken,
  getRefreshToken,
  actualizarTokensSesion,
  touchUserActivity,
  clearUserSession,
  notifySessionExpired,
} from './sessionStorage';

/**
 * Resuelve la URL base de la API de forma centralizada según la plataforma.
 * - Web en localhost: se conecta directamente a localhost en el puerto configurado (ej. 5293).
 * - Web en producción unificada (Somee/IIS): se conecta a ${window.location.origin}/api.
 * - Web en red local (ej. 10.x.x.x o 192.168.x.x): se conecta a la IP del host web con el puerto de la API.
 * - Emulador Android: 'localhost' / '127.0.0.1' apuntan al propio emulador, por lo que se reemplazan por 10.0.2.2.
 * - Teléfono físico (Expo Go): utiliza EXPO_PUBLIC_API_URL definida en .env con la IP LAN del PC.
 */
export function resolveApiBaseUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:5293/api').replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    const esConfigLocal = /(localhost|127\.0\.0\.1|^10\.|^192\.168\.|^172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(
      configured.replace(/^https?:\/\//i, '').split(/[:/]/)[0]
    );

    // 1. Acceso en navegador local (localhost / 127.0.0.1)
    if (host === 'localhost' || host === '127.0.0.1') {
      if (esConfigLocal) {
        const matchPuerto = configured.match(/:(\d+)(?:\/|$)/);
        const puerto = matchPuerto ? matchPuerto[1] : '5293';
        return `${window.location.protocol}//${host}:${puerto}/api`;
      }
      return configured.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/i, `//${host}`);
    }

    // 2. Acceso en producción unificada (ej. Somee o IIS en puertos estándar 80 o 443)
    if (!window.location.port || window.location.port === '80' || window.location.port === '443') {
      return `${window.location.origin}/api`;
    }

    // 3. Acceso en red local desde otro dispositivo (ej. http://10.x.x.x:8081)
    if (esConfigLocal) {
      const matchPuerto = configured.match(/:(\d+)(?:\/|$)/);
      const puerto = matchPuerto ? matchPuerto[1] : '5293';
      return `${window.location.protocol}//${host}:${puerto}/api`;
    }

    return configured.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/i, `//${host}`);
  }

  if (Platform.OS === 'android') {
    return configured.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/i, '//10.0.2.2');
  }

  return configured;
}

export const API_BASE_URL: string = resolveApiBaseUrl();

export function invalidarCacheApi(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('cache_simulaciones_credito');
      window.localStorage.removeItem('cache_configuracion_sistema');
    }
  } catch {}
}

/** Tipo de error para que la UI distinga conexión, credenciales y fallos del servidor */
export type ApiErrorType = 'network' | 'timeout' | 'auth' | 'server';

/** Respuesta de la API enriquecida con el código HTTP y el tipo de error (si lo hay) */
export type ApiResult<T = any> = ApiResponse<T> & {
  status?: number;
  errorType?: ApiErrorType;
};

const DEFAULT_TIMEOUT_MS = 15000;
const LOGIN_TIMEOUT_MS = 30000;

let promesaRenovacionEnCurso: Promise<string | null> | null = null;

/**
 * Renueva el token de acceso JWT utilizando el Refresh Token almacenado de manera segura.
 * Garantiza que mÃºltiples llamadas concurrentes compartan la misma promesa de renovaciÃ³n.
 */
export async function renovarTokenSesion(): Promise<string | null> {
  if (promesaRenovacionEnCurso) {
    return promesaRenovacionEnCurso;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  promesaRenovacionEnCurso = (async () => {
    try {
      const url = `${API_BASE_URL}/auth/refresh`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        return null;
      }

      const res = await response.json();
      if (res?.success && res?.data?.token) {
        actualizarTokensSesion(res.data.token, res.data.refreshToken);
        return res.data.token as string;
      }
      return null;
    } catch (error) {
      console.warn('[API] Error al renovar token de sesiÃ³n:', error);
      return null;
    } finally {
      promesaRenovacionEnCurso = null;
    }
  })();

  return promesaRenovacionEnCurso;
}

/**
 * Cliente HTTP genÃ©rico tipado con timeout y reintento ante fallos de red (sin cachÃ© para datos siempre frescos)
 */
async function request<T = any>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  retryCount: number = 0
): Promise<ApiResult<T>> {
  const isGet = !options.method || options.method.toUpperCase() === 'GET';

  // Controlador con timeout para no congelar la UI
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const token = getSessionToken();
    const isLoginEndpoint = endpoint.includes('/auth/login');

    if (token && !isLoginEndpoint) {
      const isAlive = touchUserActivity();
      if (!isAlive) {
        clearUserSession();
        notifySessionExpired('expired');
        return {
          success: false,
          message: 'La sesiÃ³n ha expirado por inactividad o lÃ­mite mÃ¡ximo de tiempo.',
          data: undefined,
          errorType: 'auth',
        };
      }
    }

    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await fetch(url, {
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
        ...authHeaders,
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });

    clearTimeout(timeoutId);

    // Si el servidor responde 401 Unauthorized en peticiones protegidas -> Intentar renovar token
    const isExempt401 = isLoginEndpoint || endpoint.includes('/simulaciones') || endpoint.includes('/proyectos') || endpoint.includes('/asesores');
    if (response.status === 401 && !isExempt401) {
      if (retryCount === 0) {
        const nuevoToken = await renovarTokenSesion();
        if (nuevoToken) {
          return request<T>(endpoint, options, timeoutMs, retryCount + 1);
        }
      }

      clearUserSession();
      notifySessionExpired('unauthorized');
      let errResult: any;
      try {
        errResult = await response.json();
      } catch {
        errResult = { success: false, message: 'SesiÃ³n expirada o no autorizada.' };
      }
      return {
        ...(errResult || {
          success: false,
          message: 'SesiÃ³n expirada o no autorizada.',
          data: undefined,
        }),
        status: 401,
        errorType: 'auth',
      };
    }

    // Leer el cuerpo de forma tolerante (un 500 puede devolver HTML o texto plano)
    let result: any = null;
    try {
      const text = await response.text();
      result = text ? JSON.parse(text) : null;
    } catch {
      result = null;
    }

    if (!response.ok) {
      const isServerError = response.status >= 500;
      const fallbackMsg = response.status === 404
        ? 'La API activa no reconoce esta ruta. Reinicia o publica la versión actualizada del backend.'
        : isServerError
          ? `Error interno del servidor (HTTP ${response.status}).`
          : `Solicitud rechazada por el servidor (HTTP ${response.status}).`;
      return {
        ...(result && typeof result === 'object' ? result : {}),
        success: false,
        message: result?.message || result?.detail || (result?.errors ? Object.values(result.errors).flat().join(' ') : null) || fallbackMsg,
        status: response.status,
        errorType: isServerError ? 'server' : 'auth',
      };
    }

    if (!result || typeof result !== 'object') {
      return {
        success: false,
        message: 'Respuesta invÃ¡lida del servidor.',
        data: undefined,
        status: response.status,
        errorType: 'server',
      };
    }

    return { ...result, status: response.status };
  } catch (error: any) {
    clearTimeout(timeoutId);

    // Reintento automÃ¡tico para peticiones idempotentes GET ante fallos de red esporÃ¡dicos
    if (isGet && retryCount < 1) {
      await new Promise((res) => setTimeout(res, 350));
      return request<T>(endpoint, options, timeoutMs, retryCount + 1);
    }

    const isTimeout = error?.name === 'AbortError';
    const customMsg = isTimeout
      ? 'Tiempo de espera agotado conectando al servidor.'
      : `No se pudo conectar con el servidor backend (${API_BASE_URL}).`;
    console.warn(`[API] Error conectando a ${endpoint}:`, error?.message || customMsg);
    return {
      success: false,
      message: customMsg,
      data: undefined,
      errorType: isTimeout ? 'timeout' : 'network',
    };
  }
}

export const api = {
  // --- AUTENTICACIÃ“N ---
  login: (credentials: { email?: string; password?: string; correo?: string; clave?: string; empresaId?: number }) =>
    request(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({
          email: credentials.email || credentials.correo || '',
          password: credentials.password || credentials.clave || '',
          empresaId: credentials.empresaId,
        }),
      },
      LOGIN_TIMEOUT_MS
    ),
  getEmpresasPorEmail: (email: string) =>
    request('/auth/empresas-por-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  validateSession: () =>
    request('/auth/validate', {
      method: 'GET',
    }),
  logout: () =>
    request('/auth/logout', {
      method: 'POST',
    }),
  solicitarRecuperacionClave: (email: string) =>
    request(
      '/auth/recuperar-clave/solicitar',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
      10000
    ),
  cambiarClaveRecuperacion: (data: { email: string; codigo: string; nuevaClave: string; nuevoEmail?: string }) =>
    request(
      '/auth/recuperar-clave/cambiar',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      10000
    ),

  // --- PROYECTOS (CRUD) ---
  getProyectos: async () => {
    const res = await request<Proyecto[]>('/proyectos');
    if (res && res.success && Array.isArray(res.data)) {
      res.data.sort((a, b) =>
        (a.titulo || a.title || '').trim().localeCompare((b.titulo || b.title || '').trim(), 'es', { sensitivity: 'base', numeric: true })
      );
    }
    return res;
  },
  getProyectoPorId: (id: string) => request<Proyecto>(`/proyectos/${id}`),
  getProyectoPublico: (id: string) => request<ProyectoPublicoDto>(`/proyectos/${id}/publico`),
  crearProyecto: (datos: any) =>
    request<Proyecto>('/proyectos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarProyecto: (id: string, datos: any) =>
    request<Proyecto>(`/proyectos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarProyecto: (id: string) =>
    request(`/proyectos/${id}`, {
      method: 'DELETE',
    }),

  // --- MANZANAS (CRUD) ---
  getManzanasPorProyecto: async (proyectoId: string) => {
    const res = await request<Manzana[]>(`/manzanas/proyecto/${proyectoId}`);
    if (res && res.success && Array.isArray(res.data)) {
      res.data.sort((a, b) => {
        const nomA = (a.nombre || (a as any).name || '').trim();
        const nomB = (b.nombre || (b as any).name || '').trim();
        return nomA.localeCompare(nomB, 'es', { numeric: true, sensitivity: 'base' });
      });
    }
    return res;
  },
  crearManzana: (datos: any) =>
    request<Manzana>('/manzanas', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarManzana: (id: string, datos: any) =>
    request<Manzana>(`/manzanas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarManzana: (id: string) =>
    request(`/manzanas/${id}`, {
      method: 'DELETE',
    }),

  // --- LOTES (CRUD) ---
  getLotesPorProyecto: async (proyectoId: string) => {
    const res = await request<Lote[]>(`/lotes/proyecto/${proyectoId}`);
    if (res && res.success && Array.isArray(res.data)) {
      res.data.sort((a, b) => {
        const mzA = (a.nombreManzana || (a as any).manzanaNombre || '').trim();
        const mzB = (b.nombreManzana || (b as any).manzanaNombre || '').trim();
        const diffMz = mzA.localeCompare(mzB, 'es', { numeric: true, sensitivity: 'base' });
        if (diffMz !== 0) return diffMz;

        const matchA = String(a.numero || '').match(/\d+/);
        const matchB = String(b.numero || '').match(/\d+/);
        const numA = matchA ? parseInt(matchA[0], 10) : 0;
        const numB = matchB ? parseInt(matchB[0], 10) : 0;
        if (numA !== numB) return numA - numB;
        return String(a.numero || '').localeCompare(String(b.numero || ''), 'es', { numeric: true, sensitivity: 'base' });
      });
    }
    return res;
  },
  getLotePorId: (id: string) => request<Lote>(`/lotes/${id}`),
  crearLote: (datos: any) =>
    request<Lote>('/lotes', {
      method: 'POST',
      body: JSON.stringify({
        empresaId: datos?.empresaId || 1,
        empresa: datos?.empresa || 'Inmobiliaria Geoventas',
        ...datos,
      }),
    }),
  actualizarLote: (id: string, datos: any) =>
    request<Lote>(`/lotes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        empresaId: datos?.empresaId || 1,
        empresa: datos?.empresa || 'Inmobiliaria Geoventas',
        ...datos,
      }),
    }),
  actualizarEstadoLote: (id: string, nuevoEstado: string) =>
    request(`/lotes/${id}/estado`, {
      method: 'PUT',
      body: JSON.stringify({ nuevoEstado }),
    }),
  eliminarLote: (id: string) =>
    request(`/lotes/${id}`, {
      method: 'DELETE',
    }),

  // --- CLIENTES (CRUD) ---
  getClientes: () => request<Cliente[]>('/clientes'),
  getClientePorId: (id: string) => request<Cliente>(`/clientes/${id}`),
  registrarCliente: (datos: any) =>
    request<Cliente>('/clientes', {
      method: 'POST',
      body: JSON.stringify({
        empresaId: 1,
        empresa: 'Inmobiliaria Geoventas',
        ...datos,
      }),
    }),
  actualizarCliente: (id: string, datos: any) =>
    request<Cliente>(`/clientes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        empresaId: 1,
        empresa: 'Inmobiliaria Geoventas',
        ...datos,
      }),
    }),
  eliminarCliente: (id: string) =>
    request(`/clientes/${id}`, {
      method: 'DELETE',
    }),

  // --- ASESORES / USUARIOS (CRUD) ---
  getAsesores: () => request<Asesor[]>('/asesores'),
  getAsesorPorId: (id: string) => request<Asesor>(`/asesores/${id}`),
  crearAsesor: (datos: any) => {
    const payload = {
      ...datos,
      empresaId: datos.empresaId || 1,
      empresa: datos.empresa || datos.empresaNombre || 'Inmobiliaria Geoventas',
    };
    return request<Asesor>('/asesores', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  actualizarAsesor: (id: string, datos: any) => {
    const payload = {
      ...datos,
      empresaId: datos.empresaId || 1,
      empresa: datos.empresa || datos.empresaNombre || 'Inmobiliaria Geoventas',
    };
    return request<Asesor>(`/asesores/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  cambiarEstadoAsesor: (id: string, activo: boolean) =>
    request(`/asesores/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),
  eliminarAsesor: (id: string) =>
    request(`/asesores/${id}`, {
      method: 'DELETE',
    }),

  // --- USUARIOS (CRUD TABLA USUARIOS) ---
  getMiPerfil: () => request<Usuario>('/usuarios/mi-perfil'),
  getUsuarios: () => request<Usuario[]>('/usuarios'),
  getUsuarioPorId: (id: number) => request<Usuario>(`/usuarios/${id}`),
  crearUsuario: (datos: Partial<Usuario>) =>
    request<Usuario>('/usuarios', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarUsuario: (id: number, datos: Partial<Usuario>) =>
    request<boolean>(`/usuarios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarUsuario: (id: number) =>
    request<boolean>(`/usuarios/${id}`, {
      method: 'DELETE',
    }),

  // --- EGRESOS / SALIDAS DE DINERO ---
  getEgresos: () => request<Egreso[]>('/egresos'),
  getEgresoPorId: (id: number) => request<Egreso>(`/egresos/${id}`),
  crearEgreso: (datos: RegistrarEgresoDto) =>
    request<Egreso>('/egresos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  eliminarEgreso: (id: number) =>
    request<boolean>(`/egresos/${id}`, {
      method: 'DELETE',
    }),

  // --- EMPRESA (CONFIGURACIÃ“N Y DATOS DE CABECERA) ---
  getEmpresas: () => request<Empresa[]>('/empresa'),
  getEmpresaPrincipal: () => request<Empresa>('/empresa/principal'),
  getEmpresaPorId: (id: number) => request<Empresa>(`/empresa/${id}`),
  crearEmpresa: (datos: Partial<Empresa>) =>
    request<Empresa>('/empresa', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarEmpresa: (id: number, datos: Partial<Empresa>) =>
    request<Empresa>(`/empresa/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarEmpresa: (id: number) =>
    request<boolean>(`/empresa/${id}`, {
      method: 'DELETE',
    }),

  // --- REPORTE DE IMPRESIÃ“N DE LOTES ---
  getReporteImpresionLotes: (params?: { proyectoId?: string; manzanaId?: string; estado?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.proyectoId) searchParams.append('proyectoId', params.proyectoId);
    if (params?.manzanaId) searchParams.append('manzanaId', params.manzanaId);
    if (params?.estado) searchParams.append('estado', params.estado);
    const query = searchParams.toString();
    return request<ReporteLoteImpresion[]>(`/lotes/reporte-impresion${query ? `?${query}` : ''}`);
  },

  // --- PAGOS ---
  getPagos: () => request<Pago[]>('/pagos'),
  getPagoPorId: (id: string) => request<Pago>(`/pagos/${id}`),
  getCobros: (query?: string) =>
    request<ResumenCobros>(`/cobros${query ? (query.startsWith('?') ? query : '?' + query) : ''}`),
  registrarPago: (datos: any) =>
    request<Pago>('/pagos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  modificarPago: (id: string, datos: any) =>
    request<Pago>(`/pagos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),

  // --- COMPROBANTES ---
  getComprobantes: (params?: { desde?: string; hasta?: string; tipo?: string; pagoId?: string }) => {
    const q = new URLSearchParams();
    if (params?.desde) q.append('desde', params.desde);
    if (params?.hasta) q.append('hasta', params.hasta);
    if (params?.tipo) q.append('tipo', params.tipo);
    if (params?.pagoId) q.append('pagoId', params.pagoId);
    const qs = q.toString();
    return request<any[]>(`/comprobantes${qs ? `?${qs}` : ''}`);
  },
  getSiguienteNumeroComprobante: (tipo: 'Boleta' | 'Factura') =>
    request<{ tipo: string; serie: string; numero: number; numeroComprobante: string }>(`/comprobantes/siguiente-numero?tipo=${tipo}`),
  guardarComprobante: (datos: any) =>
    request<any>('/comprobantes', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  getClienteEmpresaPorRuc: (ruc: string) =>
    request<ClienteEmpresa>(`/comprobantes/cliente-empresa/${encodeURIComponent(ruc.trim())}`),
  guardarClienteEmpresa: (datos: ClienteEmpresa) =>
    request<ClienteEmpresa>('/comprobantes/cliente-empresa', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),

  // --- DASHBOARD / KPIS ---
  getDashboardResumen: () => request<DashboardResumen>('/dashboard/resumen'),

  // --- PRÃ‰STAMOS ---
  getPrestamos: () => request<Prestamo[]>('/prestamos'),
  getPrestamoPorId: (id: number) => request<Prestamo>(`/prestamos/${id}`),
  crearPrestamo: (datos: PrestamoCreateDto) =>
    request<Prestamo>('/prestamos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarPrestamo: (id: number, datos: PrestamoCreateDto) =>
    request<Prestamo>(`/prestamos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarPrestamo: (id: number) =>
    request<boolean>(`/prestamos/${id}`, {
      method: 'DELETE',
    }),
  getPrestamoPagos: (prestamoId: number) =>
    request<PrestamoPago[]>(`/prestamos/${prestamoId}/pagos`),
  registrarPrestamoPago: (prestamoId: number, datos: RegistrarPrestamoPagoDto) =>
    request<PrestamoPago>(`/prestamos/${prestamoId}/pagos`, {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  eliminarPrestamoPago: (prestamoId: number, pagoId: number) =>
    request<boolean>(`/prestamos/${prestamoId}/pagos/${pagoId}`, {
      method: 'DELETE',
    }),
  toggleCanceladoPrestamo: (prestamoId: number, cancelado: boolean) =>
    request<Prestamo>(`/prestamos/${prestamoId}/toggle-cancelado`, {
      method: 'PUT',
      body: JSON.stringify({ cancelado }),
    }),

  // --- CAJA (APERTURA Y CIERRE) ---
  getCajaActiva: () => request<Caja>('/caja/activa'),
  getHistorialCajas: () => request<Caja[]>('/caja/historial'),
  abrirCaja: (datos: AperturaCajaDto) =>
    request<Caja>('/caja/apertura', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  cerrarCaja: (datos: CierreCajaDto) =>
    request<Caja>('/caja/cierre', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  eliminarCaja: (id: number) =>
    request<boolean>(`/caja/${id}`, {
      method: 'DELETE',
    }),

  // --- INGRESOS DIARIOS (TESORERÃA) ---
  getIngresosDiarios: (page = 1, pageSize = 100) => request<any>(`/ingresos-diarios?page=${page}&pageSize=${pageSize}`),
  crearIngresoDiario: (datos: any) =>
    request<any>('/ingresos-diarios', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarIngresoDiario: (id: string | number, datos: any) =>
    request<any>(`/ingresos-diarios/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarIngresoDiario: (id: string | number) =>
    request<any>(`/ingresos-diarios/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ motivo: 'AnulaciÃ³n desde tesorerÃ­a' }),
    }),

  // --- PLANILLA DE COMISIONES (PAGO POR VENTA DE LOTES) ---
  getPlanillaComisiones: (params?: { proyectoId?: string; asesorId?: string; estado?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.proyectoId) searchParams.append('proyectoId', params.proyectoId);
    if (params?.asesorId) searchParams.append('asesorId', params.asesorId);
    if (params?.estado) searchParams.append('estado', params.estado);
    const query = searchParams.toString();
    return request<PlanillaComision[]>(`/planilla-comisiones${query ? `?${query}` : ''}`);
  },
  getPlanillaComisionPorId: (id: number) => request<PlanillaComision>(`/planilla-comisiones/${id}`),
  getResumenPlanillaComisiones: () => request<PlanillaComisionResumen>('/planilla-comisiones/resumen'),
  crearPlanillaComision: (datos: RegistrarPlanillaComisionDto) =>
    request<PlanillaComision>('/planilla-comisiones', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  crearPlanillaComisionesMasivo: (lista: RegistrarPlanillaComisionDto[]) =>
    request<PlanillaComision[]>('/planilla-comisiones/masivo', {
      method: 'POST',
      body: JSON.stringify(lista),
    }),
  actualizarPlanillaComision: (id: number, datos: Partial<RegistrarPlanillaComisionDto>) =>
    request<PlanillaComision>(`/planilla-comisiones/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ id, ...datos }),
    }),
  eliminarPlanillaComision: (id: number) =>
    request<boolean>(`/planilla-comisiones/${id}`, {
      method: 'DELETE',
    }),

  // --- TRAMOS Y CONFIGURACIÃ“N DE COMISIONES ---
  getTramosComision: (proyectoId?: string, asesorId?: string) => {
    const params = new URLSearchParams();
    if (proyectoId && proyectoId !== 'todos') params.append('proyectoId', proyectoId);
    if (asesorId && asesorId !== 'todos') params.append('asesorId', asesorId);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<TramoComision[]>(`/tramos-comision${query}`);
  },
  getTramoComisionPorId: (id: number) => request<TramoComision>(`/tramos-comision/${id}`),
  calcularComisionPorTramo: (montoLote: number, proyectoId?: string, asesorId?: string) =>
    request<CalcularComisionResultado>('/tramos-comision/calcular', {
      method: 'POST',
      body: JSON.stringify({ montoLote, proyectoId: proyectoId || undefined, asesorId: asesorId || undefined }),
    }),
  crearTramoComision: (datos: RegistrarTramoComisionDto) =>
    request<TramoComision>('/tramos-comision', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarTramoComision: (id: number, datos: Partial<RegistrarTramoComisionDto>) =>
    request<TramoComision>(`/tramos-comision/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ id, ...datos }),
    }),
  eliminarTramoComision: (id: number) =>
    request<boolean>(`/tramos-comision/${id}`, {
      method: 'DELETE',
    }),

  // --- UBICACIÃ“N GEOGRÃFICA (PROVINCIAS, DISTRITOS, CIUDADES) ---
  getCatalogoOficialDepartamentos: () =>
    request<DepartamentoCatalogoOficial[]>('/ubicacion/catalogo/departamentos'),
  getCatalogoOficialProvincias: (departamentoCodigo: string) =>
    request<UbicacionCatalogoOficial[]>(`/ubicacion/catalogo/provincias?departamentoCodigo=${encodeURIComponent(departamentoCodigo)}`),
  getCatalogoOficialDistritos: (provinciaCodigo: string) =>
    request<UbicacionCatalogoOficial[]>(`/ubicacion/catalogo/distritos?provinciaCodigo=${encodeURIComponent(provinciaCodigo)}`),
  getCatalogoOficialCentrosPoblados: (distritoCodigo: string) =>
    request<UbicacionCatalogoOficial[]>(`/ubicacion/catalogo/centros-poblados?distritoCodigo=${encodeURIComponent(distritoCodigo)}`),
  getDepartamentos: (activo?: boolean) => {
    const params = new URLSearchParams();
    if (activo !== undefined) params.append('activo', String(activo));
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<Departamento[]>(`/ubicacion/departamentos${query}`);
  },
  poblarDepartamentosOficial: () =>
    request<Departamento[]>('/ubicacion/departamentos/poblar-oficial', {
      method: 'POST',
    }),
  crearDepartamento: (datos: RegistrarDepartamentoDto) =>
    request<Departamento>('/ubicacion/departamentos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarDepartamento: (id: number, datos: ActualizarDepartamentoDto) =>
    request<Departamento>(`/ubicacion/departamentos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarDepartamento: (id: number) =>
    request<boolean>(`/ubicacion/departamentos/${id}`, {
      method: 'DELETE',
    }),

  getProvincias: (activo?: boolean) => {
    const params = new URLSearchParams();
    if (activo !== undefined) params.append('activo', String(activo));
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<Provincia[]>(`/ubicacion/provincias${query}`);
  },
  getProvinciaPorId: (id: number) => request<Provincia>(`/ubicacion/provincias/${id}`),
  crearProvincia: (datos: RegistrarProvinciaDto) =>
    request<Provincia>('/ubicacion/provincias', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarProvincia: (id: number, datos: ActualizarProvinciaDto) =>
    request<Provincia>(`/ubicacion/provincias/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarProvincia: (id: number) =>
    request<boolean>(`/ubicacion/provincias/${id}`, {
      method: 'DELETE',
    }),

  getDistritos: (provinciaId?: number, activo?: boolean) => {
    const params = new URLSearchParams();
    if (provinciaId) params.append('provinciaId', String(provinciaId));
    if (activo !== undefined) params.append('activo', String(activo));
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<Distrito[]>(`/ubicacion/distritos${query}`);
  },
  getDistritoPorId: (id: number) => request<Distrito>(`/ubicacion/distritos/${id}`),
  crearDistrito: (datos: RegistrarDistritoDto) =>
    request<Distrito>('/ubicacion/distritos', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarDistrito: (id: number, datos: ActualizarDistritoDto) =>
    request<Distrito>(`/ubicacion/distritos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarDistrito: (id: number) =>
    request<boolean>(`/ubicacion/distritos/${id}`, {
      method: 'DELETE',
    }),

  getCiudades: (distritoId?: number, provinciaId?: number, activo?: boolean) => {
    const params = new URLSearchParams();
    if (distritoId) params.append('distritoId', String(distritoId));
    if (provinciaId) params.append('provinciaId', String(provinciaId));
    if (activo !== undefined) params.append('activo', String(activo));
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<Ciudad[]>(`/ubicacion/ciudades${query}`);
  },
  getCiudadPorId: (id: number) => request<Ciudad>(`/ubicacion/ciudades/${id}`),
  crearCiudad: (datos: RegistrarCiudadDto) =>
    request<Ciudad>('/ubicacion/ciudades', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  actualizarCiudad: (id: number, datos: ActualizarCiudadDto) =>
    request<Ciudad>(`/ubicacion/ciudades/${id}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    }),
  eliminarCiudad: (id: number) =>
    request<boolean>(`/ubicacion/ciudades/${id}`, {
      method: 'DELETE',
    }),

  // --- MANTENIMIENTO Y BASE DE DATOS ---
  getDatabaseStatus: () =>
    request<any>('/database/status'),

  actualizarTablasYSPs: () =>
    request<any>('/database/actualizar-esquema', { method: 'POST' }),

  limpiarModulo: (modulo: string, clave?: string) => {
    const query = clave ? `?clave=${encodeURIComponent(clave)}` : '';
    return request<any>(`/database/clean-module/${encodeURIComponent(modulo)}${query}`, {
      method: 'POST',
      headers: clave ? { 'X-Security-Key': clave } : undefined,
    });
  },

  limpiarTablasPrincipales: (incluirProyectos: boolean = true, clave?: string, incluirUsuarios: boolean = true) => {
    let url = `/database/clean-main-tables?incluirProyectos=${!!incluirProyectos}&incluirUsuarios=${!!incluirUsuarios}`;
    if (clave) {
      url += `&clave=${encodeURIComponent(clave)}`;
    }
    return request<any>(url, {
      method: 'POST',
      headers: clave ? { 'X-Security-Key': clave } : undefined,
    });
  },

  limpiarTablasSeleccionadas: (tablas: string[], clave?: string) => {
    return request<any>('/database/clean-selected-tables', {
      method: 'POST',
      body: JSON.stringify({ tablas, clave }),
      headers: {
        'Content-Type': 'application/json',
        ...(clave ? { 'X-Security-Key': clave } : {}),
      },
    });
  },

  getBackupDbUrl: (tokenParam?: string) => {
    const token = tokenParam || getSessionToken();
    return `${API_BASE_URL}/database/backup${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  descargarBackupDb: async (): Promise<{ success: boolean; message?: string; fileName?: string }> => {
    try {
      const token = getSessionToken();
      const url = `${API_BASE_URL}/database/backup${token ? `?token=${encodeURIComponent(token)}` : ''}`;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const headers: Record<string, string> = {
          'Accept': 'application/zip, application/json, */*',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
          method: 'GET',
          headers,
        });

        if (!response.ok) {
          let errorMsg = `Error en el servidor al generar copia de seguridad (${response.status})`;
          try {
            const errJson = await response.json();
            if (errJson?.message) {
              errorMsg = errJson.message;
            }
          } catch {
            // Ignorar fallo de parseo JSON si el servidor retornó texto plano o error HTTP
          }
          throw new Error(errorMsg);
        }

        const blob = await response.blob();
        const contentDisp = response.headers.get('content-disposition') || '';
        const match = contentDisp.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
        const fileName = match ? decodeURIComponent(match[1].trim()) : generarNombreBackup();

        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => {
          try {
            window.URL.revokeObjectURL(blobUrl);
          } catch {
            // No-op
          }
        }, 1500);
        return { success: true, fileName };
      } else {
        return { success: true, message: 'Descarga no disponible en este entorno.' };
      }
    } catch (err: any) {
      return { success: false, message: err?.message || 'Error al descargar la copia de seguridad.' };
    }
  },

  // ====================================================================
  // SIMULACIONES DE CRÃ‰DITO
  // ====================================================================
  getSimulaciones: async (filtro?: FiltroSimulacionesDto): Promise<ApiResponse<SimulacionCredito[]>> => {
    try {
      const q = new URLSearchParams();
      if (filtro?.proyectoId) q.append('proyectoId', filtro.proyectoId);
      if (filtro?.asesorId) q.append('asesorId', filtro.asesorId);
      if (filtro?.manzana) q.append('manzana', filtro.manzana);
      if (filtro?.loteNumero) q.append('loteNumero', filtro.loteNumero);
      const queryString = q.toString() ? `?${q.toString()}` : '';

      const res = await request<SimulacionCredito[]>(`/simulaciones${queryString}`, { method: 'GET' });
      if (res.success && res.data) {
        // Cachear en localStorage para disponibilidad sin conexión fusionando registros
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            const raw = window.localStorage.getItem('cache_simulaciones_credito');
            const itemsLocales: SimulacionCredito[] = raw ? JSON.parse(raw) : [];
            const mapa = new Map<number | string, SimulacionCredito>();
            // Servidor como principal
            (res.data || []).forEach(s => {
              if (s.id) mapa.set(s.id, s);
              if (s.codigo) mapa.set(s.codigo, s);
            });
            // Registros locales que no existan en el servidor
            itemsLocales.forEach(s => {
              if (!mapa.has(s.id) && (!s.codigo || !mapa.has(s.codigo))) {
                if (s.id) mapa.set(s.id, s);
              }
            });
            const listaMerge = Array.from(new Set(mapa.values())).sort((a, b) => (b.id || 0) - (a.id || 0));
            window.localStorage.setItem('cache_simulaciones_credito', JSON.stringify(listaMerge));
            return { ...res, data: listaMerge };
          }
        } catch {}
        return res;
      }
      throw new Error(res.message || 'Error al listar simulaciones');
    } catch (err: any) {
      // Fallback a almacenamiento local
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_simulaciones_credito');
          if (raw) {
            let items: SimulacionCredito[] = JSON.parse(raw);
            if (filtro?.proyectoId) items = items.filter(s => s.proyectoId === filtro.proyectoId);
            if (filtro?.asesorId) items = items.filter(s => s.asesorId === filtro.asesorId);
            if (filtro?.manzana) items = items.filter(s => (s.manzana || '').toLowerCase().includes(filtro.manzana!.toLowerCase()));
            if (filtro?.loteNumero) items = items.filter(s => (s.loteNumero || '').toLowerCase().includes(filtro.loteNumero!.toLowerCase()));
            return { success: true, data: items, message: 'Datos cargados desde almacenamiento local.' };
          }
        }
      } catch {}
      return { success: false, data: [], message: err?.message || 'Error al obtener simulaciones.' };
    }
  },

  getSimulacionPorId: async (id: number): Promise<ApiResponse<SimulacionCredito>> => {
    try {
      const res = await request<SimulacionCredito>(`/simulaciones/${id}`, { method: 'GET' });
      if (res.success && res.data) return res;
      throw new Error(res.message || 'No encontrada');
    } catch (err: any) {
      // Fallback a local
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_simulaciones_credito');
          if (raw) {
            const items: SimulacionCredito[] = JSON.parse(raw);
            const found = items.find(s => s.id === id);
            if (found) return { success: true, data: found };
          }
        }
      } catch {}
      return { success: false, message: err?.message || 'No se encontrÃ³ la simulaciÃ³n.' };
    }
  },

  guardarSimulacion: async (dto: RegistrarSimulacionDto): Promise<ApiResponse<SimulacionCredito>> => {
    try {
      const res = await request<SimulacionCredito>('/simulaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dto),
      });

      if (res.success && res.data) {
        // Actualizar caché local
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            const raw = window.localStorage.getItem('cache_simulaciones_credito');
            const items: SimulacionCredito[] = raw ? JSON.parse(raw) : [];
            const filtrados = items.filter(x => x.id !== res.data!.id && (!res.data!.codigo || x.codigo !== res.data!.codigo));
            filtrados.unshift(res.data);
            window.localStorage.setItem('cache_simulaciones_credito', JSON.stringify(filtrados));
          }
        } catch {}
        return res;
      }
      throw new Error(res.message || 'Error al guardar simulaciÃ³n en el servidor.');
    } catch (err: any) {
      // Si falla la red, guardar localmente para no perder los datos del usuario
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_simulaciones_credito');
          const items: SimulacionCredito[] = raw ? JSON.parse(raw) : [];
          const fakeId = Date.now();
          const nuevaSim: SimulacionCredito = {
            id: fakeId,
            codigo: dto.codigo || `SIM-${Date.now().toString().slice(-6)}`,
            proyectoId: dto.proyectoId || null,
            proyectoTitulo: dto.proyectoTitulo || null,
            asesorId: dto.asesorId || null,
            asesorNombre: dto.asesorNombre || null,
            loteId: dto.loteId || null,
            manzana: dto.manzana || null,
            loteNumero: dto.loteNumero || null,
            clienteNombre: dto.clienteNombre || null,
            clienteDocumento: dto.clienteDocumento || null,
            precioLote: dto.precioLote,
            cuotaInicial: dto.cuotaInicial,
            saldoFinanciar: dto.saldoFinanciar,
            tasaInteresAnual: dto.tasaInteresAnual,
            fechaPagoCuota: dto.fechaPagoCuota || null,
            numeroMeses: dto.numeroMeses,
            frecuenciaPago: dto.frecuenciaPago,
            cuotaPeriodica: dto.cuotaPeriodica,
            totalCuotas: dto.totalCuotas,
            totalIntereses: dto.totalIntereses,
            totalAmortizacion: dto.totalAmortizacion,
            totalPagar: dto.totalPagar,
            cronogramaJson: dto.cronogramaJson || null,
            observaciones: dto.observaciones || null,
            usuarioCreacion: 'UsuarioLocal',
            fechaCreacion: new Date().toISOString(),
            activo: true,
            tieneCronograma: !!dto.cronogramaJson,
          };
          items.unshift(nuevaSim);
          window.localStorage.setItem('cache_simulaciones_credito', JSON.stringify(items));
          return { success: true, data: nuevaSim, message: 'SimulaciÃ³n guardada localmente.' };
        }
      } catch {}
      return { success: false, message: err?.message || 'Error al guardar la simulaciÃ³n.' };
    }
  },

  eliminarSimulacion: async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      const res = await request<boolean>(`/simulaciones/${id}`, { method: 'DELETE' });
      // Remover de cachÃ© local
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_simulaciones_credito');
          if (raw) {
            let items: SimulacionCredito[] = JSON.parse(raw);
            items = items.filter(s => s.id !== id);
            window.localStorage.setItem('cache_simulaciones_credito', JSON.stringify(items));
          }
        }
      } catch {}
      return res;
    } catch (err: any) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_simulaciones_credito');
          if (raw) {
            let items: SimulacionCredito[] = JSON.parse(raw);
            items = items.filter(s => s.id !== id);
            window.localStorage.setItem('cache_simulaciones_credito', JSON.stringify(items));
            return { success: true, data: true, message: 'SimulaciÃ³n eliminada localmente.' };
          }
        }
      } catch {}
      return { success: false, message: err?.message || 'Error al eliminar la simulaciÃ³n.' };
    }
  },

  getConfiguracionSistema: async (): Promise<ApiResponse<ConfiguracionSistema>> => {
    try {
      const res = await request<ConfiguracionSistema>('/configuracion');
      if (res.success && res.data) {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('cache_configuracion_sistema', JSON.stringify(res.data));
          }
        } catch {}
        return res;
      }
      throw new Error(res.message || 'Error al obtener configuraciÃ³n.');
    } catch (err: any) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem('cache_configuracion_sistema');
          if (raw) {
            return { success: true, data: JSON.parse(raw), message: 'ConfiguraciÃ³n cargada desde cachÃ© local.' };
          }
        }
      } catch {}
      return {
        success: true,
        data: {
          numeroCuotas: 12,
          porcentajeInicial: 10,
          porcentajeFinanciamiento: 90,
          tasaInteresAnual: 0,
          diaPagoMensual: 15,
          diasVigenciaSeparacion: 15,
        },
        message: 'ConfiguraciÃ³n predeterminada.',
      };
    }
  },

  guardarConfiguracionSistema: async (dto: ConfiguracionSistema): Promise<ApiResponse<ConfiguracionSistema>> => {
    try {
      const res = await request<ConfiguracionSistema>('/configuracion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dto),
      });

      if (res && res.success && res.data) {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('cache_configuracion_sistema', JSON.stringify(res.data));
          }
        } catch {}
        return res;
      }
      if (res && !res.success) {
        return res;
      }
      throw new Error(res?.message || 'Error al guardar configuraciÃ³n.');
    } catch (err: any) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('cache_configuracion_sistema', JSON.stringify(dto));
        }
        return { success: true, data: dto, message: 'ConfiguraciÃ³n guardada en almacenamiento local (modo sin conexiÃ³n).' };
      } catch {}
      return { success: false, message: err?.message || 'Error al guardar la configuraciÃ³n.' };
    }
  },
};

export function generarNombreBackup(fecha: Date = new Date()): string {
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = meses[fecha.getMonth()];
  const anio = fecha.getFullYear();
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `Backup_${dia}${mes}${anio}_${horas}${minutos}.zip`;
}

export default api;
