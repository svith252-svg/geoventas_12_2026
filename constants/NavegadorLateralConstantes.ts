/**
 * ============================================================================
 * CONSTANTES DE MEDIDAS Y RESPONSIVE DEL NAVEGADOR LATERAL - GEOVENTAS
 * ============================================================================
 * Define las dimensiones estándar, alturas mínimas, tipografía e iconos
 * según los breakpoints de la especificación técnica.
 * ============================================================================
 */

export interface MedidasNavegadorLateral {
  anchoPanel: number;
  altoMinItem: number;
  altoMinItemHijo: number;
  tamanioTextoItem: number;
  tamanioTextoItemHijo: number;
  tamanioIcono: number;
  tamanioIconoHijo: number;
  tamanioTituloGrupo: number;
  paddingTarjetaUsuario: number;
  anilloFoco: number;
  ocultarSubtituloLogo: boolean;
  paddingLogoVertical: { arriba: number; abajo: number };
  margenTituloGrupo: { arriba: number; abajo: number; primerGrupoArriba: number };
  margenInferiorTarjetaUsuario: number;
}

export const BREAKPOINTS_NAVEGADOR = {
  celularPequenoMax: 360,
  celularMax: 600,
  tabletMax: 1023,
  escritorioMax: 1919,
  pocaAlturaMax: 520,
} as const;

/**
 * Calcula dinámicamente las medidas y espaciados de la barra lateral
 * a partir del ancho y alto de la ventana del dispositivo
 */
export function obtenerMedidasNavegadorLateral(
  anchoVentana: number,
  altoVentana: number
): MedidasNavegadorLateral {
  const esPocaAltura = altoVentana > 0 && altoVentana <= BREAKPOINTS_NAVEGADOR.pocaAlturaMax;
  const esCelularPequeno = anchoVentana <= BREAKPOINTS_NAVEGADOR.celularPequenoMax;
  const esCelular = anchoVentana <= BREAKPOINTS_NAVEGADOR.celularMax;
  const esTablet =
    anchoVentana > BREAKPOINTS_NAVEGADOR.celularMax &&
    anchoVentana <= BREAKPOINTS_NAVEGADOR.tabletMax;
  const esEscritorio =
    anchoVentana > BREAKPOINTS_NAVEGADOR.tabletMax &&
    anchoVentana <= BREAKPOINTS_NAVEGADOR.escritorioMax;
  const esPantallaGrande = anchoVentana > BREAKPOINTS_NAVEGADOR.escritorioMax;

  // 1. Ancho del panel
  let anchoPanel = 276;
  if (esCelular) {
    anchoPanel = Math.min(300, Math.round(anchoVentana * 0.86));
  } else if (esTablet) {
    anchoPanel = 288;
  } else if (esEscritorio) {
    anchoPanel = 276;
  } else if (esPantallaGrande) {
    anchoPanel = 296;
  }

  // 2. Altura de ítem base
  let altoMinItem = 44;
  let altoMinItemHijo = 38;
  if (esPocaAltura) {
    altoMinItem = 40;
    altoMinItemHijo = 34;
  } else if (esCelular || esPantallaGrande) {
    altoMinItem = 48;
    altoMinItemHijo = 40;
  } else if (esTablet) {
    altoMinItem = 46;
    altoMinItemHijo = 38;
  }

  // 3. Tipografía
  let tamanioTextoItem = 13.5;
  if (esCelularPequeno) {
    tamanioTextoItem = 13;
  } else if (esCelular) {
    tamanioTextoItem = 14;
  } else if (esPantallaGrande) {
    tamanioTextoItem = 14.5;
  }

  const tamanioTextoItemHijo = 13;

  // 4. Íconos
  let tamanioIcono = 21;
  let tamanioIconoHijo = 18;
  if (esCelular || esPantallaGrande) {
    tamanioIcono = 22;
    tamanioIconoHijo = 19;
  }

  // 5. Títulos de grupo
  let tamanioTituloGrupo = 10.5;
  if (esCelular || esPantallaGrande) {
    tamanioTituloGrupo = 11;
  }

  // 6. Tarjeta de usuario
  const paddingTarjetaUsuario = esCelular ? 12 : 10;
  const margenInferiorTarjetaUsuario = esPocaAltura ? 8 : 14;

  // 7. Logo y márgenes especiales para pantallas de poca altura
  const paddingLogoVertical = esPocaAltura
    ? { arriba: 12, abajo: 8 }
    : { arriba: 20, abajo: 14 };

  const ocultarSubtituloLogo = esPocaAltura;

  const margenTituloGrupo = esPocaAltura
    ? { arriba: 12, abajo: 4, primerGrupoArriba: 6 }
    : { arriba: 20, abajo: 6, primerGrupoArriba: 8 };

  const anilloFoco = esPantallaGrande ? 3 : 2;

  return {
    anchoPanel,
    altoMinItem,
    altoMinItemHijo,
    tamanioTextoItem,
    tamanioTextoItemHijo,
    tamanioIcono,
    tamanioIconoHijo,
    tamanioTituloGrupo,
    paddingTarjetaUsuario,
    anilloFoco,
    ocultarSubtituloLogo,
    paddingLogoVertical,
    margenTituloGrupo,
    margenInferiorTarjetaUsuario,
  };
}
