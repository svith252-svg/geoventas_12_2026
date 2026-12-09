// ====================================================================
// Servicio de Planos CAD y Geometría Vectorial para GeoVentas
// Soporta subida multipart/form-data con progreso real, cancelación
// por AbortSignal, renovación automática de sesión JWT y compatibilidad
// entre Expo Web y React Native.
// ====================================================================

import { API_BASE_URL, renovarTokenSesion } from './api';
import { getSessionToken, clearUserSession, notifySessionExpired } from './sessionStorage';
import {
  ApiResponse,
  ArchivoPlano,
  ResultadoProcesamientoPlano,
  ProcesarPlanoRequest,
  EstadoProcesamientoPlano,
  ConfirmarImportacionRequest,
  ResultadoImportacionFinal,
} from '../types';

export interface ArchivoParaSubir {
  uri?: string;
  name: string;
  type?: string;
  size?: number;
  file?: File | Blob;
}

/**
 * Petición fetch autenticada con renovación automática transparente ante expiración (HTTP 401)
 */
async function ejecutarFetchAutenticado(
  url: string,
  opciones: RequestInit,
  esReintento: boolean = false
): Promise<Response> {
  let token = getSessionToken();
  if (!token) {
    token = await renovarTokenSesion();
  }

  const encabezados = new Headers(opciones.headers || {});
  if (token) {
    encabezados.set('Authorization', `Bearer ${token}`);
  }

  const respuesta = await fetch(url, { ...opciones, headers: encabezados });

  if (respuesta.status === 401 && !esReintento) {
    const nuevoToken = await renovarTokenSesion();
    if (nuevoToken) {
      encabezados.set('Authorization', `Bearer ${nuevoToken}`);
      return await fetch(url, { ...opciones, headers: encabezados });
    } else {
      clearUserSession();
      notifySessionExpired('unauthorized');
    }
  }

  return respuesta;
}

function enviarMultipart(archivos: ArchivoParaSubir[], proyectoId: string | undefined, token: string,
  onProgress?: (porcentaje: number) => void, signal?: AbortSignal, procesarEnBackground = true
): Promise<{ status: number; respuesta: ApiResponse<ArchivoPlano[]> }> {
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    let terminado = false;
    const terminar = (status: number, respuesta: ApiResponse<ArchivoPlano[]>) => {
      if (terminado) return;
      terminado = true; signal?.removeEventListener('abort', cancelar);
      resolve({ status, respuesta });
    };
    const cancelar = () => { xhr.abort(); terminar(0, { success:false, message:'Subida cancelada.' }); };
    try {
      if (signal?.aborted) { cancelar(); return; }
      if (!archivos.length || archivos.some(a => !a.file && !a.uri)) throw new Error('No se pudo acceder al archivo seleccionado.');
      xhr.open('POST', `${API_BASE_URL}/planos/subir?procesarEnBackground=${procesarEnBackground}`, true);
      xhr.timeout = 180000;
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Accept', 'application/json');
      signal?.addEventListener('abort', cancelar, { once:true });
      if (xhr.upload) xhr.upload.onprogress = event => {
        if (event.lengthComputable && !terminado) onProgress?.(Math.round(event.loaded / event.total * 100));
      };
      xhr.onload = () => {
        try {
          const respuesta = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && respuesta.success) {
            onProgress?.(100); terminar(xhr.status, respuesta);
          } else terminar(xhr.status, { success:false, message:respuesta.message || `El servidor rechazó el archivo (HTTP ${xhr.status}).` });
        } catch { terminar(xhr.status, { success:false, message:`Respuesta no válida del servidor (HTTP ${xhr.status}).` }); }
      };
      xhr.onerror = () => terminar(0, { success:false, message:'Error de conexión durante la subida.' });
      xhr.ontimeout = () => terminar(0, { success:false, message:'Se agotó el tiempo de subida.' });
      xhr.onabort = () => terminar(0, { success:false, message:'Subida cancelada.' });
      const formData = new FormData();
      if (proyectoId) formData.append('proyectoId', proyectoId);
      for (const item of archivos) {
        if (item.file) formData.append('archivos', item.file, item.name);
        else formData.append('archivos', { uri:item.uri, name:item.name, type:item.type || 'application/octet-stream' } as any);
      }
      xhr.send(formData);
    } catch (err:any) { terminar(0, { success:false, message:err?.message || 'No se pudo preparar la subida.' }); }
  });
}

export const planosService = {
  obtenerContenido: async (archivoId: string, signal?: AbortSignal): Promise<Blob> => {
    const response = await ejecutarFetchAutenticado(`${API_BASE_URL}/planos/${archivoId}/contenido`, { method:'GET', signal });
    if (!response.ok) throw new Error(`No se pudo abrir el plano original (HTTP ${response.status}).`);
    return response.blob();
  },
  /**
   * Sube uno o varios archivos de planos utilizando FormData y XMLHttpRequest
   * para obtener el porcentaje real de subida (0 a 100%) y soporte de cancelación.
   * Maneja de forma transparente la renovación de tokens JWT ante HTTP 401.
   */
  subirArchivos: async (
    archivos: ArchivoParaSubir[], proyectoId?: string,
    onProgress?: (porcentaje: number) => void, signal?: AbortSignal,
    options: { procesarEnBackground?: boolean; esReintento?: boolean } = {}
  ): Promise<ApiResponse<ArchivoPlano[]>> => {
    try {
      if (signal?.aborted) return { success:false, message:'Subida cancelada.' };
      const token = getSessionToken() || await renovarTokenSesion();
      if (!token) { notifySessionExpired('unauthorized'); return { success:false, message:'Inicie sesion para subir el plano.' }; }
      const response = await enviarMultipart(
        archivos,
        proyectoId,
        token,
        onProgress,
        signal,
        options.procesarEnBackground ?? true,
      );
      if (response.status === 401 && !options.esReintento && !signal?.aborted) {
        const nuevo = await renovarTokenSesion();
        if (nuevo) {
          return planosService.subirArchivos(archivos, proyectoId, onProgress, signal, {
            ...options,
            esReintento: true,
          });
        }
        clearUserSession(); notifySessionExpired('unauthorized');
      }
      return response.respuesta;
    } catch (err:any) {
      return { success:false, message:err?.message || 'No se pudo subir el archivo.' };
    }
  },

  /**
   * Solicita el procesamiento y extracción de geometría vectorial del plano
   */
  procesarPlano: async (
    archivoId: string,
    params?: ProcesarPlanoRequest,
    signal?: AbortSignal
  ): Promise<ApiResponse<ResultadoProcesamientoPlano>> => {
    try {
      const response = await ejecutarFetchAutenticado(
        `${API_BASE_URL}/planos/${archivoId}/procesar`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(params || {}),
          signal,
        }
      );

      const data = await response.json();
      return data;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { success: false, message: 'Operación cancelada.' };
      }
      return {
        success: false,
        message: err?.message || 'Error de comunicación al procesar el plano.',
      };
    }
  },

  /**
   * Consulta el estado actual de la lectura del plano (para polling)
   */
  obtenerEstado: async (
    archivoId: string, signal?: AbortSignal
  ): Promise<ApiResponse<EstadoProcesamientoPlano>> => {
    try {
      const response = await ejecutarFetchAutenticado(
        `${API_BASE_URL}/planos/${archivoId}/estado`,
        {
          method: 'GET',
          signal,
          headers: {
            Accept: 'application/json',
          },
        }
      );

      return await response.json();
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al consultar estado de procesamiento.',
      };
    }
  },

  /**
   * Confirma la importación y guarda transaccionalmente las manzanas y lotes
   */
  confirmarImportacion: async (
    archivoId: string,
    datos: ConfirmarImportacionRequest
  ): Promise<ApiResponse<ResultadoImportacionFinal>> => {
    try {
      const response = await ejecutarFetchAutenticado(
        `${API_BASE_URL}/planos/${archivoId}/guardar`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(datos),
        }
      );

      return await response.json();
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al guardar los datos del plano.',
      };
    }
  },

  /**
   * Obtiene la información registrada de un archivo
   */
  obtenerArchivo: async (
    archivoId: string
  ): Promise<ApiResponse<ArchivoPlano>> => {
    try {
      const response = await ejecutarFetchAutenticado(
        `${API_BASE_URL}/planos/${archivoId}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
        }
      );

      return await response.json();
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al consultar archivo.',
      };
    }
  },

  /**
   * Obtiene la lista de planos asociados a un proyecto
   */
  listarPorProyecto: async (
    proyectoId: string
  ): Promise<ApiResponse<ArchivoPlano[]>> => {
    try {
      const response = await ejecutarFetchAutenticado(
        `${API_BASE_URL}/planos?proyectoId=${encodeURIComponent(proyectoId)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
        }
      );

      if (!response.ok) {
        return { success:false, message:`No se pudieron listar los planos (HTTP ${response.status}).` };
      }
      return await response.json();
    } catch {
      return { success:false, message:'No se pudo conectar con el servidor para listar los planos.' };
    }
  },
};

export default planosService;
