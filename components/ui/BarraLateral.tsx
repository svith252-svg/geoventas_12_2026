import AppModal from './AppModal';
import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { api } from '../../services/api';
import { SCREENS } from '../../constants/Screens';
import { useTheme } from '../../services/themeService';
import {
  conAlfa,
  obtenerColoresDerivadosNavegador,
} from '../../utils/coloresNavegador';
import {
  obtenerMedidasNavegadorLateral,
} from '../../constants/NavegadorLateralConstantes';
import IconoMenu from './IconoMenu';
import { Key, User, LogOut } from 'lucide-react-native';

export interface ElementoMenuConfig {
  key: string;
  icon: string;
  label: string;
  isTab?: boolean;
  highlightButton?: boolean;
  children?: ElementoMenuConfig[];
}

export interface SeccionMenuConfig {
  title: string;
  items: ElementoMenuConfig[];
}

export interface BarraLateralProps {
  usuario: any;
  seccionesMenu: SeccionMenuConfig[];
  pestanaActual: string;
  subPantallaActiva: string | null;
  submenusExpandidos: Record<string, boolean>;
  alAlternarSubmenu: (clave: string) => void;
  alSeleccionarItem: (item: ElementoMenuConfig) => void;
  alNavegar: (pantalla: string, parametros?: any) => void;
  alCerrarMovil?: () => void;
  alCerrarSesion?: () => void;
  esMovilDrawer?: boolean;
}

/**
 * Mapea la clave de un ítem del menú a la clave del diccionario de íconos vectoriales
 */
export function resolverNombreIcono(clave: string, texto?: string): string {
  switch (clave) {
    case SCREENS.DASHBOARD:
      return 'hom';
    case SCREENS.CAJA:
      return 'wal';
    case SCREENS.COBROS:
      return 'rec';
    case SCREENS.REGISTRO_PAGO:
      return 'car';
    case SCREENS.PAGOS:
      return 'sal';
    case SCREENS.INGRESOS_DIARIOS:
      return 'tre';
    case SCREENS.PLANILLA_COMISION:
      return 'pla';
    case SCREENS.SIMULADOR_CREDITO:
      return 'cal';
    case SCREENS.IMPRIMIR_LOTES:
      return 'map';
    case SCREENS.IMPRIMIR_CLIENTES:
      return 'cli';
    case SCREENS.IMPRIMIR_ASESORES:
      return 'ase';
    case SCREENS.IMPRIMIR_COMISIONES:
      return 'com';
    case SCREENS.IMPRIMIR_PRESTAMOS:
      return 'ban';
    case SCREENS.IMPRIMIR_PAGOS:
      return 'rec';
    case SCREENS.CONFIGURACION_INICIAL:
      return 'rut';
    case SCREENS.EMPRESA:
      return 'emp';
    case SCREENS.GESTION_USUARIOS:
    case SCREENS.REGISTRO_USUARIOS:
    case 'users':
    case 'user':
    case 'usuario':
      return 'gus';
    case SCREENS.PERFILES:
      return 'prf';
    case 'SUBMENU_UBICACION':
    case 'ubicacion':
      return 'pin';
    case SCREENS.PROVINCIAS:
      return 'lay';
    case SCREENS.DEPARTAMENTOS:
      return 'map';
    case SCREENS.DISTRITOS:
      return 'pin';
    case SCREENS.CIUDADES:
      return 'cit';
    case 'SUBMENU_INMOBILIARIA':
    case 'inmobiliaria':
      return 'inm';
    case 'SUBMENU_INFORMES':
    case 'informes':
    case 'impresiones':
    case 'impresora':
    case 'print':
      return 'prn';
    case SCREENS.REGISTRO_PROYECTO:
      return 'fol';
    case SCREENS.REGISTRO_MANZANA:
    case SCREENS.GESTION_MANZANAS:
      return 'grd';
    case SCREENS.REGISTRO_LOTE:
    case SCREENS.LOTES:
      return 'lot';
    case SCREENS.REGISTRO_CLIENTE:
      return 'usp';
    case SCREENS.REGISTRO_ASESOR:
      return 'usc';
    case SCREENS.TRAMOS_COMISION:
      return 'tra';
    case SCREENS.OTRAS_CONFIGURACIONES:
      return 'sld';
    case SCREENS.TEMA:
      return 'pal';
    case SCREENS.LIMPIAR_DATOS:
      return 'trs';
    case SCREENS.DATOS_PRUEBA:
      return 'idc';
    case SCREENS.BACKUP_DB:
      return 'arc';
    default:
      if (texto && texto.toLowerCase().includes('proyecto')) return 'fol';
      if (texto && texto.toLowerCase().includes('lote')) return 'lot';
      if (texto && texto.toLowerCase().includes('pago')) return 'sal';
      return 'map';
  }
}

export const BarraLateral: React.FC<BarraLateralProps> = ({
  usuario,
  seccionesMenu,
  pestanaActual,
  subPantallaActiva,
  submenusExpandidos,
  alAlternarSubmenu,
  alSeleccionarItem,
  alNavegar,
  alCerrarMovil,
  alCerrarSesion,
  esMovilDrawer = false,
}) => {
  // Estados para el Menú Desplegable de Usuario y Cambio de Contraseña
  const [menuUsuarioVisible, setMenuUsuarioVisible] = useState(false);
  const [modalClaveVisible, setModalClaveVisible] = useState(false);
  const [nuevaClave, setNuevaClave] = useState('');
  const [confirmarClave, setConfirmarClave] = useState('');
  const [mostrarNuevaClave, setMostrarNuevaClave] = useState(false);
  const [mostrarConfirmarClave, setMostrarConfirmarClave] = useState(false);
  const [guardandoClave, setGuardandoClave] = useState(false);
  const [mensajeClave, setMensajeClave] = useState<{ texto: string; tipo: 'error' | 'exito' } | null>(null);

  // Estado para el Menú Desplegable hacia la Derecha (Flyout desktop)
  const [submenuDerecha, setSubmenuDerecha] = useState<{
    key: string;
    item: ElementoMenuConfig;
    top: number;
  } | null>(null);

  const handleGuardarNuevaClave = async () => {
    if (!nuevaClave.trim()) {
      setMensajeClave({ texto: 'Por favor ingrese la nueva contraseña.', tipo: 'error' });
      return;
    }
    if (nuevaClave.length < 6) {
      setMensajeClave({ texto: 'La contraseña debe tener al menos 6 caracteres.', tipo: 'error' });
      return;
    }
    if (nuevaClave !== confirmarClave) {
      setMensajeClave({ texto: 'Las contraseñas ingresadas no coinciden.', tipo: 'error' });
      return;
    }

    try {
      setGuardandoClave(true);
      setMensajeClave(null);
      const res = await api.actualizarUsuario(usuario?.id, { clave: nuevaClave });
      if (res && res.success) {
        setMensajeClave({ texto: '¡Contraseña actualizada exitosamente!', tipo: 'exito' });
        setTimeout(() => {
          setModalClaveVisible(false);
          setNuevaClave('');
          setConfirmarClave('');
          setMensajeClave(null);
        }, 1200);
      } else {
        setMensajeClave({ texto: res?.message || 'No se pudo actualizar la contraseña.', tipo: 'error' });
      }
    } catch (err: any) {
      setMensajeClave({ texto: err?.message || 'Error de conexión al actualizar.', tipo: 'error' });
    } finally {
      setGuardandoClave(false);
    }
  };
  const tema = useTheme();
  const { width: anchoVentana, height: altoVentana } = useWindowDimensions();

  // Medidas responsivas calculadas de acuerdo a la ventana
  const medidas = useMemo(
    () => obtenerMedidasNavegadorLateral(anchoVentana, altoVentana),
    [anchoVentana, altoVentana]
  );

  // Determinar si corresponde desplegar submenús hacia la derecha (Desktop / Web)
  const esDesplegableDerecha = !esMovilDrawer && anchoVentana >= 768;

  // Manejador para abrir o alternar el submenú correspondiente
  const manejarClickSubmenu = (itemActual: ElementoMenuConfig, evento?: any) => {
    if (esDesplegableDerecha) {
      if (submenuDerecha?.key === itemActual.key) {
        setSubmenuDerecha(null);
      } else {
        let top = 160;
        if (Platform.OS === 'web' && evento) {
          const rect = evento.currentTarget?.getBoundingClientRect?.();
          if (rect) {
            top = rect.top;
          } else if (evento.nativeEvent?.clientY) {
            top = evento.nativeEvent.clientY - 16;
          }
        }
        setSubmenuDerecha({
          key: itemActual.key,
          item: itemActual,
          top,
        });
      }
    } else {
      alAlternarSubmenu(itemActual.key);
    }
  };

  // En desktop, si ya hay un flyout abierto, al pasar el cursor sobre otro submenú cambia inmediatamente
  const manejarHoverSubmenu = (itemActual: ElementoMenuConfig, evento?: any) => {
    if (esDesplegableDerecha && submenuDerecha && submenuDerecha.key !== itemActual.key) {
      let top = 160;
      if (Platform.OS === 'web' && evento) {
        const rect = evento.currentTarget?.getBoundingClientRect?.();
        if (rect) {
          top = rect.top;
        }
      }
      setSubmenuDerecha({
        key: itemActual.key,
        item: itemActual,
        top,
      });
    }
  };

  // Tokens de entrada existentes en cada tema: barraFondo, barraTexto, acento, primario
  const barraTokens = tema.tokens;
  const barraFondo =
    barraTokens?.barraFondo ||
    tema.sidebarBg ||
    '#1B4332';
  const barraTexto =
    barraTokens?.barraTexto ||
    tema.textColor ||
    '#E6F2EA';
  const acento =
    barraTokens?.barraIndicador ||
    barraTokens?.acento ||
    tema.accentColor ||
    '#74C69D';
  const primario =
    barraTokens?.primario ||
    tema.primaryColor ||
    '#2D6A4F';

  // Derivados cromáticos calculados dinámicamente y combinados con tokens semánticos
  const colores = useMemo(() => {
    const base = obtenerColoresDerivadosNavegador(barraFondo, barraTexto, acento, primario);
    return {
      ...base,
      barraFondo: barraTokens?.barraFondo || base.barraFondo,
      barraTexto: barraTokens?.barraTexto || base.barraTexto,
      textoSuave: barraTokens?.barraTextoSuave || base.textoSuave,
      textoTitulo: barraTokens?.barraTextoSuave || base.textoTitulo,
      iconoNormal: barraTokens?.barraTextoSuave || base.iconoNormal,
      fondoHover: barraTokens?.barraItemHover || base.fondoHover,
      fondoActivo: barraTokens?.barraItemActivoFondo || base.fondoActivo,
      acento: barraTokens?.barraIndicador || base.acento,
      linea: barraTokens?.barraBorde || base.linea,
      tarjetaUsuario: barraTokens?.barraTarjetaUsuario || base.fondoHover,
      itemActivoTexto: barraTokens?.barraItemActivoTexto || '#FFFFFF',
    };
  }, [barraTokens, barraFondo, barraTexto, acento, primario]);

  // Estados interactivos para scrollbar auto-ocultable en web (900ms)
  const [estaDesplazando, setEstaDesplazando] = useState<boolean>(false);
  const temporizadorScrollRef = useRef<any>(null);
  const scrollRef = useRef<any>(null);
  const itemActivoRef = useRef<any>(null);

  const manejarScroll = useCallback((evento: any) => {
    setSubmenuDerecha(null);
    setEstaDesplazando(true);
    if (temporizadorScrollRef.current) {
      clearTimeout(temporizadorScrollRef.current);
    }
    temporizadorScrollRef.current = setTimeout(() => {
      setEstaDesplazando(false);
    }, 900);
  }, []);

  useEffect(() => {
    return () => {
      if (temporizadorScrollRef.current) {
        clearTimeout(temporizadorScrollRef.current);
      }
    };
  }, []);

  // Cerrar flyout al presionar Escape en Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !submenuDerecha) return;
    const manejarTeclaEscape = (e: any) => {
      if (e.key === 'Escape') {
        setSubmenuDerecha(null);
      }
    };
    window.addEventListener('keydown', manejarTeclaEscape);
    return () => window.removeEventListener('keydown', manejarTeclaEscape);
  }, [submenuDerecha]);

  // Lógica para determinar si un ítem está activo
  const verificarItemActivo = useCallback(
    (clave: string, esTab?: boolean): boolean => {
      if (subPantallaActiva) {
        if (subPantallaActiva === clave) return true;
        if (
          clave === SCREENS.REGISTRO_MANZANA &&
          (subPantallaActiva === SCREENS.GESTION_MANZANAS ||
            subPantallaActiva === SCREENS.REGISTRO_MANZANA)
        ) {
          return true;
        }
        if (
          clave === SCREENS.REGISTRO_LOTE &&
          (subPantallaActiva === SCREENS.LOTES ||
            subPantallaActiva === SCREENS.REGISTRO_LOTE)
        ) {
          return true;
        }
        if (
          (clave === SCREENS.GESTION_USUARIOS || clave === SCREENS.REGISTRO_USUARIOS) &&
          (subPantallaActiva === SCREENS.GESTION_USUARIOS ||
            subPantallaActiva === SCREENS.REGISTRO_USUARIOS)
        ) {
          return true;
        }
        return false;
      }
      if (pestanaActual === clave) {
        return true;
      }
      if (
        clave === SCREENS.REGISTRO_MANZANA &&
        (pestanaActual === SCREENS.GESTION_MANZANAS ||
          pestanaActual === SCREENS.REGISTRO_MANZANA)
      ) {
        return true;
      }
      if (
        clave === SCREENS.REGISTRO_LOTE &&
        (pestanaActual === SCREENS.LOTES ||
          pestanaActual === SCREENS.REGISTRO_LOTE)
      ) {
        return true;
      }
      if (esTab) {
        return pestanaActual === clave;
      }
      return false;
    },
    [subPantallaActiva, pestanaActual]
  );

  // Scroll suave al ítem activo si queda fuera de vista (solo web)
  useEffect(() => {
    if (Platform.OS === 'web' && itemActivoRef.current) {
      try {
        const nodo = itemActivoRef.current;
        if (nodo && typeof nodo.scrollIntoView === 'function') {
          nodo.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } catch {
        // En caso de que el navegador no soporte scroll suave o esté restringido
      }
    }
  }, [subPantallaActiva, pestanaActual]);

  const rolUsuario = String(
    usuario?.rol || usuario?.role || usuario?.perfil || ''
  )
    .trim()
    .toLowerCase();
  const correoUsuario = String(usuario?.email || usuario?.correo || '')
    .trim()
    .toLowerCase();
  const esPropietario =
    rolUsuario === 'owner' ||
    rolUsuario === 'propietario' ||
    rolUsuario === 'dueño' ||
    rolUsuario === 'administrador' ||
    correoUsuario === 'elvisdelaguila@gmail.com';

  const rolLegible = esPropietario
    ? 'Propietario / Owner'
    : usuario?.rol || usuario?.role || usuario?.perfil || 'Usuario';

  const nombreUsuario =
    usuario?.nombre || usuario?.name || 'Elvis del Aguila';

  const estaUsuarioActivo =
    subPantallaActiva === SCREENS.GESTION_USUARIOS ||
    subPantallaActiva === SCREENS.REGISTRO_USUARIOS ||
    pestanaActual === SCREENS.GESTION_USUARIOS;

  return (
    <View
      style={[
        estilos.contenedor,
        {
          backgroundColor: colores.barraFondo,
          width: esMovilDrawer ? '100%' : medidas.anchoPanel,
        },
      ]}
      // @ts-ignore - Atributos de accesibilidad para Web
      role="navigation"
      aria-label="Navegación principal"
    >
      {/* 4.1 LOGO (bloque superior) */}
      <View
        style={[
          estilos.bloqueLogo,
          {
            paddingTop: medidas.paddingLogoVertical.arriba,
            paddingBottom: medidas.paddingLogoVertical.abajo,
          },
        ]}
      >
        <View style={estilos.filaLogo}>
          {/* Cuadro del logo oficial GeoVentas */}
          <View
            style={[
              estilos.cuadroLogo,
              {
                backgroundColor: 'transparent',
                shadowColor: colores.sombraLogo,
                overflow: 'hidden',
                ...(Platform.OS === 'web'
                  ? {
                      boxShadow: `0 4px 14px ${colores.sombraLogo}`,
                    }
                  : {}),
              },
            ]}
          >
            <Image
              source={
                Platform.OS === 'web'
                  ? { uri: '/img/logo_geoventas.png' }
                  : require('../../assets/logo_geoventas.png')
              }
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>

          {/* Textos de la marca: Geo + Ventas y subtitulo */}
          <View style={estilos.columnaTextosLogo}>
            <View style={estilos.filaTituloLogo}>
              <Text
                style={[
                  estilos.textoMarcaGeo,
                  { color: colores.barraTexto },
                ]}
              >
                Geo
              </Text>
              <Text
                style={[
                  estilos.textoMarcaVentas,
                  { color: colores.acento },
                ]}
              >
                Ventas
              </Text>
            </View>
            {!medidas.ocultarSubtituloLogo && (
              <Text
                style={[
                  estilos.subtituloLogo,
                  { color: colores.textoSuave },
                ]}
                numberOfLines={1}
              >
                Terrenos que construyen historias
              </Text>
            )}
          </View>
        </View>

        {/* Botón de cierre en pantallas móviles (drawer superpuesto) */}
        {esMovilDrawer && alCerrarMovil && (
          <TouchableOpacity
            onPress={alCerrarMovil}
            style={[
              estilos.botonCierreMovil,
              {
                backgroundColor: colores.fondoHover,
                borderColor: colores.linea,
              },
            ]}
            accessibilityLabel="Cerrar panel lateral"
            accessibilityRole="button"
            activeOpacity={0.7}
          >
            <IconoMenu nombre="sal" tamano={16} color={colores.barraTexto} />
          </TouchableOpacity>
        )}
      </View>

      {/* 4.2 LISTA DE NAVEGACIÓN (zona con scroll, flex 1) */}
      <ScrollView
        ref={scrollRef}
        style={[
          estilos.scrollLista,
          {
            backgroundColor: colores.barraFondo,
          },
        ]}
        contentContainerStyle={estilos.contenidoScroll}
        showsVerticalScrollIndicator
        onScroll={manejarScroll}
        scrollEventThrottle={16}
        // @ts-ignore - Atributos Web para estilos CSS personalizados
        className={`lista-navegacion-geoventas ${
          estaDesplazando ? 'desplazando' : ''
        }`}
        dataSet={{ listaNavegacion: 'true' }}
      >
        {seccionesMenu.map((seccion, indiceSeccion) => (
          <View key={seccion.title || indiceSeccion} style={estilos.bloqueGrupo}>
            {/* 5.1 Títulos de grupo: MAYÚSCULAS, 10.5px (o 11px), 600, letterSpacing 0.12em */}
            {!!seccion.title && (
              <Text
                style={[
                  estilos.tituloGrupo,
                  {
                    fontSize: medidas.tamanioTituloGrupo,
                    color: colores.textoTitulo,
                    marginTop:
                      indiceSeccion === 0
                        ? medidas.margenTituloGrupo.primerGrupoArriba
                        : medidas.margenTituloGrupo.arriba,
                    marginBottom: medidas.margenTituloGrupo.abajo,
                  },
                ]}
              >
                {seccion.title}
              </Text>
            )}

            {/* Listado de ítems del grupo */}
            {seccion.items.map((item) => {
              const tieneHijos = !!(item.children && item.children.length > 0);

              // 5.4 Submenús (Ubicación, Inmobiliaria, Informes e impresiones)
              if (tieneHijos) {
                const estaAbierto = !esDesplegableDerecha && !!submenusExpandidos[item.key];
                const estaFlyoutAbierto = esDesplegableDerecha && submenuDerecha?.key === item.key;
                const tieneHijoActivo = item.children!.some((hijo) =>
                  verificarItemActivo(hijo.key, hijo.isTab)
                );
                const nombreIconoPadre = resolverNombreIcono(
                  item.key,
                  item.label
                );

                return (
                  <View key={item.key} style={estilos.contenedorSubmenu}>
                    {/* Ítem Padre */}
                    <Pressable
                      onPress={(e) => manejarClickSubmenu(item, e)}
                      onHoverIn={(e) => manejarHoverSubmenu(item, e)}
                      style={({ hovered, pressed }: any) => [
                        estilos.itemBase,
                        {
                          minHeight: medidas.altoMinItem,
                          backgroundColor:
                            pressed
                              ? colores.fondoPresionado
                              : estaFlyoutAbierto || hovered
                              ? colores.fondoHover
                              : 'transparent',
                        },
                      ]}
                      // @ts-ignore - Accesibilidad Web
                      className="sidebar-menu-item"
                      role="button"
                      aria-expanded={esDesplegableDerecha ? estaFlyoutAbierto : estaAbierto}
                      aria-label={item.label}
                    >
                      {({ hovered }: any) => {
                        const colorIcono =
                          hovered || estaFlyoutAbierto
                            ? colores.barraTexto
                            : tieneHijoActivo && !estaAbierto && !estaFlyoutAbierto
                            ? colores.acento
                            : colores.iconoNormal;
                        const colorTexto =
                          hovered || estaFlyoutAbierto
                            ? colores.barraTexto
                            : tieneHijoActivo && !estaAbierto && !estaFlyoutAbierto
                            ? colores.barraTexto
                            : colores.textoSuave;

                        return (
                          <View style={estilos.filaItem}>
                            {tieneHijoActivo && !estaFlyoutAbierto && (
                              <View
                                style={[
                                  estilos.indicadorLateralActivo,
                                  { backgroundColor: colores.acento },
                                ]}
                              />
                            )}

                            <View style={estilos.cajaIcono}>
                              <IconoMenu
                                nombre={nombreIconoPadre}
                                tamano={medidas.tamanioIcono}
                                color={colorIcono}
                                activo={tieneHijoActivo && !estaAbierto}
                              />
                            </View>

                            <Text
                              style={[
                                estilos.textoItem,
                                {
                                  fontSize: medidas.tamanioTextoItem,
                                  color: colorTexto,
                                  fontWeight:
                                    tieneHijoActivo || estaFlyoutAbierto
                                      ? '600'
                                      : '500',
                                },
                              ]}
                            >
                              {item.label}
                            </Text>

                            {/* Chevron "chv": en desktop apunta a la DERECHA (-90deg), en móvil rota verticalmente */}
                            <View
                              style={[
                                estilos.cajaChevronSubmenu,
                                {
                                  transform: [
                                    {
                                      rotate: esDesplegableDerecha
                                        ? '-90deg'
                                        : estaAbierto
                                        ? '180deg'
                                        : '0deg',
                                    },
                                    ...(esDesplegableDerecha && estaFlyoutAbierto
                                      ? [{ translateX: 2 }]
                                      : []),
                                  ],
                                  ...(Platform.OS === 'web'
                                    ? {
                                        transition: 'transform 200ms ease',
                                      }
                                    : {}),
                                },
                              ]}
                            >
                              <IconoMenu
                                nombre="chv"
                                tamano={16}
                                color={
                                  estaFlyoutAbierto
                                    ? colores.acento
                                    : hovered
                                    ? colores.barraTexto
                                    : colores.textoSuave
                                }
                              />
                            </View>
                          </View>
                        );
                      }}
                    </Pressable>

                    {/* Lista Hija del Submenú (solo en móvil o drawer) */}
                    {!esDesplegableDerecha && estaAbierto && (
                      <View
                        style={[
                          estilos.listaHijosSubmenu,
                          {
                            borderLeftColor: colores.linea,
                          },
                        ]}
                      >
                        {item.children!.map((hijo) => {
                          const hijoActivo = verificarItemActivo(
                            hijo.key,
                            hijo.isTab
                          );
                          const nombreIconoHijo = resolverNombreIcono(
                            hijo.key,
                            hijo.label
                          );

                          return (
                            <Pressable
                              key={hijo.key}
                              ref={hijoActivo ? itemActivoRef : undefined}
                              onPress={() => alSeleccionarItem(hijo)}
                              style={({ hovered, pressed }: any) => [
                                estilos.itemHijo,
                                {
                                  minHeight: medidas.altoMinItemHijo,
                                  backgroundColor: hijoActivo
                                    ? colores.fondoActivo
                                    : pressed
                                    ? colores.fondoPresionado
                                    : hovered
                                    ? colores.fondoHover
                                    : 'transparent',
                                },
                              ]}
                              // @ts-ignore - Accesibilidad Web
                              className="sidebar-menu-item sidebar-submenu-child"
                              role="link"
                              aria-current={hijoActivo ? 'page' : undefined}
                              aria-label={hijo.label}
                            >
                              {({ hovered }: any) => {
                                const colorIconoHijo = hijoActivo
                                  ? colores.acento
                                  : hovered
                                  ? colores.barraTexto
                                  : colores.iconoNormal;
                                const colorTextoHijo = hijoActivo
                                  ? (colores as any).itemActivoTexto || '#FFFFFF'
                                  : hovered
                                  ? colores.barraTexto
                                  : colores.textoSuave;

                                return (
                                  <View style={estilos.filaItemHijo}>
                                    <View style={estilos.cajaIconoHijo}>
                                      <IconoMenu
                                        nombre={nombreIconoHijo}
                                        tamano={medidas.tamanioIconoHijo}
                                        color={colorIconoHijo}
                                        activo={hijoActivo}
                                      />
                                    </View>

                                    <Text
                                      style={[
                                        estilos.textoItemHijo,
                                        {
                                          fontSize:
                                            medidas.tamanioTextoItemHijo,
                                          color: colorTextoHijo,
                                          fontWeight: hijoActivo
                                            ? '600'
                                            : '500',
                                        },
                                      ]}
                                    >
                                      {hijo.label}
                                    </Text>
                                  </View>
                                );
                              }}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              }

              // 5.2 Ítem normal y 5.3 Ítem activo (Nivel 1)
              const estaActivo = verificarItemActivo(item.key, item.isTab);
              const nombreIcono = resolverNombreIcono(item.key, item.label);

              return (
                <Pressable
                  key={item.key}
                  ref={estaActivo ? itemActivoRef : undefined}
                  onPress={() => alSeleccionarItem(item)}
                  style={({ hovered, pressed }: any) => [
                    estilos.itemBase,
                    {
                      minHeight: medidas.altoMinItem,
                      backgroundColor: estaActivo
                        ? colores.fondoActivo
                        : pressed
                        ? colores.fondoPresionado
                        : hovered
                        ? colores.fondoHover
                        : 'transparent',
                    },
                  ]}
                  // @ts-ignore - Accesibilidad Web
                  className="sidebar-menu-item"
                  role="link"
                  aria-current={estaActivo ? 'page' : undefined}
                  aria-label={item.label}
                >
                  {({ hovered }: any) => {
                    const colorIcono = estaActivo
                      ? colores.acento
                      : hovered
                      ? colores.barraTexto
                      : colores.iconoNormal;
                    const colorTexto = estaActivo
                      ? (colores as any).itemActivoTexto || '#FFFFFF'
                      : hovered
                      ? colores.barraTexto
                      : colores.barraTexto;

                    return (
                      <View style={estilos.filaItem}>
                        {/* 5.3 Indicador lateral: barra vertical 4px pegada al borde izquierdo (x=0) con radio 0 4 4 0 */}
                        {estaActivo && (
                          <View
                            style={[
                              estilos.indicadorLateralActivo,
                              { backgroundColor: colores.acento },
                            ]}
                          />
                        )}

                        {/* Caja del ícono (24 x 24 px) sin marco ni fondo */}
                        <View style={estilos.cajaIcono}>
                          <IconoMenu
                            nombre={nombreIcono}
                            tamano={medidas.tamanioIcono}
                            color={colorIcono}
                            activo={estaActivo}
                          />
                        </View>

                        {/* Texto del ítem con salto de línea si es largo */}
                        <Text
                          style={[
                            estilos.textoItem,
                            {
                              fontSize: medidas.tamanioTextoItem,
                              color: colorTexto,
                              fontWeight: estaActivo ? '600' : '500',
                            },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </View>
                    );
                  }}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {/* 4.3 MENÚ FLOTANTE DE USUARIO */}
      {menuUsuarioVisible && (
        <>
          <Pressable
            style={estilos.menuUsuarioBackdrop}
            onPress={() => setMenuUsuarioVisible(false)}
            accessibilityLabel="Cerrar menú de usuario"
            accessibilityRole="button"
          />
          <View
            style={[
              estilos.menuUsuarioFlotante,
              {
                backgroundColor: colores.tarjetaUsuario,
                borderColor: colores.linea,
              },
            ]}
          >
            <View style={estilos.menuUsuarioHeader}>
              <Text style={[estilos.menuUsuarioTitulo, { color: colores.barraTexto }]}>{nombreUsuario}</Text>
              <Text style={[estilos.menuUsuarioSubtitulo, { color: colores.textoSuave }]}>{usuario?.email || rolLegible}</Text>
            </View>
            <View style={[estilos.menuUsuarioSeparador, { backgroundColor: colores.linea }]} />

            {/* Opción: Cambiar contraseña */}
            <Pressable
              style={({ hovered, pressed }: any) => [
                estilos.menuUsuarioItem,
                {
                  backgroundColor: pressed
                    ? colores.fondoPresionado
                    : hovered
                    ? colores.fondoHover
                    : 'transparent',
                },
              ]}
              onPress={() => {
                setMenuUsuarioVisible(false);
                setNuevaClave('');
                setConfirmarClave('');
                setMensajeClave(null);
                setModalClaveVisible(true);
              }}
            >
              <Key size={16} color={colores.acento} />
              <Text style={[estilos.menuUsuarioItemTexto, { color: colores.barraTexto }]}>Cambiar contraseña</Text>
            </Pressable>

            {/* Opción: Gestión de usuarios / Mi perfil */}
            <Pressable
              style={({ hovered, pressed }: any) => [
                estilos.menuUsuarioItem,
                {
                  backgroundColor: pressed
                    ? colores.fondoPresionado
                    : hovered
                    ? colores.fondoHover
                    : 'transparent',
                },
              ]}
              onPress={() => {
                setMenuUsuarioVisible(false);
                if (esMovilDrawer && alCerrarMovil) alCerrarMovil();
                alNavegar(SCREENS.GESTION_USUARIOS);
              }}
            >
              <User size={16} color={colores.acento} />
              <Text style={[estilos.menuUsuarioItemTexto, { color: colores.barraTexto }]}>Mi perfil / Usuarios</Text>
            </Pressable>

            <View style={[estilos.menuUsuarioSeparador, { backgroundColor: colores.linea }]} />

            {/* Opción: Cerrar sesión */}
            <Pressable
              style={({ hovered, pressed }: any) => [
                estilos.menuUsuarioItem,
                estilos.menuUsuarioItemLogout,
                {
                  backgroundColor: pressed
                    ? 'rgba(239, 68, 68, 0.22)'
                    : hovered
                    ? 'rgba(239, 68, 68, 0.15)'
                    : 'rgba(239, 68, 68, 0.08)',
                  borderColor: hovered ? 'rgba(239, 68, 68, 0.40)' : 'rgba(239, 68, 68, 0.20)',
                },
              ]}
              onPress={() => {
                setMenuUsuarioVisible(false);
                if (esMovilDrawer && alCerrarMovil) alCerrarMovil();
                if (alCerrarSesion) {
                  alCerrarSesion();
                }
              }}
            >
              <LogOut size={16} color="#EF4444" strokeWidth={2.2} />
              <Text style={[estilos.menuUsuarioItemTexto, { color: '#EF4444', fontWeight: '700' }]}>
                Cerrar sesión
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* 4.5 MENÚ DESPLEGABLE HACIA LA DERECHA (DESKTOP FLYOUT) */}
      {esDesplegableDerecha && submenuDerecha && (
        <>
          {/* Backdrop transparente para capturar clics fuera y cerrar el menú */}
          <Pressable
            style={estilos.flyoutBackdrop}
            onPress={() => setSubmenuDerecha(null)}
            accessibilityLabel="Cerrar submenú"
          />

          {/* Tarjeta flotante desplegada a la derecha del sidebar */}
          <View
            style={[
              estilos.flyoutContenedor,
              {
                top: Math.max(
                  12,
                  Math.min(
                    submenuDerecha.top,
                    altoVentana - ((submenuDerecha.item.children?.length || 1) * 44 + 65)
                  )
                ),
                left: (medidas.anchoPanel || 240) + 4,
                backgroundColor: colores.tarjetaUsuario,
                borderColor: colores.linea,
              },
            ]}
            // @ts-ignore
            role="menu"
            aria-label={submenuDerecha.item.label}
          >
            {/* Cabecera del flyout con título e ícono de la sección */}
            <View style={[estilos.flyoutCabecera, { borderBottomColor: colores.linea }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <IconoMenu
                  nombre={resolverNombreIcono(submenuDerecha.item.key, submenuDerecha.item.label)}
                  tamano={16}
                  color={colores.acento}
                />
                <Text style={[estilos.flyoutTitulo, { color: colores.barraTexto }]} numberOfLines={1}>
                  {submenuDerecha.item.label}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSubmenuDerecha(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={estilos.flyoutBtnCerrar}
                accessibilityLabel="Cerrar"
              >
                <Text style={{ fontSize: 13, color: colores.textoSuave, fontWeight: '700' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Listado interactivo de submenús desplegados */}
            <View style={estilos.flyoutLista}>
              {submenuDerecha.item.children!.map((hijo) => {
                const hijoActivo = verificarItemActivo(hijo.key, hijo.isTab);
                const nombreIconoHijo = resolverNombreIcono(hijo.key, hijo.label);

                return (
                  <Pressable
                    key={hijo.key}
                    onPress={() => {
                      alSeleccionarItem(hijo);
                      setSubmenuDerecha(null);
                    }}
                    style={({ hovered, pressed }: any) => [
                      estilos.flyoutItem,
                      {
                        backgroundColor: hijoActivo
                          ? colores.fondoActivo
                          : pressed
                          ? colores.fondoPresionado
                          : hovered
                          ? colores.fondoHover
                          : 'transparent',
                      },
                    ]}
                    // @ts-ignore
                    role="menuitem"
                    aria-current={hijoActivo ? 'page' : undefined}
                    aria-label={hijo.label}
                  >
                    {({ hovered }: any) => {
                      const colorIconoHijo = hijoActivo
                        ? colores.acento
                        : hovered
                        ? colores.barraTexto
                        : colores.iconoNormal;
                      const colorTextoHijo = hijoActivo
                        ? (colores as any).itemActivoTexto || '#FFFFFF'
                        : hovered
                        ? colores.barraTexto
                        : colores.textoSuave;

                      return (
                        <View style={estilos.flyoutFilaItem}>
                          <View style={estilos.flyoutCajaIcono}>
                            <IconoMenu
                              nombre={nombreIconoHijo}
                              tamano={16}
                              color={colorIconoHijo}
                              activo={hijoActivo}
                            />
                          </View>
                          <Text
                            style={[
                              estilos.flyoutTextoItem,
                              {
                                color: colorTextoHijo,
                                fontWeight: hijoActivo ? '700' : '500',
                              },
                            ]}
                          >
                            {hijo.label}
                          </Text>
                          {hijoActivo && (
                            <View
                              style={[
                                estilos.flyoutIndicadorActivo,
                                { backgroundColor: colores.acento },
                              ]}
                            />
                          )}
                        </View>
                      );
                    }}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </>
      )}

      {/* 4.4 TARJETA DE USUARIO (inferior, fija, activa menú interactivo) */}
      <Pressable
        onPress={() => {
          setMenuUsuarioVisible(!menuUsuarioVisible);
        }}
        style={({ hovered, pressed }: any) => [
          estilos.tarjetaUsuario,
          {
            backgroundColor: estaUsuarioActivo
              ? colores.fondoActivo
              : pressed
              ? colores.fondoPresionado
              : hovered
              ? colores.fondoHover
              : colores.tarjetaUsuario,
            borderColor: estaUsuarioActivo ? colores.acento : colores.linea,
            padding: medidas.paddingTarjetaUsuario,
            marginBottom: medidas.margenInferiorTarjetaUsuario,
          },
        ]}
        // @ts-ignore - Accesibilidad Web
        className="sidebar-user-card"
        role="button"
        aria-current={estaUsuarioActivo ? 'page' : undefined}
        aria-label={`Ver perfil de ${nombreUsuario}`}
      >
        {({ hovered, pressed }: any) => {
          const colorIconoChevron = estaUsuarioActivo
            ? colores.acento
            : hovered || pressed
            ? colores.barraTexto
            : colores.textoSuave;

          return (
            <View style={estilos.filaTarjetaUsuario}>
              {/* Avatar circular de 36 px, fondo primario, ícono "usr" de 18 px en blanco */}
              <View
                style={[
                  estilos.avatarUsuario,
                  { backgroundColor: colores.primario },
                ]}
              >
                <IconoMenu
                  nombre="usr"
                  tamano={18}
                  color="#FFFFFF"
                  activo={estaUsuarioActivo}
                />
              </View>

              {/* Textos del usuario: nombre 13px peso 600, rol 11px color textoSuave */}
              <View style={estilos.columnaTextosUsuario}>
                <Text
                  style={[
                    estilos.nombreUsuario,
                    {
                      color: estaUsuarioActivo
                        ? (colores as any).itemActivoTexto || '#FFFFFF'
                        : colores.barraTexto,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {nombreUsuario}
                </Text>
                <Text
                  style={[
                    estilos.rolUsuario,
                    { color: colores.textoSuave },
                  ]}
                  numberOfLines={1}
                >
                  {rolLegible}
                </Text>
                {usuario?.empresaNombre ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                    <IconoMenu nombre="emp" tamano={10} color={colores.primario} />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '600',
                        color: colores.primario,
                        marginLeft: 4,
                      }}
                      numberOfLines={1}
                    >
                      {usuario.empresaNombre}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Chevron "rt" de 16 px a la derecha */}
              <View style={estilos.cajaChevronUsuario}>
                <IconoMenu
                  nombre="rt"
                  tamano={16}
                  color={colorIconoChevron}
                />
              </View>
            </View>
          );
        }}
      </Pressable>

      {/* 4.5 MODAL PARA CAMBIO DE CONTRASEÑA */}
      <AppModal legacyContent
        visible={modalClaveVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalClaveVisible(false)}
      >
        <View style={estilos.modalClaveOverlay}>
          <View style={estilos.modalClaveBox}>
            <View style={estilos.modalClaveHeader}>
              <Text style={estilos.modalClaveTitulo}>🔑 Cambiar Contraseña</Text>
              <TouchableOpacity onPress={() => setModalClaveVisible(false)} style={{ padding: 4 }}>
                <Text style={{ color: '#94A3B8', fontSize: 16, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, color: '#94A3B8', marginTop: -4 }}>
              Actualice su contraseña de acceso personal para la cuenta de {nombreUsuario}.
            </Text>

            {mensajeClave && (
              <View
                style={{
                  padding: 8,
                  borderRadius: 6,
                  backgroundColor: mensajeClave.tipo === 'exito' ? '#065F46' : '#7F1D1D',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
                  {mensajeClave.texto}
                </Text>
              </View>
            )}

            <View style={{ gap: 10 }}>
              {/* Nueva Contraseña */}
              <View>
                <Text style={estilos.modalClaveLabel}>Nueva Contraseña *</Text>
                <View style={estilos.modalClaveInputRow}>
                  <TextInput
                    style={estilos.modalClaveInput}
                    value={nuevaClave}
                    onChangeText={setNuevaClave}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!mostrarNuevaClave}
                  />
                  <TouchableOpacity onPress={() => setMostrarNuevaClave(!mostrarNuevaClave)} style={{ padding: 6 }}>
                    <Text style={{ fontSize: 13 }}>{mostrarNuevaClave ? '🙈' : '👁️'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirmar Contraseña */}
              <View>
                <Text style={estilos.modalClaveLabel}>Confirmar Contraseña *</Text>
                <View style={estilos.modalClaveInputRow}>
                  <TextInput
                    style={estilos.modalClaveInput}
                    value={confirmarClave}
                    onChangeText={setConfirmarClave}
                    placeholder="Repita la nueva contraseña"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!mostrarConfirmarClave}
                  />
                  <TouchableOpacity onPress={() => setMostrarConfirmarClave(!mostrarConfirmarClave)} style={{ padding: 6 }}>
                    <Text style={{ fontSize: 13 }}>{mostrarConfirmarClave ? '🙈' : '👁️'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={{ gap: 8, marginTop: 4 }}>
              <TouchableOpacity
                style={[estilos.modalClaveBtnGuardar, { opacity: guardandoClave ? 0.7 : 1 }]}
                onPress={handleGuardarNuevaClave}
                disabled={guardandoClave}
              >
                {guardandoClave ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={estilos.modalClaveBtnGuardarText}>Guardar Nueva Contraseña</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={estilos.modalClaveBtnCancelar}
                onPress={() => setModalClaveVisible(false)}
                disabled={guardandoClave}
              >
                <Text style={estilos.modalClaveBtnCancelarText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  );
};

const estilos = StyleSheet.create({
  contenedor: {
    height: '100%',
    flexDirection: 'column',
    overflow: Platform.OS === 'web' ? ('visible' as any) : 'hidden',
    position: 'relative',
    borderWidth: 0,
  },
  bloqueLogo: {
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filaLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  cuadroLogo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 3,
  },
  columnaTextosLogo: {
    flexDirection: 'column',
    justifyContent: 'center',
    flex: 1,
  },
  filaTituloLogo: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  textoMarcaGeo: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.17,
    lineHeight: 18.7,
  },
  textoMarcaVentas: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.17,
    lineHeight: 18.7,
  },
  subtituloLogo: {
    fontSize: 11,
    marginTop: 3,
    fontWeight: '400',
  },
  botonCierreMovil: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  scrollLista: {
    flex: 1,
    minHeight: 0,
    ...(Platform.OS === 'web'
      ? {
          overflowY: 'auto',
          overflowX: 'hidden',
        }
      : {}),
  },
  contenidoScroll: {
    paddingTop: 4,
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  bloqueGrupo: {
    marginBottom: 4,
  },
  tituloGrupo: {
    fontWeight: '600',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    paddingHorizontal: 10,
  },
  itemBase: {
    borderRadius: 12,
    paddingVertical: 6,
    paddingRight: 10,
    paddingLeft: 8,
    justifyContent: 'center',
    marginBottom: 2,
    position: 'relative',
    ...(Platform.OS === 'web'
      ? {
          cursor: 'pointer',
          transition: 'background-color 150ms ease, color 150ms ease',
          userSelect: 'none',
        }
      : {}),
  },
  filaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    position: 'relative',
  },
  indicadorLateralActivo: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    zIndex: 10,
  },
  cajaIcono: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoItem: {
    flex: 1,
    lineHeight: 17,
    flexWrap: 'wrap',
  },
  contenedorSubmenu: {
    marginBottom: 2,
  },
  cajaChevronSubmenu: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listaHijosSubmenu: {
    marginLeft: 26,
    paddingLeft: 10,
    borderLeftWidth: 1,
    gap: 2,
    marginTop: 2,
    marginBottom: 4,
  },
  itemHijo: {
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    justifyContent: 'center',
    marginBottom: 1,
    ...(Platform.OS === 'web'
      ? {
          cursor: 'pointer',
          transition: 'background-color 150ms ease, color 150ms ease',
          userSelect: 'none',
        }
      : {}),
  },
  filaItemHijo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  cajaIconoHijo: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoItemHijo: {
    flex: 1,
    lineHeight: 16,
    flexWrap: 'wrap',
  },
  tarjetaUsuario: {
    marginTop: 10,
    marginHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? {
          cursor: 'pointer',
          transition: 'background-color 150ms ease, border-color 150ms ease',
          userSelect: 'none',
        }
      : {}),
  },
  filaTarjetaUsuario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  // Menú flotante de usuario
  menuUsuarioBackdrop: {
    ...(Platform.OS === 'web' ? ({ position: 'fixed' } as any) : { position: 'absolute' }),
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99990,
    backgroundColor: 'transparent',
  },
  menuUsuarioFlotante: {
    position: 'absolute',
    bottom: 74,
    left: 12,
    right: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 25,
    zIndex: 99999,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.2)',
        } as any)
      : {}),
  },
  menuUsuarioHeader: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 10,
    minWidth: 0,
  },
  menuUsuarioAvatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuUsuarioDatos: {
    flex: 1,
    minWidth: 0,
  },
  menuUsuarioTitulo: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  menuUsuarioSubtitulo: {
    fontSize: 11.5,
    marginTop: 3,
  },
  menuUsuarioRol: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    marginTop: 7,
    maxWidth: '100%',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  menuUsuarioRolTexto: {
    fontSize: 10,
    fontWeight: '700',
  },
  menuUsuarioSeparador: {
    height: 1,
    marginVertical: 7,
    opacity: 0.75,
  },
  menuUsuarioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'background-color 150ms ease, border-color 150ms ease',
        } as any)
      : {}),
  },
  menuUsuarioItemLogout: {
    borderWidth: 1,
    marginTop: 2,
  },
  menuUsuarioItemTexto: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  menuUsuarioTextoLogout: {
    color: '#DC2626',
    fontWeight: '700',
  },
  // Modal de cambio de clave
  modalClaveOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalClaveBox: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 20,
    gap: 14,
  },
  modalClaveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalClaveTitulo: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalClaveLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 4,
  },
  modalClaveInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  modalClaveInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    paddingVertical: 9,
  },
  modalClaveBtnGuardar: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  modalClaveBtnGuardarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  modalClaveBtnCancelar: {
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#475569',
  },
  modalClaveBtnCancelarText: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 12.5,
  },
  avatarUsuario: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  columnaTextosUsuario: {
    flex: 1,
    justifyContent: 'center',
  },
  nombreUsuario: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16,
  },
  rolUsuario: {
    fontSize: 11,
    fontWeight: '400',
    marginTop: 1,
    lineHeight: 14,
  },
  cajaChevronUsuario: {
    width: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Menú desplegable flotante hacia la derecha (Desktop Flyout)
  flyoutBackdrop: {
    ...(Platform.OS === 'web' ? ({ position: 'fixed' } as any) : { position: 'absolute' }),
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99990,
    backgroundColor: 'transparent',
  },
  flyoutContenedor: {
    ...(Platform.OS === 'web' ? ({ position: 'fixed' } as any) : { position: 'absolute' }),
    minWidth: 220,
    maxWidth: 290,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 6,
    zIndex: 99999,
    shadowOffset: { width: 4, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 20,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.3)',
        } as any)
      : {}),
  },
  flyoutCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    marginBottom: 4,
  },
  flyoutTitulo: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  flyoutBtnCerrar: {
    padding: 4,
  },
  flyoutLista: {
    gap: 3,
  },
  flyoutItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  flyoutFilaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flyoutCajaIcono: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flyoutTextoItem: {
    flex: 1,
    fontSize: 13,
  },
  flyoutIndicadorActivo: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

export default React.memo(BarraLateral);
