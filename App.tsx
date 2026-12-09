import React, { useState } from 'react';
import {
  StyleSheet,
  SafeAreaView,
  LogBox,
  Platform,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Colors } from './constants/Colors';
import { useTranslation } from 'react-i18next';
import './i18n';
import { getUserSession, saveUserSession, clearUserSession, onSessionExpired } from './services/sessionStorage';
import { api } from './services/api';

// Catálogo de nombres de pantallas y Registro de componentes en variable AppScreens
import { esPantallaReporteGerente, esRolGerente, SCREENS } from './constants/Screens';
import { AppScreens } from './screens/AppScreens';
import MasterPage from './screens/MasterPage';
import { getTemaActual, onCambioTema, TEMAS_DISPONIBLES } from './services/themeService';
import { CapturadorErrores } from './components/CapturadorErrores';
import { tienePermisoPantalla, obtenerPrimeraPantallaAutorizada } from './services/permisosService';
import { AccesoRestringido } from './components/ui/AccesoRestringido';
import { VentanaModal, ContenedorVentanaModal } from './components/ui/VentanaModal';
import { GEOVENTAS_FAVICON_DATA_URI } from './constants/FaviconBase64';

// Lista de pestañas principales para validación de navegación
const MAIN_TABS_LIST: string[] = [
  SCREENS.DASHBOARD,
  SCREENS.REGISTRO_CLIENTE,
  SCREENS.CLIENTES,
  'Clientes',
  SCREENS.SIMULADOR_CREDITO,
  SCREENS.LOTES,
  SCREENS.PAGOS,
  SCREENS.PLANILLA_COMISION,
  SCREENS.COMISION,
  'PlanillaComision',
  'Comision',
  SCREENS.GESTION_MANZANAS,
  SCREENS.CONTACTOS,
];

// Ignorar advertencias menores en desarrollo simulado
LogBox.ignoreAllLogs();

// Redirigir globalmente cualquier invocación de Alert.alert o window.alert hacia la clase VentanaModal
Alert.alert = (title: string, message?: string, buttons?: any[]) => {
  VentanaModal.alerta(title, message, buttons);
};

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.alert = (message?: any) => {
    VentanaModal.alerta('Aviso del Sistema', String(message ?? ''));
  };
}

interface NavStackItem {
  subScreen: string | null;
  params: any;
}

export default function App() {
  const { i18n } = useTranslation();

  const [user, setUser] = useState<any | null>(() => getUserSession());
  const [currentTab, setCurrentTab] = useState<string>(SCREENS.DASHBOARD);
  const [navigationStack, setNavigationStack] = useState<NavStackItem[]>([]);
  const [activeSubScreen, setActiveSubScreen] = useState<string | null>(() =>
    esRolGerente(user?.rol || user?.role || user?.perfil)
      ? SCREENS.IMPRIMIR_LOTES
      : null
  );
  const [routeParams, setRouteParams] = useState<any | null>(null);
  const esGerente = esRolGerente(user?.rol || user?.role || user?.perfil);

  React.useEffect(() => {
    if (esGerente && !esPantallaReporteGerente(activeSubScreen)) {
      setNavigationStack([]);
      setRouteParams(null);
      setActiveSubScreen(SCREENS.IMPRIMIR_LOTES);
    }
  }, [esGerente, activeSubScreen]);

  // Detección de ruta pública del visor para clientes (escaneo de QR o enlace directo)
  const [visorPublicoProyectoId, setVisorPublicoProyectoId] = useState<string | null>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const pId = searchParams.get('proyectoId');
      const esVisor = searchParams.get('visor') === 'true' || window.location.pathname.includes('/visor');
      if (esVisor && pId) return pId;
      if (window.location.pathname.startsWith('/visor/')) {
        const parts = window.location.pathname.split('/visor/');
        if (parts[1]) return decodeURIComponent(parts[1].split('/')[0]);
      }
    }
    return null;
  });

  const [, setLangTick] = useState(0);
  const [currentTheme, setCurrentTheme] = useState(() => getTemaActual());

  React.useEffect(() => {
    const unsub = onCambioTema((t) => {
      setCurrentTheme(t);
    });
    return () => unsub();
  }, []);

  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'GeoVentas - Terrenos que construyen historias';
      const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
      rels.forEach((rel) => {
        let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
        if (!link) {
          link = document.createElement('link');
          link.rel = rel;
          document.head.appendChild(link);
        }
        link.type = 'image/png';
        link.href = GEOVENTAS_FAVICON_DATA_URI;
      });
    }
    const onLangChange = () => setLangTick((v) => v + 1);
    i18n.on('languageChanged', onLangChange);
    return () => {
      i18n.off('languageChanged', onLangChange);
    };
  }, [i18n]);

  // Escuchar expiración definitiva de sesión para volver a la pantalla de login
  React.useEffect(() => {
    const desuscribir = onSessionExpired(() => {
      setUser(null);
      setActiveSubScreen(null);
      setNavigationStack([]);
    });
    return () => desuscribir();
  }, []);

  // Sincronización en tiempo real de perfil y permisos desde el backend
  React.useEffect(() => {
    if (!user || !user.token) return;
    let activo = true;
    api.getMiPerfil()
      .then((res: any) => {
        if (activo && res && res.success && res.data) {
          const u = res.data;
          const rolActual = u.perfil || user.rol;
          const permisosActuales = u.permisosJson;
          if (rolActual !== user.rol || permisosActuales !== user.permisosJson) {
            const userActualizado = {
              ...user,
              rol: rolActual,
              role: rolActual,
              perfil: rolActual,
              permisosJson: permisosActuales,
            };
            saveUserSession(userActualizado);
            setUser(userActualizado);
          }
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [user?.id, user?.token]);

  const handleLoginSuccess = (userData: any) => {
    saveUserSession(userData);
    setUser(userData);
    const pantallaInicial = obtenerPrimeraPantallaAutorizada(userData);
    if (MAIN_TABS_LIST.includes(pantallaInicial)) {
      setCurrentTab(pantallaInicial);
      setActiveSubScreen(null);
    } else {
      setCurrentTab(SCREENS.DASHBOARD);
      setActiveSubScreen(pantallaInicial);
    }
    setRouteParams(null);
    setNavigationStack([]);
  };

  const handleLogout = () => {
    try {
      api.logout().catch(() => {});
    } catch {}
    clearUserSession();
    setUser(null);
    setNavigationStack([]);
    setActiveSubScreen(null);
  };

  // Navegar a cualquier pantalla por su identificador en variable con Protección RBAC
  const navigateTo = (screenName: string, params: any = null) => {
    // Rutas públicas accesibles sin sesión iniciada
    if (!user) {
      if (screenName === SCREENS.LOGIN || screenName === 'Login') {
        setActiveSubScreen(null);
        setRouteParams(null);
        return;
      }
      if (
        screenName === SCREENS.RECUPERAR_CLAVE ||
        screenName === 'RecuperarClave' ||
        screenName === SCREENS.VISOR_PUBLICO ||
        screenName === 'VisorPublico'
      ) {
        setActiveSubScreen(screenName);
        setRouteParams(params);
        return;
      }
      return;
    }

    // 1. Control de Acceso por Rol y Permisos (RBAC): Denegar acceso si la pantalla no está autorizada
    if (!tienePermisoPantalla(user, screenName)) {
      VentanaModal.alerta(
        'Acceso Restringido',
        'No tiene permisos para acceder a este módulo.'
      );
      const pantallaSegura = obtenerPrimeraPantallaAutorizada(user);
      if (MAIN_TABS_LIST.includes(pantallaSegura)) {
        setCurrentTab(pantallaSegura);
        setActiveSubScreen(null);
      } else {
        setActiveSubScreen(pantallaSegura);
      }
      return;
    }

    if (MAIN_TABS_LIST.includes(screenName)) {
      setCurrentTab(screenName);
      setActiveSubScreen(null);
      setNavigationStack([]);
    } else {
      if (activeSubScreen && activeSubScreen !== screenName) {
        setNavigationStack((prev) => [
          ...prev,
          { subScreen: activeSubScreen, params: routeParams },
        ]);
      }
      setActiveSubScreen(screenName);
      setRouteParams(params);
    }
  };

  // Volver atrás en subpantallas o desde tabs secundarios al Dashboard
  const handleBack = () => {
    if (esGerente) {
      setNavigationStack([]);
      setRouteParams(null);
      setActiveSubScreen(SCREENS.IMPRIMIR_LOTES);
      return;
    }

    const newStack = [...navigationStack];
    const prev = newStack.pop();
    setNavigationStack(newStack);

    if (prev && prev.subScreen) {
      setActiveSubScreen(prev.subScreen);
      setRouteParams(prev.params);
    } else {
      setActiveSubScreen(null);
      setRouteParams(null);
      // Si no hay subpantalla previa y el tab actual no es el inicio, volvemos al inicio
      if (currentTab !== SCREENS.DASHBOARD) {
        setCurrentTab(SCREENS.DASHBOARD);
      }
    }
  };

  // Renderizado dinámico con Protección Estricta de Formularios
  const renderSubScreen = () => {
    if (!activeSubScreen) return null;

    // Protección RBAC: Si la subpantalla no está autorizada, no montar componente ni cargar datos protegidos
    if (!tienePermisoPantalla(user, activeSubScreen)) {
      return (
        <AccesoRestringido
          nombrePantalla={activeSubScreen}
          perfilUsuario={user?.rol || user?.role || user?.perfil}
          alVolverInicio={() => {
            const pantallaSegura = obtenerPrimeraPantallaAutorizada(user);
            if (MAIN_TABS_LIST.includes(pantallaSegura)) {
              setActiveSubScreen(null);
              setCurrentTab(pantallaSegura);
            } else {
              setActiveSubScreen(pantallaSegura);
            }
          }}
        />
      );
    }

    const SubComponent = AppScreens[activeSubScreen];
    return SubComponent ? (
      <CapturadorErrores
        key={`subpantalla-${activeSubScreen}`}
        nombrePantalla={activeSubScreen}
        alVolverInicio={() => {
          const pantallaSegura = obtenerPrimeraPantallaAutorizada(user);
          setActiveSubScreen(null);
          setCurrentTab(pantallaSegura);
        }}
      >
        <SubComponent
          user={user}
          onBack={handleBack}
          routeParams={routeParams}
          onNavigate={navigateTo}
          onCerrarSesion={handleLogout}
        />
      </CapturadorErrores>
    ) : null;
  };

  // Renderizado dinámico de tabs principales con Protección RBAC
  const renderTabContent = () => {
    // Si el tab actual no está autorizado para este perfil, bloquear
    if (!tienePermisoPantalla(user, currentTab)) {
      return (
        <AccesoRestringido
          nombrePantalla={currentTab}
          perfilUsuario={user?.rol || user?.role || user?.perfil}
          alVolverInicio={() => {
            const pantallaSegura = obtenerPrimeraPantallaAutorizada(user);
            if (MAIN_TABS_LIST.includes(pantallaSegura)) {
              setCurrentTab(pantallaSegura);
            } else {
              setActiveSubScreen(pantallaSegura);
            }
          }}
        />
      );
    }

    const TabComponent = AppScreens[currentTab] || AppScreens.Dashboard;
    return (
      <CapturadorErrores
        key={`tab-${currentTab}`}
        nombrePantalla={currentTab}
        alVolverInicio={() => setCurrentTab(obtenerPrimeraPantallaAutorizada(user))}
      >
        <TabComponent
          user={user}
          onNavigate={navigateTo}
          routeParams={routeParams}
        />
      </CapturadorErrores>
    );
  };

  // Si se accede a la ruta pública del visor (ej. escaneo QR por un cliente)
  if (visorPublicoProyectoId || activeSubScreen === SCREENS.VISOR_PUBLICO) {
    const VisorPublicoComponent = AppScreens.VisorPublico;
    const pId = visorPublicoProyectoId || routeParams?.proyectoId;
    const temaVisor = TEMAS_DISPONIBLES[currentTheme];
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: temaVisor.tokens.fondo }}>
        <StatusBar style={currentTheme === 'oscuro' ? 'light' : 'dark'} />
        {VisorPublicoComponent ? (
          <VisorPublicoComponent
            proyectoId={pId}
            onNavigateLogin={() => {
              setVisorPublicoProyectoId(null);
              setActiveSubScreen(null);
            }}
          />
        ) : null}
        <ContenedorVentanaModal />
      </SafeAreaView>
    );
  }

  // Si no hay sesión iniciada, mostrar Login o RecuperarClave
  if (!user) {
    if (
      activeSubScreen === SCREENS.RECUPERAR_CLAVE ||
      activeSubScreen === 'RecuperarClave'
    ) {
      const RecuperarComponent = AppScreens.RecuperarClave;
      return (
        <SafeAreaView style={[styles.container, { backgroundColor: TEMAS_DISPONIBLES[currentTheme].tokens.fondo }]}>
          <StatusBar style={currentTheme === 'oscuro' ? 'light' : 'dark'} />
          {RecuperarComponent ? (
            <RecuperarComponent
              onBack={() => setActiveSubScreen(null)}
              onNavigate={navigateTo}
            />
          ) : null}
          <ContenedorVentanaModal />
        </SafeAreaView>
      );
    }

    const LoginComponent = AppScreens.Login;
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: TEMAS_DISPONIBLES[currentTheme].tokens.fondo }]}>
        <StatusBar style={currentTheme === 'oscuro' ? 'light' : 'dark'} />
        <LoginComponent
          onLoginSuccess={handleLoginSuccess}
          onNavigate={navigateTo}
        />
        <ContenedorVentanaModal />
      </SafeAreaView>
    );
  }

  return (
    <>
      <MasterPage
        key={`master-page-${currentTheme}`}
        user={user}
        currentTab={currentTab}
        activeSubScreen={activeSubScreen}
        onNavigate={navigateTo}
        onBack={handleBack}
        onLogout={handleLogout}
      >
        {activeSubScreen ? renderSubScreen() : renderTabContent()}
      </MasterPage>
      <ContenedorVentanaModal />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgLight,
  },
});
