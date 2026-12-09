// ====================================================================
// Servicio Centralizado de Control de Acceso Basado en Roles y Permisos (RBAC)
// Aplica el principio de Menor Privilegio y Denegación por Defecto
// ====================================================================

import { SCREENS } from '../constants/Screens';
import { SeccionMenuConfig, ElementoMenuConfig } from '../components/ui/BarraLateral';

export type RolSistema = 'Owner' | 'Administrador' | 'Gerente' | 'Cajero' | 'Vendedor' | 'Cliente' | 'Usuario';
export type TipoAccion = 'ver' | 'crear' | 'editar' | 'eliminar' | 'aprobar' | 'exportar';

/**
 * Normaliza cualquier variante de cadena de rol al catálogo canónico del sistema
 */
export function normalizarRol(rol?: string | null): RolSistema {
  const r = String(rol || '').trim().toLowerCase();
  if (r === 'owner' || r === 'propietario' || r === 'dueño' || r === 'dueno') return 'Owner';
  if (r === 'administrador' || r === 'admin') return 'Administrador';
  if (r === 'gerente') return 'Gerente';
  if (r === 'cajero' || r === 'cajera' || r.includes('tesorer') || r.includes('caj')) return 'Cajero';
  if (r === 'cliente') return 'Cliente';
  if (r === 'usuario') return 'Usuario';
  if (r.includes('asesor') || r.includes('vendedor')) return 'Vendedor';
  return 'Usuario'; // Por seguridad, el rol no reconocido cae en consulta básica, nunca permisos elevados
}

/**
 * Determina si el usuario tiene perfil o permisos de Tesorería para registrar operaciones y ventas.
 */
export function esPerfilTesoreria(user?: any | null): boolean {
  if (!user) return false;
  if (esUsuarioOwner(user)) return true;
  const rol = normalizarRol(user.rol || user.role || user.perfil);
  if (rol === 'Cajero' || rol === 'Administrador' || rol === 'Owner') return true;
  const r = String(user.rol || user.role || user.perfil || '').toLowerCase();
  if (r.includes('tesorer') || r.includes('caj') || r.includes('admin') || r.includes('owner')) return true;
  return tienePermisoPantalla(user, SCREENS.REGISTRO_PAGO);
}

/**
 * Identifica si la sesión corresponde a la cuenta Dueño / Superadministrador
 */
export function esUsuarioOwner(user?: any | null): boolean {
  if (!user) return false;
  const email = String(user.email || user.correo || '').trim().toLowerCase();
  if (
    email === 'elvisdelaguila@gmail.com' ||
    email === 'edelaguila@gmail.com' ||
    email === 'dueno@geoventas.somee.com' ||
    email === 'dueño@geoventas.somee.com' ||
    email === 'propietario@geoventas.somee.com'
  ) return true;
  const rol = normalizarRol(user.rol || user.role || user.perfil);
  return rol === 'Owner';
}

/**
 * Matriz de Permisos Predeterminados por Perfil (Presets Base)
 * Denegar por Defecto: Toda pantalla que no esté explícitamente en true será rechazada
 */
export const PRESETS_POR_ROL: Record<RolSistema, Record<string, boolean>> = {
  // 1. OWNER / DUEÑO: Acceso irrestricto
  Owner: {
    [SCREENS.DASHBOARD]: true,
    [SCREENS.CAJA]: true,
    [SCREENS.COBROS]: true,
    [SCREENS.REGISTRO_PAGO]: true,
    [SCREENS.PAGOS]: true,
    [SCREENS.INGRESOS_DIARIOS]: true,
    [SCREENS.PLANILLA_COMISION]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.REGISTRO_PROYECTO]: true,
    [SCREENS.REPORTE_PROYECTOS]: true,
    [SCREENS.AUTOCAD]: true,
    [SCREENS.VISOR_PUBLICO]: true,
    [SCREENS.REGISTRO_MANZANA]: true,
    [SCREENS.GESTION_MANZANAS]: true,
    [SCREENS.REGISTRO_LOTE]: true,
    [SCREENS.LOTES]: true,
    [SCREENS.REGISTRO_CLIENTE]: true,
    [SCREENS.REGISTRO_ASESOR]: true,
    [SCREENS.REPORTE_CLIENTES]: true,
    [SCREENS.REPORTE_ASESORES]: true,
    [SCREENS.REPORTE_PAGOS]: true,
    [SCREENS.GESTION_USUARIOS]: true,
    [SCREENS.REGISTRO_USUARIOS]: true,
    [SCREENS.CONFIGURACION_INICIAL]: true,
    [SCREENS.EMPRESA]: true,
    [SCREENS.PERFILES]: true,
    [SCREENS.LIMPIAR_DATOS]: true,
    [SCREENS.DATOS_PRUEBA]: true,
    [SCREENS.BACKUP_DB]: true,
    [SCREENS.TRAMOS_COMISION]: true,
    [SCREENS.TEMA]: true,
    [SCREENS.OTRAS_CONFIGURACIONES]: true,
    [SCREENS.PROVINCIAS]: true,
    [SCREENS.DISTRITOS]: true,
    [SCREENS.CIUDADES]: true,
    [SCREENS.IMPRIMIR_LOTES]: true,
    [SCREENS.IMPRIMIR_CLIENTES]: true,
    [SCREENS.IMPRIMIR_ASESORES]: true,
    [SCREENS.IMPRIMIR_COMISIONES]: true,
    [SCREENS.IMPRIMIR_PRESTAMOS]: true,
    [SCREENS.IMPRIMIR_PAGOS]: true,
    [SCREENS.IMPRIMIR_ARQUEO]: true,
    [SCREENS.IMPRIMIR_EGRESOS]: true,
  },

  // 2. ADMINISTRADOR: Gestión operativa completa excepto funciones destructivas de Dueño
  Administrador: {
    [SCREENS.DASHBOARD]: true,
    [SCREENS.CAJA]: true,
    [SCREENS.COBROS]: true,
    [SCREENS.REGISTRO_PAGO]: true,
    [SCREENS.PAGOS]: true,
    [SCREENS.INGRESOS_DIARIOS]: true,
    [SCREENS.PLANILLA_COMISION]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.REGISTRO_PROYECTO]: true,
    [SCREENS.REPORTE_PROYECTOS]: true,
    [SCREENS.AUTOCAD]: true,
    [SCREENS.VISOR_PUBLICO]: true,
    [SCREENS.REGISTRO_MANZANA]: true,
    [SCREENS.GESTION_MANZANAS]: true,
    [SCREENS.REGISTRO_LOTE]: true,
    [SCREENS.LOTES]: true,
    [SCREENS.REGISTRO_CLIENTE]: true,
    [SCREENS.REGISTRO_ASESOR]: true,
    [SCREENS.REPORTE_CLIENTES]: true,
    [SCREENS.REPORTE_ASESORES]: true,
    [SCREENS.REPORTE_PAGOS]: true,
    [SCREENS.GESTION_USUARIOS]: true,
    [SCREENS.REGISTRO_USUARIOS]: true,
    [SCREENS.CONFIGURACION_INICIAL]: true,
    [SCREENS.EMPRESA]: true,
    [SCREENS.PERFILES]: true,
    [SCREENS.TRAMOS_COMISION]: true,
    [SCREENS.TEMA]: true,
    [SCREENS.OTRAS_CONFIGURACIONES]: true,
    [SCREENS.PROVINCIAS]: true,
    [SCREENS.DISTRITOS]: true,
    [SCREENS.CIUDADES]: true,
    [SCREENS.IMPRIMIR_LOTES]: true,
    [SCREENS.IMPRIMIR_CLIENTES]: true,
    [SCREENS.IMPRIMIR_ASESORES]: true,
    [SCREENS.IMPRIMIR_COMISIONES]: true,
    [SCREENS.IMPRIMIR_PRESTAMOS]: true,
    [SCREENS.IMPRIMIR_PAGOS]: true,
    [SCREENS.IMPRIMIR_ARQUEO]: true,
    [SCREENS.IMPRIMIR_EGRESOS]: true,
    // Restringidos explícitamente:
    [SCREENS.LIMPIAR_DATOS]: false,
    [SCREENS.DATOS_PRUEBA]: false,
    [SCREENS.BACKUP_DB]: false,
  },

  // 3. GERENTE: Vista ejecutiva y módulo de reportes e informes (Solo Lectura)
  Gerente: {
    [SCREENS.DASHBOARD]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.REPORTE_PROYECTOS]: true,
    [SCREENS.REPORTE_CLIENTES]: true,
    [SCREENS.REPORTE_ASESORES]: true,
    [SCREENS.REPORTE_PAGOS]: true,
    [SCREENS.IMPRIMIR_LOTES]: true,
    [SCREENS.IMPRIMIR_CLIENTES]: true,
    [SCREENS.IMPRIMIR_ASESORES]: true,
    [SCREENS.IMPRIMIR_COMISIONES]: true,
    [SCREENS.IMPRIMIR_PRESTAMOS]: true,
    [SCREENS.IMPRIMIR_PAGOS]: true,
    [SCREENS.IMPRIMIR_ARQUEO]: true,
    [SCREENS.IMPRIMIR_EGRESOS]: true,
    [SCREENS.TEMA]: true,
  },

  // 4. CAJERO: Operaciones de caja, cobranzas, ingresos, pagos y comprobantes
  Cajero: {
    [SCREENS.CAJA]: true,
    [SCREENS.COBROS]: true,
    [SCREENS.REGISTRO_PAGO]: true,
    [SCREENS.PAGOS]: true,
    [SCREENS.INGRESOS_DIARIOS]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.REGISTRO_CLIENTE]: true,
    [SCREENS.IMPRIMIR_PAGOS]: true,
    [SCREENS.IMPRIMIR_ARQUEO]: true,
    [SCREENS.IMPRIMIR_EGRESOS]: true,
    [SCREENS.TEMA]: true,
  },

  // 5. VENDEDOR / ASESOR: Catálogo de lotes, simulador, clientes y sus comisiones
  Vendedor: {
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.REGISTRO_CLIENTE]: true,
    [SCREENS.PLANILLA_COMISION]: true,
    [SCREENS.LOTES]: true,
    [SCREENS.IMPRIMIR_LOTES]: true,
    [SCREENS.IMPRIMIR_CLIENTES]: true,
    [SCREENS.IMPRIMIR_COMISIONES]: true,
    [SCREENS.TEMA]: true,
  },

  // 6. USUARIO: Consulta básica de disponibilidad de lotes y simulador
  Usuario: {
    [SCREENS.LOTES]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.TEMA]: true,
  },

  // 7. CLIENTE: Portal de consultas personales (sus lotes, sus pagos y simulador)
  Cliente: {
    [SCREENS.LOTES]: true,
    [SCREENS.SIMULADOR_CREDITO]: true,
    [SCREENS.PAGOS]: true,
    [SCREENS.TEMA]: true,
  },
};

/**
 * Determina si el usuario autenticado tiene permiso para acceder a una pantalla.
 * Orden de evaluación:
 * 1. Owner / Superadmin -> Siempre true
 * 2. PermisosJson guardados individualmente para el usuario -> Prevalece sobre el rol
 * 3. Matriz de permisos del rol asignado -> Prevalece si no hay override
 * 4. Denegar por defecto -> false
 */
export function tienePermisoPantalla(user: any, screenId: string | null | undefined): boolean {
  if (!screenId) return false;

  // 0. Pantallas públicas o abiertas sin autenticación
  if (
    screenId === SCREENS.LOGIN ||
    screenId === 'Login' ||
    screenId === SCREENS.RECUPERAR_CLAVE ||
    screenId === 'RecuperarClave' ||
    screenId === SCREENS.VISOR_PUBLICO ||
    screenId === 'VisorPublico'
  ) {
    return true;
  }

  if (!user) return false;

  // 1. Dueño / Superadmin garantizado
  if (esUsuarioOwner(user)) return true;

  // 2. Overrides individuales guardados en BD (PermisosJson)
  const permisosRaw = user.permisosJson || user.permisos;
  if (permisosRaw) {
    try {
      const obj = typeof permisosRaw === 'string' ? JSON.parse(permisosRaw) : permisosRaw;
      if (obj && typeof obj === 'object' && typeof obj[screenId] === 'boolean') {
        return obj[screenId];
      }
    } catch {
      // Continuar al preset de rol si el JSON está corrupto
    }
  }

  // 3. Preset por Rol asignado
  const rol = normalizarRol(user.rol || user.role || user.perfil);
  const preset = PRESETS_POR_ROL[rol];
  if (preset && typeof preset[screenId] === 'boolean') {
    return preset[screenId];
  }

  // 4. Denegación por Defecto
  return false;
}

/**
 * Valida permisos granulares para acciones dentro de los formularios (Ver, Crear, Editar, Eliminar, etc.)
 */
export function tienePermisoAccion(user: any, screenId: string, accion: TipoAccion): boolean {
  if (!user) return false;
  if (esUsuarioOwner(user)) return true;

  // Primero debe tener acceso a la pantalla
  if (!tienePermisoPantalla(user, screenId)) return false;

  const rol = normalizarRol(user.rol || user.role || user.perfil);

  switch (rol) {
    case 'Administrador':
      // Admin puede todo excepto acciones críticas de Owner (ej. limpiar base de datos)
      if (screenId === SCREENS.LIMPIAR_DATOS || screenId === SCREENS.DATOS_PRUEBA) {
        return false;
      }
      return true;

    case 'Gerente':
      // Gerente tiene acceso de auditoría y lectura
      return accion === 'ver' || accion === 'exportar';

    case 'Cajero':
      // Cajero puede ver y registrar operaciones de caja/pagos, pero no eliminar ni configurar maestros
      if (accion === 'eliminar') return false;
      if (accion === 'crear') {
        return (
          screenId === SCREENS.CAJA ||
          screenId === SCREENS.REGISTRO_PAGO ||
          screenId === SCREENS.PAGOS ||
          screenId === SCREENS.INGRESOS_DIARIOS ||
          screenId === SCREENS.COBROS ||
          screenId === SCREENS.REGISTRO_CLIENTE
        );
      }
      if (accion === 'editar') {
        return screenId === SCREENS.REGISTRO_CLIENTE;
      }
      return accion === 'ver' || accion === 'exportar';

    case 'Vendedor':
      // Vendedor puede registrar y editar clientes y simulaciones. No puede eliminar ni modificar maestros estructurales
      if (accion === 'eliminar' || accion === 'aprobar') return false;
      if (accion === 'crear') {
        return (
          screenId === SCREENS.REGISTRO_CLIENTE ||
          screenId === SCREENS.CLIENTES ||
          screenId === SCREENS.SIMULADOR_CREDITO
        );
      }
      if (accion === 'editar') {
        return screenId === SCREENS.REGISTRO_CLIENTE || screenId === SCREENS.CLIENTES;
      }
      return accion === 'ver' || accion === 'exportar';

    case 'Cliente':
      // Cliente es solo lectura de su información
      return accion === 'ver';

    default:
      return false;
  }
}

/**
 * Filtra dinámicamente las secciones y elementos del menú lateral o principal
 * garantizando que NINGUNA opción restringida se presente al usuario.
 * Las secciones o submenús sin hijos autorizados se ocultan de inmediato.
 */
export function filtrarMenuPorPermisos(
  secciones: SeccionMenuConfig[],
  user: any
): SeccionMenuConfig[] {
  if (!user) return [];

  return secciones
    .map((seccion) => {
      const itemsFiltrados = seccion.items
        .map((item) => {
          // Si el ítem contiene submenú desplegable (children)
          if (item.children && item.children.length > 0) {
            const hijosPermitidos = item.children.filter((hijo) =>
              tienePermisoPantalla(user, hijo.key)
            );

            // Si ningún hijo está autorizado, se oculta el padre por completo
            if (hijosPermitidos.length === 0) {
              return null;
            }

            return {
              ...item,
              children: hijosPermitidos,
            };
          }

          // Ítem simple
          if (tienePermisoPantalla(user, item.key)) {
            return item;
          }

          return null;
        })
        .filter(Boolean) as ElementoMenuConfig[];

      return {
        ...seccion,
        items: itemsFiltrados,
      };
    })
    .filter((seccion) => seccion.items.length > 0);
}

/**
 * Resuelve la primera pantalla autorizada para el usuario actual
 * Usada para redirección segura cuando se intenta acceder a una ruta no autorizada
 */
export function obtenerPrimeraPantallaAutorizada(user: any): string {
  if (!user) return SCREENS.LOGIN;
  const rol = normalizarRol(user.rol || user.role || user.perfil);

  if (rol === 'Gerente') return SCREENS.IMPRIMIR_LOTES;
  if (rol === 'Cajero') return SCREENS.CAJA;
  if (rol === 'Cliente') return SCREENS.PAGOS;
  if (rol === 'Vendedor') return SCREENS.LOTES;
  if (rol === 'Usuario') return SCREENS.LOTES;

  if (tienePermisoPantalla(user, SCREENS.DASHBOARD)) return SCREENS.DASHBOARD;
  if (tienePermisoPantalla(user, SCREENS.CAJA)) return SCREENS.CAJA;
  if (tienePermisoPantalla(user, SCREENS.LOTES)) return SCREENS.LOTES;
  if (tienePermisoPantalla(user, SCREENS.SIMULADOR_CREDITO)) return SCREENS.SIMULADOR_CREDITO;
  if (tienePermisoPantalla(user, SCREENS.PAGOS)) return SCREENS.PAGOS;
  if (tienePermisoPantalla(user, SCREENS.IMPRIMIR_LOTES)) return SCREENS.IMPRIMIR_LOTES;

  return SCREENS.LOTES;
}
