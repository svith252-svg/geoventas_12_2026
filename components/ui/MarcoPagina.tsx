import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  LayoutChangeEvent,
} from 'react-native';
import { SCREENS } from '../../constants/Screens';
import {
  calcularMargenMarco,
  useMarcoContenido,
  MargenContenidoCalculado,
} from '../../constants/Layout';

/**
 * Pantallas que por su naturaleza gráfica o interactiva deben usar el 100%
 * del espacio disponible sin marco ni márgenes restrictivos
 */
export const PANTALLAS_SIN_MARCO: readonly string[] = [
  SCREENS.AUTOCAD,
  SCREENS.VISOR_PUBLICO,
  'AutoCad',
  'VisorPublico',
  'autocad',
  'visor',
];

/**
 * Pantallas sin scroll de página que administran su propia distribución interna
 */
export const PANTALLAS_SIN_SCROLL: readonly string[] = [
  SCREENS.GESTION_USUARIOS,
  SCREENS.OTRAS_CONFIGURACIONES,
  SCREENS.REGISTRO_PROYECTO,
  SCREENS.GESTION_MANZANAS,
  SCREENS.INGRESOS_DIARIOS,
  SCREENS.REGISTRO_CLIENTE,
  SCREENS.REGISTRO_ASESOR,
  'GestionUsuarios',
  'OtrasConfiguraciones',
  'RegistroProyecto',
  'GestionManzanas',
  'IngresosDiarios',
  'RegistroCliente',
  'RegistroAsesor',
  'Clientes',
  'Asesores',
];

export interface MarcoPaginaContextoValor extends MargenContenidoCalculado {
  sinMarco: boolean;
  esPantallaSinScroll: boolean;
  estiloScrollContenido: ViewStyle;
}

const MarcoPaginaContext = createContext<MarcoPaginaContextoValor | null>(null);

/**
 * Hook para acceder a las dimensiones y estado del marco compartido
 */
export function useMarcoPaginaContext(): MarcoPaginaContextoValor {
  const contexto = useContext(MarcoPaginaContext);
  const medidasFallback = useMarcoContenido();

  if (contexto) {
    return contexto;
  }

  return {
    ...medidasFallback,
    sinMarco: false,
    esPantallaSinScroll: false,
    estiloScrollContenido: {
      flexGrow: 1,
      width: '100%',
    },
  };
}

export interface MarcoPaginaProps {
  children: React.ReactNode;
  pantallaActual?: string | null;
  sinMarco?: boolean;
  estiloContenedor?: StyleProp<ViewStyle>;
}

/**
 * ============================================================================
 * MARCO DE CONTENIDO GLOBAL CORPORATIVO DE GEOVENTAS
 * ============================================================================
 * Proporciona un marco único, simétrico, responsivo y perfectamente centrado
 * para todas las pantallas del sistema sin requerir configuración individual.
 *
 * Parámetros obligatorios:
 * - Padding horizontal: clamp(16px, 3vw, 56px)
 * - Padding superior escritorio: 28px
 * - Padding superior móvil: 16px
 * - Padding inferior: 24px
 * - Ancho máximo interior: 1600px
 * - Alineación: Centrada horizontalmente en el espacio disponible
 * - Box sizing web: border-box
 * - Cero scroll horizontal a nivel de página
 * ============================================================================
 */
export const MarcoPagina: React.FC<MarcoPaginaProps> = ({
  children,
  pantallaActual,
  sinMarco: sinMarcoExplicito,
  estiloContenedor,
}) => {
  const [tamanoArea, setTamanoArea] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const margenVentana = useMarcoContenido(tamanoArea.width || undefined);

  // Determinar si la pantalla actual tiene la excepción de ancho completo
  const esSinMarco =
    sinMarcoExplicito ||
    (pantallaActual ? PANTALLAS_SIN_MARCO.includes(pantallaActual) : false);

  const esPantallaSinScroll = pantallaActual
    ? PANTALLAS_SIN_SCROLL.includes(pantallaActual)
    : false;

  // Cálculo en base al ancho real disponible del área de trabajo
  const margen = useMemo(() => {
    if (tamanoArea.width > 0) {
      return calcularMargenMarco(
        tamanoArea.width,
        tamanoArea.height,
        margenVentana.insets,
        tamanoArea.width < 720
      );
    }
    return margenVentana;
  }, [tamanoArea.width, tamanoArea.height, margenVentana]);

  // Estilo común para pantallas secundarias que consumen useMarcoPaginaContext()
  const estiloScrollContenido = useMemo<ViewStyle>(() => {
    return {
      flexGrow: 1,
      width: '100%',
    };
  }, []);

  const valorContexto = useMemo<MarcoPaginaContextoValor>(() => {
    return {
      ...margen,
      sinMarco: esSinMarco,
      esPantallaSinScroll,
      estiloScrollContenido,
    };
  }, [margen, esSinMarco, esPantallaSinScroll, estiloScrollContenido]);

  const manejarLayout = (evento: LayoutChangeEvent) => {
    const { width, height } = evento.nativeEvent.layout;
    if (
      Math.abs(width - tamanoArea.width) >= 2 ||
      Math.abs(height - tamanoArea.height) >= 2
    ) {
      setTamanoArea({ width, height });
    }
  };

  // CASO 1: Excepción de ancho completo (AutoCAD, visores de planos)
  if (esSinMarco) {
    return (
      <MarcoPaginaContext.Provider value={valorContexto}>
        <View
          style={[styles.contenedorSinMarco, estiloContenedor]}
          onLayout={manejarLayout}
          {...(Platform.OS === 'web'
            ? ({ 'data-marco-global': 'sin-marco' } as any)
            : {})}
        >
          {children}
        </View>
      </MarcoPaginaContext.Provider>
    );
  }

  // CASO 2: Marco Global Corporativo Universal para todas las pantallas del sistema
  return (
    <MarcoPaginaContext.Provider value={valorContexto}>
      <View
        style={[styles.contenedorExterno, estiloContenedor]}
        onLayout={manejarLayout}
        {...(Platform.OS === 'web'
          ? ({ 'data-marco-global': 'contenedor-externo' } as any)
          : {})}
      >
        <View
          style={[
            styles.contenedorInterno,
            {
              maxWidth: margen.anchoMax,
              paddingHorizontal: margen.lateral,
              paddingTop: margen.arriba,
              paddingBottom: margen.abajo,
            },
          ]}
          {...(Platform.OS === 'web'
            ? ({ 'data-marco-global': 'marco-centrado' } as any)
            : {})}
        >
          {children}
        </View>
      </View>
    </MarcoPaginaContext.Provider>
  );
};

export default MarcoPagina;

const styles = StyleSheet.create({
  contenedorSinMarco: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          boxSizing: 'border-box',
          overflowX: 'hidden',
        } as any)
      : {}),
  },
  contenedorExterno: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({
          boxSizing: 'border-box',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        } as any)
      : {}),
  },
  contenedorInterno: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    width: '100%',
    alignSelf: 'center',
    ...(Platform.OS === 'web'
      ? ({
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
        } as any)
      : {}),
  },
});
