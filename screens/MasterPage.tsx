import AppModal from '../components/ui/AppModal';
import React, { useState, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  SafeAreaView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Layout, ProveedorSidebarLayout, useResponsive } from '../constants/Layout';
import { Colors } from '../constants/Colors';
import {
  Home,
  Grid,
  DollarSign,
  Users,
  Menu,
  ChevronLeft,
  Circle,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { esRolGerente, SCREENS } from '../constants/Screens';
import { filtrarMenuPorPermisos, esUsuarioOwner, tienePermisoPantalla } from '../services/permisosService';
import { useTheme } from '../services/themeService';
import BarraLateral, {
  ElementoMenuConfig,
  SeccionMenuConfig,
} from '../components/ui/BarraLateral';
import { MarcoPagina } from '../components/ui/MarcoPagina';
import { obtenerMedidasNavegadorLateral } from '../constants/NavegadorLateralConstantes';

export interface MasterPageProps {
  user: any;
  currentTab: string;
  activeSubScreen: string | null;
  onNavigate: (screenName: string, params?: any) => void;
  onBack?: () => void;
  onLogout?: () => void;
  children: React.ReactNode;
}

export const MasterPage: React.FC<MasterPageProps> = ({
  user,
  currentTab,
  activeSubScreen,
  onNavigate,
  onBack,
  onLogout,
  children,
}) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const tokens = theme.tokens;
  const { width, height, isMobile } = useResponsive();

  const [menuVisible, setMenuVisible] = useState<boolean>(false);
  const [sidebarColapsada, setSidebarColapsada] = useState<boolean>(false);

  // FAB Speed Dial del tab bar (solo móvil)
  const [tabFabAbierto, setTabFabAbierto] = useState<boolean>(false);

  const toggleTabFab = () => {
    setTabFabAbierto((abierto) => !abierto);
  };

  const cerrarTabFab = () => {
    setTabFabAbierto(false);
  };

  // Definición de los 4 destinos del tab bar
  const tabsNavegacion = [
    {
      key: SCREENS.DASHBOARD,
      Icono: Home,
      etiqueta: t('tabs.proyectos', 'Proyectos'),
      accesibilidad: 'Ir a Proyectos',
    },
    {
      key: SCREENS.LOTES,
      Icono: Grid,
      etiqueta: t('tabs.lotes', 'Lotes'),
      accesibilidad: 'Ir a Lotes',
    },
    {
      key: SCREENS.PAGOS,
      Icono: DollarSign,
      etiqueta: t('tabs.pagos', 'Pagos'),
      accesibilidad: 'Ir a Pagos',
    },
    {
      key: SCREENS.CONTACTOS,
      Icono: Users,
      etiqueta: t('tabs.contactos', 'Contactos'),
      accesibilidad: 'Ir a Contactos',
    },
  ];

  const [expandedSubmenus, setExpandedSubmenus] = useState<Record<string, boolean>>({
    SUBMENU_INMOBILIARIA: true,
    SUBMENU_UBICACION: true,
    SUBMENU_INFORMES: true,
  });

  const toggleSubmenu = (key: string) => {
    setExpandedSubmenus((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  useEffect(() => {
    if (
      activeSubScreen === SCREENS.REGISTRO_PROYECTO ||
      activeSubScreen === SCREENS.REGISTRO_MANZANA ||
      activeSubScreen === SCREENS.GESTION_MANZANAS ||
      activeSubScreen === SCREENS.REGISTRO_LOTE ||
      activeSubScreen === SCREENS.LOTES
    ) {
      setExpandedSubmenus((prev) =>
        prev['SUBMENU_INMOBILIARIA'] ? prev : { ...prev, SUBMENU_INMOBILIARIA: true }
      );
    }
    if (
      activeSubScreen === SCREENS.PROVINCIAS ||
      activeSubScreen === SCREENS.DEPARTAMENTOS ||
      activeSubScreen === SCREENS.DISTRITOS ||
      activeSubScreen === SCREENS.CIUDADES
    ) {
      setExpandedSubmenus((prev) =>
        prev['SUBMENU_UBICACION'] ? prev : { ...prev, SUBMENU_UBICACION: true }
      );
    }
    if (
      activeSubScreen === SCREENS.IMPRIMIR_LOTES ||
      activeSubScreen === SCREENS.IMPRIMIR_CLIENTES ||
      activeSubScreen === SCREENS.IMPRIMIR_ASESORES ||
      activeSubScreen === SCREENS.IMPRIMIR_COMISIONES ||
      activeSubScreen === SCREENS.IMPRIMIR_PRESTAMOS ||
      activeSubScreen === SCREENS.IMPRIMIR_PAGOS
    ) {
      setExpandedSubmenus((prev) =>
        prev['SUBMENU_INFORMES'] ? prev : { ...prev, SUBMENU_INFORMES: true }
      );
    }
  }, [activeSubScreen]);

  // En entorno web y pantallas medianas/grandes (>= 720 px), el panel izquierdo actúa como Master Page permanente
  const isMasterWeb = Platform.OS === 'web' && !isMobile;
  // Medidas y anchos responsivos estándar del navegador lateral
  const medidasSidebar = useMemo(
    () => obtenerMedidasNavegadorLateral(width, height),
    [width, height]
  );

  const anchoSidebarEfectivo = isMasterWeb
    ? sidebarColapsada
      ? Layout.sidebarCollapsedWidth
      : medidasSidebar.anchoPanel
    : 0;
  const estadoSidebarLayout = useMemo(
    () => ({
      sidebarColapsada,
      anchoPanelSidebar: anchoSidebarEfectivo,
      sidebarVisible: isMasterWeb,
    }),
    [sidebarColapsada, anchoSidebarEfectivo, isMasterWeb]
  );

  const esOwner = esUsuarioOwner(user);
  const esGerente = esRolGerente(user?.rol || user?.role || user?.perfil);

  const menuSections: SeccionMenuConfig[] = useMemo(() => {
    const seccionesMaestras: SeccionMenuConfig[] = [
      {
        title: t('menu.mainViews', 'VISTAS PRINCIPALES'),
        items: [
          {
            key: SCREENS.DASHBOARD,
            icon: 'home',
            label: t('menu.home', 'Inicio'),
            isTab: true,
          },
        ],
      },
      {
        title: t('menu.treasury', 'TESORERÍA'),
        items: [
          {
            key: SCREENS.CAJA,
            icon: 'cash',
            label: t('menu.cashRegister', 'Apertura y Cierre de Caja'),
          },
          {
            key: SCREENS.COBROS,
            icon: 'collections',
            label: t('menu.collections', 'Cobros'),
          },
          {
            key: SCREENS.REGISTRO_PAGO,
            icon: 'register-payment',
            label: t('menu.registerPayment', 'Ingresos ( Venta/Pago )'),
          },
          {
            key: SCREENS.PAGOS,
            icon: 'outflows',
            label: t('menu.outflows', 'Egresos'),
            isTab: true,
          },
          {
            key: SCREENS.INGRESOS_DIARIOS,
            icon: 'daily-income',
            label: t('menu.dailyIncome', 'Otros Ingresos'),
          },
          {
            key: SCREENS.PLANILLA_COMISION,
            icon: 'payroll',
            label: t('menu.commissionPayroll', 'Planilla Comisión'),
          },
        ],
      },
      {
        title: 'ASESOR',
        items: [
          {
            key: SCREENS.SIMULADOR_CREDITO,
            icon: 'simulator',
            label: 'Simulador de Crédito',
            highlightButton: true,
          },
        ],
      },
      {
        title: '',
        items: [
          {
            key: 'SUBMENU_INFORMES',
            icon: 'print',
            label: t('menu.reportsAndPrints', 'Informes e impresiones'),
            children: [
              {
                key: SCREENS.IMPRIMIR_LOTES,
                icon: 'print-lots',
                label: 'Lotes / Terrenos',
              },
              {
                key: SCREENS.IMPRIMIR_CLIENTES,
                icon: 'print-clients',
                label: 'Clientes',
              },
              {
                key: SCREENS.IMPRIMIR_ASESORES,
                icon: 'print-advisors',
                label: 'Asesores',
              },
              {
                key: SCREENS.IMPRIMIR_COMISIONES,
                icon: 'print-commissions',
                label: 'Comisiones',
              },
              {
                key: SCREENS.IMPRIMIR_PRESTAMOS,
                icon: 'print-loans',
                label: 'Préstamos',
              },
              {
                key: SCREENS.IMPRIMIR_PAGOS,
                icon: 'print-payments',
                label: 'Pagos / Cobranzas',
              },
              {
                key: SCREENS.IMPRIMIR_ARQUEO,
                icon: 'print',
                label: 'Arqueo de Caja',
              },
              {
                key: SCREENS.IMPRIMIR_EGRESOS,
                icon: 'print',
                label: 'Egresos',
              },
            ],
          },
        ],
      },
      {
        title: t('menu.settings', 'TABLAS MAESTRAS'),
        items: [
          {
            key: SCREENS.CONFIGURACION_INICIAL,
            icon: 'wizard',
            label: 'Ruta de Configuración (1-2-3)',
          },
          {
            key: SCREENS.EMPRESA,
            icon: 'company',
            label: t('menu.company', 'Empresa'),
          },
          {
            key: SCREENS.GESTION_USUARIOS,
            icon: 'users',
            label: t('menu.manageUsers', 'Usuario'),
          },
          {
            key: 'SUBMENU_UBICACION',
            icon: 'ubicacion',
            label: t('menu.location', 'Ubicación'),
            children: [
              {
                key: SCREENS.DEPARTAMENTOS,
                icon: 'map',
                label: 'Departamentos',
              },
              {
                key: SCREENS.PROVINCIAS,
                icon: 'map-pin',
                label: 'Provincias',
              },
              {
                key: SCREENS.DISTRITOS,
                icon: 'map-pin',
                label: 'Distritos',
              },
              {
                key: SCREENS.CIUDADES,
                icon: 'city',
                label: 'Ciudades',
              },
            ],
          },
          {
            key: 'SUBMENU_INMOBILIARIA',
            icon: 'inmobiliaria',
            label: t('menu.realEstate', 'Inmobiliaria'),
            children: [
              {
                key: SCREENS.REGISTRO_PROYECTO,
                icon: 'project',
                label: t('menu.project', 'Proyecto'),
              },
              {
                key: SCREENS.REGISTRO_MANZANA,
                icon: 'block',
                label: t('menu.block', 'Manzana'),
              },
              {
                key: SCREENS.REGISTRO_LOTE,
                icon: 'lot',
                label: t('menu.lot', 'Lote'),
              },
            ],
          },
          {
            key: SCREENS.REGISTRO_CLIENTE,
            icon: 'client',
            label: t('menu.registerClient', 'Registrar Cliente'),
          },
          {
            key: SCREENS.REGISTRO_ASESOR,
            icon: 'advisor',
            label: t('menu.registerAdvisor', 'Registrar Asesor'),
          },
          {
            key: SCREENS.TRAMOS_COMISION,
            icon: 'tiers',
            label: t('menu.commissionTiers', 'Tramos de Comisión'),
          },
          {
            key: SCREENS.OTRAS_CONFIGURACIONES,
            icon: 'sliders',
            label: t('menu.otherSettings', 'Otras Configuraciones'),
          },
        ],
      },
      {
        title: t('menu.utilities', 'UTILIDADES'),
        items: [
          {
            key: SCREENS.PERFILES,
            icon: 'shield-check',
            label: 'Perfiles',
          },
          {
            key: SCREENS.TEMA,
            icon: 'palette',
            label: 'Tema',
          },
          {
            key: SCREENS.LIMPIAR_DATOS,
            icon: 'clean',
            label: t('menu.cleanData', 'Limpiar Datos'),
          },
          ...(esOwner
            ? [
              {
                key: SCREENS.DATOS_PRUEBA,
                icon: 'test-data',
                label: 'Cuenta DEMO (Owner)',
              },
            ]
            : []),
          {
            key: SCREENS.BACKUP_DB,
            icon: 'backup-db',
            label: 'Copia de Seguridad (.ZIP)',
          },
        ],
      },
    ];

    return filtrarMenuPorPermisos(seccionesMaestras, user);
  }, [user, esOwner, t]);

  const handleSelectMenuItem = (item: ElementoMenuConfig) => {
    if (item.children && item.children.length > 0) {
      toggleSubmenu(item.key);
      return;
    }
    if (!isMasterWeb) {
      setMenuVisible(false);
    }
    if (item.key === SCREENS.DASHBOARD) {
      onNavigate(SCREENS.DASHBOARD);
      return;
    }
    if (item.key === SCREENS.REGISTRO_MANZANA) {
      onNavigate(SCREENS.GESTION_MANZANAS);
      return;
    }
    if (item.key === SCREENS.REGISTRO_LOTE) {
      onNavigate(SCREENS.LOTES);
      return;
    }
    if (item.key === SCREENS.REGISTRO_USUARIOS) {
      onNavigate(SCREENS.GESTION_USUARIOS);
      return;
    }
    onNavigate(item.key);
  };


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tokens.fondo }]}>
      <StatusBar
        style={theme.id === 'oscuro' ? 'light' : 'dark'}
      />

      {/* Menú Drawer flotante solo para móvil o pantallas estrechas */}
      {!isMasterWeb && !esGerente && (
        <AppModal legacyContent
          visible={menuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuVisible(false)}
        >
          <View style={[styles.menuOverlay, { backgroundColor: tokens.overlay }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuVisible(false)} accessibilityLabel="Cerrar menú" />
            <View
              style={[
                styles.menuDrawer,
                {
                  width: medidasSidebar.anchoPanel,
                  backgroundColor: tokens.barraFondo,
                },
              ]}
            >
              <BarraLateral
                usuario={user}
                seccionesMenu={menuSections}
                pestanaActual={currentTab}
                subPantallaActiva={activeSubScreen}
                submenusExpandidos={expandedSubmenus}
                alAlternarSubmenu={toggleSubmenu}
                alSeleccionarItem={handleSelectMenuItem}
                alNavegar={onNavigate}
                alCerrarMovil={() => setMenuVisible(false)}
                alCerrarSesion={onLogout}
                esMovilDrawer={true}
              />
            </View>
          </View>
        </AppModal>
      )}

      {/* Contenedor Principal (Master Page en Web/Desktop, columna en Mobile) */}
      <View
        style={[
          isMasterWeb ? styles.masterContainer : styles.mobileContainer,
          { backgroundColor: tokens.fondo },
        ]}
      >
        {/* Panel Izquierdo Permanente (Master Page Sidebar) */}
        {isMasterWeb && (
          <View
            style={[
              styles.masterSidebar,
              {
                width: sidebarColapsada
                  ? Layout.sidebarCollapsedWidth
                  : medidasSidebar.anchoPanel,
                overflow: sidebarColapsada ? 'hidden' : 'visible',
                backgroundColor: tokens.barraFondo,
                borderRightColor: tokens.barraBorde,
              },
            ]}
            {...({ 'data-theme-area': 'sidebar' } as any)}
          >
            <BarraLateral
              usuario={user}
              seccionesMenu={menuSections}
              pestanaActual={currentTab}
              subPantallaActiva={activeSubScreen}
              submenusExpandidos={expandedSubmenus}
              alAlternarSubmenu={toggleSubmenu}
              alSeleccionarItem={handleSelectMenuItem}
              alNavegar={onNavigate}
              alCerrarSesion={onLogout}
            />
          </View>
        )}

        {/* Área de Trabajo Principal (Derecha) */}
        <View
          style={[styles.masterContentArea, { backgroundColor: tokens.fondo }]}
          {...({ 'data-theme-area': 'content' } as any)}
        >
          {/* ======================================================== */}
          {/* CABECERA PERMANENTE CORPORATIVA (Fuera del marco de contenido) */}
          {/* ======================================================== */}
          <View
            style={[
              styles.cabeceraPermanente,
              {
                backgroundColor: tokens.cabeceraFondo || tokens.superficie,
                borderBottomColor: 'transparent',
              },
            ]}
            {...({ 'data-theme-area': 'header' } as any)}
          >
            {/* Cabecera global única: Menú drawer en móvil y Botón de regreso [←] */}
            <View style={styles.cabeceraIzquierda}>
              <TouchableOpacity
                style={[
                  styles.botonControlCabecera,
                  {
                    backgroundColor: tokens.controlCabeceraFondo !== 'transparent'
                      ? tokens.controlCabeceraFondo
                      : tokens.superficie,
                    borderColor: tokens.controlCabeceraBorde || tokens.borde,
                  },
                ]}
                onPress={() => {
                  if (isMasterWeb) {
                    setSidebarColapsada(!sidebarColapsada);
                  } else {
                    setMenuVisible(true);
                  }
                }}
                accessibilityLabel="Desplegar o contraer barra lateral horizontalmente"
                accessibilityRole="button"
                activeOpacity={0.7}
              >
                <Menu size={18} color={tokens.texto} />
              </TouchableOpacity>

              {(!!activeSubScreen || currentTab !== SCREENS.DASHBOARD) && !!onBack && (
                <TouchableOpacity
                  style={[
                    styles.botonControlCabecera,
                    {
                      backgroundColor: tokens.controlCabeceraFondo !== 'transparent'
                        ? tokens.controlCabeceraFondo
                        : tokens.superficie,
                      borderColor: tokens.controlCabeceraBorde || tokens.borde,
                    },
                  ]}
                  onPress={onBack}
                  accessibilityLabel="Volver a la vista anterior"
                  accessibilityRole="button"
                  activeOpacity={0.7}
                >
                  <ChevronLeft
                    size={20}
                    color={tokens.controlCabeceraIcono || tokens.primario}
                    strokeWidth={2.4}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* ======================================================== */}
          {/* CUERPO PRINCIPAL: MARCO GLOBAL CORPORATIVO               */}
          {/* ======================================================== */}
          <View style={[styles.mainContent, { backgroundColor: tokens.fondo }]}>
            <ProveedorSidebarLayout value={estadoSidebarLayout}>
              <MarcoPagina pantallaActual={activeSubScreen || currentTab}>
                {children}
              </MarcoPagina>
            </ProveedorSidebarLayout>
          </View>

          {/* Barra de Navegación Inferior (FAB Speed Dial) — solo móvil, todas las pantallas */}
          {!isMasterWeb && (
            <View
              pointerEvents="box-none"
              style={styles.tabBarFab}
            >
              {/* Overlay para cerrar al tocar fuera */}
              {tabFabAbierto && (
                <Pressable
                  style={[
                    styles.tabFabOverlay,
                    Platform.OS === 'web'
                      ? ({
                          backdropFilter: 'blur(1px)',
                          WebkitBackdropFilter: 'blur(1px)',
                        } as any)
                      : null,
                  ]}
                  onPress={cerrarTabFab}
                  accessibilityLabel="Cerrar navegación"
                />
              )}

              {/* Columna de opciones del FAB (sobre la barra) protegida por RBAC */}
              {tabFabAbierto && (
                <View style={styles.tabFabOpciones} pointerEvents="box-none">
                  {tabsNavegacion
                    .filter((tab) => tienePermisoPantalla(user, tab.key))
                    .map((tab) => {
                    const TabIcono = tab.Icono;
                    const esActivo = currentTab === tab.key;

                    return (
                      <TouchableOpacity
                        key={tab.key}
                        style={[
                          styles.tabFabOpcionFila,
                          {
                            backgroundColor: esActivo ? tokens.primario : tokens.superficie,
                            borderColor: esActivo ? tokens.primario : tokens.borde,
                          },
                        ]}
                        onPress={() => {
                          cerrarTabFab();
                          onNavigate(tab.key);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={tab.accesibilidad}
                        accessibilityState={{ selected: esActivo }}
                        activeOpacity={0.9}
                      >
                        <TabIcono
                          size={18}
                          color={esActivo ? '#FFFFFF' : tokens.textoSuave}
                          strokeWidth={2}
                        />
                        <Text
                          style={[
                            styles.tabFabEtiquetaTexto,
                            { color: esActivo ? '#FFFFFF' : tokens.texto },
                          ]}
                        >
                          {tab.etiqueta}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Botón principal compacto */}
              <TouchableOpacity
                style={[
                  styles.tabFabBotonPrincipal,
                  { backgroundColor: tokens.primario },
                ]}
                onPress={toggleTabFab}
                accessibilityRole="button"
                accessibilityLabel={tabFabAbierto ? 'Cerrar navegación' : 'Abrir navegación'}
                activeOpacity={0.85}
              >
                {tabFabAbierto
                  ? <X size={20} color="#FFFFFF" strokeWidth={2} />
                  : <Circle size={20} color="#FFFFFF" strokeWidth={2} />}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default MasterPage;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  masterContainer: {
    flex: 1,
    flexDirection: 'row',
    height: '100%',
  },
  mobileContainer: {
    flex: 1,
    flexDirection: 'column',
    height: '100%',
  },
  masterSidebar: {
    borderRightWidth: 1,
    height: '100%',
    flexDirection: 'column',
    zIndex: 20,
    overflow: Platform.OS === 'web' ? ('visible' as any) : 'hidden',
  },
  masterContentArea: {
    flex: 1,
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },

  // Cabecera Permanente Corporativa
  cabeceraPermanente: {
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 30,
    ...(Platform.OS === 'web'
      ? ({
        boxSizing: 'border-box',
        userSelect: 'none',
      } as any)
      : {}),
  },
  cabeceraIzquierda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botonControlCabecera: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({
        cursor: 'pointer',
        transition: 'background-color 150ms ease, border-color 150ms ease, transform 100ms ease',
      } as any)
      : {}),
  },

  mainContent: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  tabBar: {
    height: 56,
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingBottom: 4,
  },
  tabItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 2,
  },

  // FAB Speed Dial del tab bar
  tabBarFab: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 80,
  },
  tabFabOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.035)',
    zIndex: 90,
  },
  tabFabOpciones: {
    position: 'absolute',
    bottom: 64,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 7,
    zIndex: 100,
  },
  tabFabOpcionFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    width: 156,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 2,
  },
  tabFabEtiquetaTexto: {
    fontSize: 13,
    fontWeight: '500',
  },
  tabFabBotonPrincipal: {
    position: 'absolute',
    left: '50%',
    marginLeft: -21,
    bottom: 12,
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 110,
  },

  menuOverlay: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  menuDrawer: {
    height: '100%',
    shadowColor: Colors.texto,
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
});
