import { resolveApiBaseUrl } from './api';

export type CategoriaImagen = 'clientes' | 'asesores' | 'proyectos' | 'empresa';

const getBaseUrl = (): string => {
  return resolveApiBaseUrl().replace(/\/api\/?$/, '');
};

/**
 * Obtiene la URL pública o de API para recuperar la imagen de un registro por su ID.
 * Nombre de archivo en servidor: {id}.ext
 */
export function obtenerUrlImagen(categoria: CategoriaImagen, id: string | number): string {
  if (!id) return '';
  return `${getBaseUrl()}/api/imagenes/${categoria}/${encodeURIComponent(id)}`;
}

/**
 * Verifica información de la imagen de un registro.
 */
export async function consultarInfoImagen(categoria: CategoriaImagen, id: string | number) {
  try {
    const res = await fetch(`${getBaseUrl()}/api/imagenes/${categoria}/${encodeURIComponent(id)}/info`);
    if (!res.ok) return { exists: false, url: null };
    return await res.json();
  } catch {
    return { exists: false, url: null };
  }
}

/**
 * Sube o reemplaza una imagen asociada al ID del registro.
 * El servidor la guarda como {id}.ext para enlazar directamente con la tabla correspondiente.
 */
export async function subirImagenRegistro(
  categoria: CategoriaImagen,
  id: string | number,
  archivoOBase64: File | Blob | string,
  formato: string = 'jpg'
): Promise<{ success: boolean; url: string; fileName: string }> {
  if (typeof archivoOBase64 === 'string') {
    // Envío vía Base64
    const res = await fetch(`${getBaseUrl()}/api/imagenes/${categoria}/${encodeURIComponent(id)}/base64`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64: archivoOBase64, formato }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} al subir imagen.`);
    return await res.json();
  } else {
    // Envío vía FormData
    const formData = new FormData();
    formData.append('archivo', archivoOBase64);
    const res = await fetch(`${getBaseUrl()}/api/imagenes/${categoria}/${encodeURIComponent(id)}`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error(`Error ${res.status} al subir imagen.`);
    return await res.json();
  }
}

/**
 * Elimina la imagen de un registro por su ID.
 */
export async function eliminarImagenRegistro(categoria: CategoriaImagen, id: string | number): Promise<boolean> {
  try {
    const res = await fetch(`${getBaseUrl()}/api/imagenes/${categoria}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}
