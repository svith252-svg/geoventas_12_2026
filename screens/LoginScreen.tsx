import AppModal from '../components/ui/AppModal';
import React, { useMemo, useState, useRef } from 'react';
import {  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  ImageBackground,
  Image,
} from 'react-native';
import CustomModal from '../components/CustomModal';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ChevronDown,
  ArrowRight,
  TrendingUp,
  LayoutGrid,
  Layers,
  ShieldCheck,
  Check,
  Home,
  RotateCcw,
  Sparkles,
  Building2,
  CheckCircle2,
  Briefcase,
  X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useResponsive } from '../constants/Layout';
import { api } from '../services/api';
import RecuperarClave from './RecuperarClave';
import FlagIcon from '../components/FlagIcon';
import { parsearColor } from '../constants/Colors';
import type { TokensTema } from '../constants/Colors';
import { Fonts } from '../constants/Typography';
import { useTheme } from '../services/themeService';

function colorConOpacidad(color: string, opacity: number): string {
  const { r, g, b } = parsearColor(color);
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${opacity})`;
}

export interface LoginScreenProps {
  onLoginSuccess: (userData: any) => void;
  onNavigate?: (screen: string, params?: any) => void;
}

export default function LoginScreen({ onLoginSuccess, onNavigate }: LoginScreenProps) {
  const { t, i18n } = useTranslation();
  const { tokens } = useTheme();
  const styles = useMemo(() => crearEstilosLogin(tokens), [tokens]);
  const { width, height, isSmallMobile, isMobile } = useResponsive();
  const heroOverlayColor = colorConOpacidad(tokens.barraFondo, 0.82);

  // Puntos de quiebre responsivos calibrados
  const isDesktop = width >= 960;
  const isTabletOrMobile = width < 960;
  const isCompactWidth = width < 380;
  const isShortScreen = height < 700;

  // Estado para mostrar RecuperarClave en modo autonomo
  const [showRecuperar, setShowRecuperar] = useState(false);

  // Estados de formulario
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  // Estados para selección de empresa cuando un correo está en múltiples empresas
  const [modalEmpresaVisible, setModalEmpresaVisible] = useState(false);
  const [empresasDisponibles, setEmpresasDisponibles] = useState<any[]>([]);
  const [empresaSeleccionadaId, setEmpresaSeleccionadaId] = useState<number | null>(null);
  const [loadingEmpresa, setLoadingEmpresa] = useState(false);

  // Estado para alertas y avisos en modal integrado (en reemplazo de Alert.alert del navegador)
  const [modalAlerta, setModalAlerta] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'info';
    showCancel?: boolean;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'error',
    showCancel: false,
  });

  const mostrarModal = (
    title: string,
    message: string,
    type: 'success' | 'error' | 'info' = 'error',
    options?: {
      showCancel?: boolean;
      confirmText?: string;
      cancelText?: string;
      onConfirm?: () => void;
    }
  ) => {
    setModalAlerta({
      visible: true,
      title,
      message,
      type,
      showCancel: options?.showCancel ?? false,
      confirmText: options?.confirmText,
      cancelText: options?.cancelText,
      onConfirm: options?.onConfirm,
    });
  };

  const cerrarModalAlerta = () => {
    setModalAlerta((prev) => ({ ...prev, visible: false }));
  };

  // Estados visuales de foco y error
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const passwordInputRef = useRef<any>(null);

  const handleLogin = async () => {
    let hasError = false;
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    const esCorreoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    const esDniValido = /^\d{8}$/.test(trimmedEmail);

    let msgEmailErr = '';
    let msgPassErr = '';

    if (!trimmedEmail) {
      msgEmailErr = t('login.errorRequiredEmail', 'El correo o número de DNI es obligatorio.');
      setEmailError(msgEmailErr);
      hasError = true;
    } else if (!esCorreoValido && !esDniValido) {
      msgEmailErr = t('login.errorInvalidEmail', 'Ingresa un correo electrónico válido o número de DNI de 8 dígitos.');
      setEmailError(msgEmailErr);
      hasError = true;
    } else {
      setEmailError('');
    }

    if (!trimmedPassword) {
      msgPassErr = t('login.errorRequiredPassword', 'La contraseña es obligatoria.');
      setPasswordError(msgPassErr);
      hasError = true;
    } else if (trimmedPassword.length < 3) {
      msgPassErr = t('login.errorMinPassword', 'La contraseña ingresada es inválida (mínimo 3 caracteres).');
      setPasswordError(msgPassErr);
      hasError = true;
    } else {
      setPasswordError('');
    }

    if (hasError) {
      mostrarModal(
        t('login.errValidationTitle', 'Datos Inválidos'),
        [msgEmailErr, msgPassErr].filter(Boolean).join('\n'),
        'error'
      );
      return;
    }

    setLoading(true);
    let alertTitle: string | null = null;
    let alertMessage = '';

    try {
            const res = await api.login({ email: trimmedEmail, password });
      if (res && res.success && res.data) {
        // Deduplicar empresas defensivamente por empresaId para garantizar que no existan duplicados
        const rawEmpresas = res.data.empresasDisponibles || [];
        const empresasUnicas = rawEmpresas.filter(
          (emp: any, index: number, self: any[]) =>
            index === self.findIndex((e: any) => e.empresaId === emp.empresaId)
        );

        // Si el correo está asociado a más de 1 empresa DISTINTA, preguntar a cuál desea consultar
        if (
          res.data.requiereSeleccionEmpresa &&
          empresasUnicas.length > 1
        ) {
          setEmpresasDisponibles(empresasUnicas);
          setEmpresaSeleccionadaId(empresasUnicas[0].empresaId);
          setModalEmpresaVisible(true);
          return;
        }

        // Si solo tiene 1 empresa única pero el backend marcó requerir selección, ingresar directamente a esa empresa
        if (
          res.data.requiereSeleccionEmpresa &&
          empresasUnicas.length === 1 &&
          !res.data.token
        ) {
          handleConfirmarEmpresa(empresasUnicas[0].empresaId);
          return;
        }

        onLoginSuccess({
          id: res.data.id,
          name: res.data.nombre,
          email: res.data.email || res.data.correo,
          role: res.data.rol || 'Administrador',
          avatarUrl: res.data.avatarUrl,
          token: res.data.token,
          refreshToken: res.data.refreshToken,
          empresaId: res.data.empresaId,
          empresaNombre: res.data.empresaNombre,
          empresasDisponibles: res.data.empresasDisponibles,
          permisosJson: res.data.permisosJson,
        });
      } else {
        switch (res?.errorType) {
          case 'network':
            alertTitle = t('login.errNetworkTitle', 'Error de Conexión');
            alertMessage =
              res.message || t('login.errNetworkMsg', 'No se pudo conectar con el servidor backend.');
            break;
          case 'timeout':
            alertTitle = t('login.errTimeoutTitle', 'Tiempo de Espera Agotado');
            alertMessage =
              res.message ||
              t('login.errTimeoutMsg', 'El servidor tardó demasiado en responder. Inténtalo nuevamente.');
            break;
          case 'server':
            alertTitle = t('login.errServerTitle', 'Error del Servidor');
            alertMessage =
              res.message || t('login.errServerMsg', 'Ocurrió un error interno en el servidor. Inténtalo más tarde.');
            break;
          default:
            alertTitle = t('login.errAccessTitle', 'Acceso Denegado');
            alertMessage =
              res?.message || t('login.errAccessMsg', 'Credenciales incorrectas. Verifica tu correo y contraseña.');
        }
      }
    } catch (error: any) {
      console.warn('Error en login API:', error);
      alertTitle = t('login.errNetworkTitle', 'Error de Conexión');
      alertMessage =
        error?.message || t('login.errNetworkMsg', 'No se pudo conectar con el servidor backend.');
    } finally {
      setLoading(false);
    }

    if (alertTitle) {
      mostrarModal(alertTitle, alertMessage, 'error');
    }
  };

  const handleConfirmarEmpresa = async (empIdParam?: number) => {
    const empId = empIdParam || empresaSeleccionadaId;
    if (!empId) {
      mostrarModal(
        t('login.empresaRequiredTitle', 'Empresa Requerida'),
        t('login.empresaRequiredMsg', 'Por favor selecciona la empresa a la que deseas consultar.'),
        'info'
      );
      return;
    }

    setLoadingEmpresa(true);
    try {
      const res = await api.login({ email: email.trim(), password, empresaId: empId });
      if (res && res.success && res.data) {
        setModalEmpresaVisible(false);
        onLoginSuccess({
          id: res.data.id,
          name: res.data.nombre,
          email: res.data.email || res.data.correo,
          role: res.data.rol || 'Administrador',
          avatarUrl: res.data.avatarUrl,
          token: res.data.token,
          refreshToken: res.data.refreshToken,
          empresaId: res.data.empresaId,
          empresaNombre: res.data.empresaNombre,
          empresasDisponibles: res.data.empresasDisponibles,
          permisosJson: res.data.permisosJson,
        });
      } else {
        mostrarModal(
          t('login.errAccessTitle', 'Acceso Denegado'),
          res?.message || t('login.errAccessMsg', 'No fue posible ingresar a la empresa seleccionada.'),
          'error'
        );
      }
    } catch (error: any) {
      mostrarModal(
        t('login.errNetworkTitle', 'Error'),
        error?.message || t('login.errNetworkMsg', 'Error de conexión con el servidor.'),
        'error'
      );
    } finally {
      setLoadingEmpresa(false);
    }
  };

  const handleExit = () => {
    mostrarModal(
      t('login.exitConfirmTitle', 'Confirmación'),
      t('login.exitConfirmMsg', '¿Deseas limpiar los campos de acceso?'),
      'info',
      {
        showCancel: true,
        confirmText: t('login.clearBtn', 'Limpiar'),
        cancelText: t('common.cancel', 'Cancelar'),
        onConfirm: () => {
          setEmail('');
          setPassword('');
          setEmailError('');
          setPasswordError('');
          cerrarModalAlerta();
        },
      }
    );
  };

  const [showLangModal, setShowLangModal] = useState(false);
  const [, setLangTick] = useState(0);

  React.useEffect(() => {
    // Garantizar que los campos de acceso inicien completamente vacíos al cargar la pantalla
    setEmail('');
    setPassword('');
    setEmailError('');
    setPasswordError('');
  }, []);

  React.useEffect(() => {
    const onLangChange = () => setLangTick((v) => v + 1);
    i18n.on('languageChanged', onLangChange);
    return () => {
      i18n.off('languageChanged', onLangChange);
    };
  }, [i18n]);

  const selectLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
    setShowLangModal(false);
  };

  const getLanguageLabel = () => {
    const current = (i18n.language || 'es').slice(0, 2).toLowerCase();
    switch (current) {
      case 'en':
        return 'English';
      case 'pt':
        return 'Português';
      default:
        return 'Español';
    }
  };

  // Logotipo oficial GeoVentas
  const renderLogo = (theme: 'dark' | 'light' = 'dark') => (
    <View style={styles.logoRow}>
      <View
        style={[
          styles.logoPin,
          theme === 'light' && styles.logoPinLight,
          { backgroundColor: 'transparent', overflow: 'hidden' },
        ]}
      >
        <Image
          source={
            Platform.OS === 'web'
              ? { uri: '/img/logo_geoventas.png' }
              : require('../assets/logo_geoventas.png')
          }
          style={{ width: '100%', height: '100%' }}
          resizeMode="contain"
        />
      </View>
      <View style={styles.logoTextCol}>
        <Text
          style={[
            styles.logoBrandName,
            { color: theme === 'light' ? '#FFFFFF' : tokens.texto },
          ]}
        >
          Geo<Text style={{ color: theme === 'light' ? tokens.acento : tokens.primario }}>Ventas</Text>
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.logoTagline,
            { color: theme === 'light' ? 'rgba(255, 255, 255, 0.8)' : tokens.textoSuave },
          ]}
        >
          {t('hero.tagline', 'Terrenos que construyen historias')}
        </Text>
      </View>
    </View>
  );

  // Selector de idioma reutilizable
  const renderSelectorIdioma = () => (
    <View style={styles.langButtonWrapper}>
      <TouchableOpacity
        style={[
          styles.langButton,
          { borderColor: tokens.borde, backgroundColor: tokens.superficieSuave },
        ]}
        onPress={() => setShowLangModal(!showLangModal)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={t('login.changeLanguage', 'Cambiar idioma')}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <FlagIcon code={(i18n.language || 'es').slice(0, 2).toLowerCase()} width={18} height={12} />
        <Text style={[styles.langButtonText, { color: tokens.texto }]}>{getLanguageLabel()}</Text>
        <ChevronDown size={14} color={tokens.textoSuave} />
      </TouchableOpacity>

      {showLangModal && (
        <>
          <TouchableOpacity
            style={styles.backdropOutside}
            onPress={() => setShowLangModal(false)}
            activeOpacity={1}
            accessibilityRole="button"
            accessibilityLabel={t('login.closeLangMenu', 'Cerrar menú de idiomas')}
          />
          <View
            style={[
              styles.langDropdownMenu,
              { backgroundColor: tokens.superficie, borderColor: tokens.borde },
            ]}
          >
          {(() => {
            const current = (i18n.language || 'es').slice(0, 2).toLowerCase();
            return (
              <>
                <TouchableOpacity
                  style={[
                    styles.langMenuItem,
                    current === 'es' && styles.langMenuItemActive,
                    current === 'es' && { backgroundColor: tokens.primarioSuave },
                  ]}
                  onPress={() => selectLanguage('es')}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <FlagIcon code="es" width={18} height={12} />
                  <Text
                    style={[
                      styles.langMenuLabel,
                      { color: current === 'es' ? tokens.primario : tokens.texto },
                    ]}
                  >
                    Español
                  </Text>
                  {current === 'es' && <Check size={14} color={tokens.primario} />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.langMenuItem,
                    current === 'en' && styles.langMenuItemActive,
                    current === 'en' && { backgroundColor: tokens.primarioSuave },
                  ]}
                  onPress={() => selectLanguage('en')}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <FlagIcon code="en" width={18} height={12} />
                  <Text
                    style={[
                      styles.langMenuLabel,
                      { color: current === 'en' ? tokens.primario : tokens.texto },
                    ]}
                  >
                    English
                  </Text>
                  {current === 'en' && <Check size={14} color={tokens.primario} />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.langMenuItem,
                    current === 'pt' && styles.langMenuItemActive,
                    current === 'pt' && { backgroundColor: tokens.primarioSuave },
                  ]}
                  onPress={() => selectLanguage('pt')}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <FlagIcon code="pt" width={18} height={12} />
                  <Text
                    style={[
                      styles.langMenuLabel,
                      { color: current === 'pt' ? tokens.primario : tokens.texto },
                    ]}
                  >
                    Português
                  </Text>
                  {current === 'pt' && <Check size={14} color={tokens.primario} />}
                </TouchableOpacity>
              </>
            );
          })()}
        </View>
        </>
      )}
    </View>
  );

  if (showRecuperar) {
    return <RecuperarClave onBack={() => setShowRecuperar(false)} onNavigate={onNavigate} />;
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      style={[styles.mainContainer, { minHeight: height, backgroundColor: tokens.fondo }]}
    >
      {Platform.OS === 'web' && (
        <style>{`
          [data-login-box="true"] input,
          [data-login-box="true"] [role="textbox"],
          [data-login-input="true"] {
            background-color: var(--color-campo-fondo) !important;
            color: var(--color-texto) !important;
            -webkit-text-fill-color: var(--color-texto) !important;
          }
          [data-login-box="true"] input:-webkit-autofill,
          [data-login-box="true"] input:-webkit-autofill:hover, 
          [data-login-box="true"] input:-webkit-autofill:focus {
            -webkit-box-shadow: 0 0 0px 1000px var(--color-campo-fondo) inset !important;
            -webkit-text-fill-color: var(--color-texto) !important;
          }
        `}</style>
      )}

      <ScrollView
        style={styles.loginScrollView}
        contentContainerStyle={[
          styles.scrollWrapper,
          { minHeight: height },
          isShortScreen ? styles.scrollStart : styles.scrollCenter,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        showsVerticalScrollIndicator={false}
      >
        {/* ========================================================== */}
        {/* MARCO DE LIMITE: TARJETA DELIMITADA, ESTABLE Y CONSISTENTE */}
        {/* ========================================================== */}
        <View
          style={[
            styles.cardFrame,
            isDesktop ? styles.cardFrameDesktop : styles.cardFrameSingle,
            isDesktop && isShortScreen && styles.cardFrameDesktopShort,
            { backgroundColor: tokens.superficie, borderColor: tokens.borde },
          ]}
        >
          {/* 1. SECCION HERO (COLUMNA EN ESCRITORIO, BANNER EN MOVIL/TABLET) */}
          {isDesktop ? (
            /* Modo Escritorio: Hero Completo Izquierdo */
            <View style={styles.heroColumn}>
              <ImageBackground
                source={require('../assets/hero_login.jpg')}
                style={styles.heroBackground}
                resizeMode="cover"
              >
                <View style={[styles.heroOverlay, { backgroundColor: heroOverlayColor }]} />

                <View
                  style={[
                    styles.heroContent,
                    isSmallMobile
                      ? { paddingHorizontal: 16 }
                      : isMobile
                        ? { paddingHorizontal: 24 }
                        : undefined,
                  ]}
                >
                  {/* Cabecera Hero */}
                  <View style={styles.heroHeader}>
                    <View style={styles.heroLogoWrapper}>
                      {renderLogo('light')}
                    </View>
                    <View style={styles.heroBadgeWrapper}>
                      <View style={styles.heroProBadge}>
                        <Sparkles size={13} color={tokens.acento} />
                        <Text style={styles.heroProBadgeText}>{t('hero.proBadge', 'PLATAFORMA EMPRESARIAL')}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Centro Hero */}
                  <View style={styles.heroCenter}>
                    <Text style={styles.heroTitleWhite}>
                      {t('hero.titleWhite', 'Cuidamos tu inversión,')}
                    </Text>
                    <Text style={[styles.heroTitleAccent, { color: tokens.acento }]}>
                      {t('hero.titleAccent', 'te damos el control total.')}
                    </Text>
                    <Text style={styles.heroDescription}>
                      {t('hero.description', 'Gestiona, visualiza y comercializa proyectos inmobiliarios desde una sola plataforma profesional con máxima precisión técnica y financiera.')}
                    </Text>

                    {/* 4 Microtarjetas de beneficios */}
                    <View style={styles.featuresList}>
                      <View style={styles.featureItem}>
                        <View
                          style={[
                            styles.featureIconBadge,
                            { backgroundColor: colorConOpacidad(tokens.primario, 0.35) },
                          ]}
                        >
                          <LayoutGrid size={15} color={tokens.acento} strokeWidth={2.2} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.featureLabel}>{t('hero.feature1Title', 'Disponibilidad y Lotes en Tiempo Real')}</Text>
                          <Text style={styles.featureSub}>{t('hero.feature1Subtitle', 'Control de estados: Libres, Reservados y Vendidos')}</Text>
                        </View>
                      </View>

                      <View style={styles.featureItem}>
                        <View
                          style={[
                            styles.featureIconBadge,
                            { backgroundColor: colorConOpacidad(tokens.primario, 0.35) },
                          ]}
                        >
                          <TrendingUp size={15} color={tokens.acento} strokeWidth={2.2} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.featureLabel}>{t('hero.feature2Title', 'Monitoreo de Ventas y Cobranzas')}</Text>
                          <Text style={styles.featureSub}>{t('hero.feature2Subtitle', 'Métricas financieras y cronogramas de pago')}</Text>
                        </View>
                      </View>

                      <View style={styles.featureItem}>
                        <View
                          style={[
                            styles.featureIconBadge,
                            { backgroundColor: colorConOpacidad(tokens.primario, 0.35) },
                          ]}
                        >
                          <Layers size={15} color={tokens.acento} strokeWidth={2.2} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.featureLabel}>{t('hero.feature3Title', 'Visualización de Planos CAD y Manzanas')}</Text>
                          <Text style={styles.featureSub}>{t('hero.feature3Subtitle', 'Inspección técnica vectorial y perimétrica')}</Text>
                        </View>
                      </View>

                      <View style={styles.featureItem}>
                        <View
                          style={[
                            styles.featureIconBadge,
                            { backgroundColor: colorConOpacidad(tokens.primario, 0.35) },
                          ]}
                        >
                          <ShieldCheck size={15} color={tokens.acento} strokeWidth={2.2} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.featureLabel}>{t('hero.feature4Title', 'Operación Comercial 100% Trazable')}</Text>
                          <Text style={styles.featureSub}>{t('hero.feature4Subtitle', 'Gestión de asesores, clientes y comisiones')}</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* Pie Hero */}
                  <View style={styles.heroFooter}>
                    <View style={styles.trustBadge}>
                      <ShieldCheck size={14} color={tokens.acento} />
                      <Text style={styles.trustBadgeText}>
                        {t('hero.trustBadge', 'Sistema Seguro y Auditado · GeoVentas 2026')}
                      </Text>
                    </View>
                  </View>
                </View>
              </ImageBackground>
            </View>
          ) : (
            /* Modo Marco Delimitado (< 960px): Banner Superior Proporcional */
            <View style={styles.heroBannerCompact}>
              <ImageBackground
                source={require('../assets/hero_login.jpg')}
                style={styles.heroBackground}
                resizeMode="cover"
              >
                <View style={[styles.heroOverlay, { backgroundColor: heroOverlayColor }]} />
                <View style={styles.heroBannerContent}>
                  <View style={styles.heroHeaderMobile}>
                    <View style={styles.heroLogoWrapper}>
                      {renderLogo('light')}
                    </View>
                    {!isCompactWidth && (
                      <View style={styles.heroProBadgeCompact}>
                        <Sparkles size={11} color={tokens.acento} />
                        <Text style={styles.heroProBadgeTextCompact}>{t('hero.proBadge', 'PLATAFORMA EMPRESARIAL')}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </ImageBackground>
            </View>
          )}

          {/* 2. COLUMNA DEL FORMULARIO DE ACCESO */}
          <View
            style={[
              styles.formColumn,
              isTabletOrMobile && styles.formColumnSingle,
              isCompactWidth && styles.formColumnCompact,
              isSmallMobile
                ? { paddingHorizontal: 16 }
                : isMobile
                  ? { paddingHorizontal: 24 }
                  : undefined,
              { backgroundColor: tokens.superficie },
            ]}
          >
            {/* Fila superior de Idioma */}
            {isDesktop ? (
              <View style={styles.langSelectorRowDesktop}>
                <Text style={[styles.langSelectorLabel, { color: tokens.textoSuave }]}>
                  {t('login.languageLabel', 'Idioma:')}
                </Text>
                {renderSelectorIdioma()}
              </View>
            ) : (
              <View style={styles.langSelectorRowMobile}>
                <View
                  style={[
                    styles.badgeAcceso,
                    { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde },
                  ]}
                >
                  <Text style={[styles.badgeAccesoText, { color: tokens.primario }]}>
                    {t('login.badgePro', 'ACCESO PROFESIONAL')}
                  </Text>
                </View>
                <View style={styles.langMobileRight}>
                  {renderSelectorIdioma()}
                </View>
              </View>
            )}

            <View style={styles.formInner}>
              {/* Encabezado del Formulario */}
              <View style={styles.formTitlesWrapper}>
                {isDesktop && (
                  <View
                    style={[
                      styles.badgeAcceso,
                      { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde },
                    ]}
                  >
                    <Text style={[styles.badgeAccesoText, { color: tokens.primario }]}>
                      {t('login.badgePro', 'ACCESO PROFESIONAL')}
                    </Text>
                  </View>
                )}
                <Text style={[styles.welcomeTitle, { color: tokens.texto }]}>
                  {t('login.welcome', '¡Bienvenido a ')}
                  <Text style={[styles.welcomeTitleAccent, { color: tokens.primario }]}>GeoVentas!</Text>
                </Text>
                <Text style={[styles.welcomeSubtitle, { color: tokens.textoSuave }]}>
                  {t('login.welcomeSubtitle', 'Ingresa tus credenciales para acceder a la plataforma.')}
                </Text>
              </View>

              {/* Campo: Correo Electrónico o DNI */}
              <View style={styles.inputGroup}>
                <Text style={[styles.fieldLabel, { color: tokens.texto }]}>{t('login.emailLabel', 'Correo Electrónico o DNI')}</Text>
                <View
                  {...({ dataSet: { loginBox: 'true' } } as any)}
                  style={[
                    styles.inputFieldBox,
                    emailFocused && styles.inputFieldBoxFocused,
                    emailError ? styles.inputFieldBoxError : null,
                    {
                      backgroundColor: emailError ? tokens.errorSuave : tokens.campoFondo,
                      borderColor: emailError ? tokens.error : emailFocused ? tokens.campoBordeFoco : tokens.campoBorde,
                    },
                    emailFocused && Platform.OS === 'web' && {
                      boxShadow: `0 0 0 3px ${colorConOpacidad(tokens.primario, 0.18)}`,
                    },
                  ]}
                >
                  <Mail size={18} color={emailFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIconLeft} />
                  <TextInput
                    {...({ dataSet: { loginInput: 'true' }, 'data-lpignore': 'true', 'data-form-type': 'other' } as any)}
                    style={[styles.textInput, { color: tokens.texto, backgroundColor: tokens.campoFondo }]}
                    placeholder={t('login.emailPlaceholder', 'correo@ejemplo.com o N° de DNI')}
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (emailError) setEmailError('');
                    }}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    keyboardType="default"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    accessibilityLabel={t('login.emailLabel', 'Correo Electrónico o DNI')}
                  />
                </View>
                {emailError ? <Text style={[styles.errorText, { color: tokens.error }]}>{emailError}</Text> : null}
              </View>

              {/* Campo: Contraseña con enlace de recuperacion */}
              <View style={styles.inputGroup}>
                <View style={styles.labelWithLinkRow}>
                  <Text style={[styles.fieldLabel, { color: tokens.texto }]}>{t('login.passwordLabel', 'Contraseña')}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (onNavigate) {
                        onNavigate('RecuperarClave');
                      } else {
                        setShowRecuperar(true);
                      }
                    }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.forgotPasswordLink, { color: tokens.primario }]}>
                      {t('login.forgotPassword', '¿Olvidaste tu contraseña?')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  {...({ dataSet: { loginBox: 'true' } } as any)}
                  style={[
                    styles.inputFieldBox,
                    passwordFocused && styles.inputFieldBoxFocused,
                    passwordError ? styles.inputFieldBoxError : null,
                    {
                      backgroundColor: passwordError ? tokens.errorSuave : tokens.campoFondo,
                      borderColor: passwordError ? tokens.error : passwordFocused ? tokens.campoBordeFoco : tokens.campoBorde,
                    },
                    passwordFocused && Platform.OS === 'web' && {
                      boxShadow: `0 0 0 3px ${colorConOpacidad(tokens.primario, 0.18)}`,
                    },
                  ]}
                >
                  <Lock size={18} color={passwordFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIconLeft} />
                  <TextInput
                    {...({ dataSet: { loginInput: 'true' }, 'data-lpignore': 'true', 'data-form-type': 'other' } as any)}
                    ref={passwordInputRef}
                    style={[styles.textInput, { color: tokens.texto, backgroundColor: tokens.campoFondo }]}
                    placeholder=""
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (passwordError) setPasswordError('');
                    }}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="none"
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                    accessibilityLabel={t('login.passwordLabel', 'Contraseña')}
                  />
                  <TouchableOpacity
                    style={styles.eyeIconButton}
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={tokens.textoSuave} />
                    ) : (
                      <Eye size={18} color={tokens.textoSuave} />
                    )}
                  </TouchableOpacity>
                </View>
                {passwordError ? <Text style={[styles.errorText, { color: tokens.error }]}>{passwordError}</Text> : null}
              </View>

              {/* Casilla: Recordarme en este dispositivo */}
              <TouchableOpacity
                style={styles.rememberMeRow}
                onPress={() => setRememberMe(!rememberMe)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberMe }}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    { backgroundColor: tokens.campoFondo, borderColor: tokens.bordeFuerte },
                    rememberMe && { backgroundColor: tokens.primario, borderColor: tokens.primario },
                  ]}
                >
                  {rememberMe && <Check size={12} color={tokens.textoSobrePrimario} strokeWidth={3} />}
                </View>
                <Text style={[styles.rememberMeLabel, { color: tokens.textoSuave }]}>
                  {t('login.rememberMe', 'Recordarme en este dispositivo')}
                </Text>
              </TouchableOpacity>

              {/* ==================================================== */}
              {/* BOTONES PRINCIPALES DE ACCION CON ESTRUCTURA FIJA    */}
              {/* ==================================================== */}
              <View style={isDesktop ? styles.actionButtonsRowDesktop : styles.actionButtonsColMobile}>
                {/* Boton Principal: INGRESAR */}
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    isDesktop && styles.primaryButtonFlex,
                    loading && styles.buttonDisabled,
                    { backgroundColor: tokens.primario },
                    Platform.OS === 'web' && {
                      boxShadow: `0 4px 10px ${colorConOpacidad(tokens.primario, 0.22)}`,
                    },
                  ]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.88}
                  accessibilityRole="button"
                  accessibilityLabel={t('login.submitButton', 'Ingresar')}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                  ) : (
                    <View style={styles.btnContentRow}>
                      <Text style={[styles.primaryButtonText, { color: tokens.textoSobrePrimario }]}>
                        {t('login.submitButton', 'INGRESAR')}
                      </Text>
                      <ArrowRight size={17} color={tokens.textoSobrePrimario} strokeWidth={2.4} style={styles.btnArrowIcon} />
                    </View>
                  )}
                </TouchableOpacity>

                {/* Boton Secundario: LIMPIAR */}
                <TouchableOpacity
                  style={[
                    styles.secondaryButton,
                    isDesktop && styles.secondaryButtonFlex,
                    { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde },
                  ]}
                  onPress={handleExit}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={t('login.clearBtn', 'Limpiar')}
                >
                  <RotateCcw size={15} color={tokens.textoSuave} style={{ marginRight: 6 }} />
                  <Text style={[styles.secondaryButtonText, { color: tokens.textoSuave }]}>
                    {t('login.clearBtn', 'LIMPIAR')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Divisor estetico limpio sin elementos sueltos */}
              <View style={[styles.dividerLine, { backgroundColor: tokens.borde }]} />

              {/* Pie de formulario: Registro */}
              <View style={styles.formFooterRow}>
                <Text style={[styles.noAccountText, { color: tokens.textoSuave }]}>{t('login.noAccount', '¿No tienes una cuenta?')} </Text>
                <TouchableOpacity
                  onPress={() =>
                    mostrarModal(
                      t('login.registerTitle', 'Registro de Cuenta'),
                      t('login.registerNotice', 'Por políticas de seguridad, las cuentas son gestionadas por el Administrador. Solicita tu registro interno.'),
                      'info'
                    )
                  }
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={[styles.registerLinkText, { color: tokens.primario }]}>{t('login.registerLink', 'Regístrate aquí')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ==================================================== */}
      {/* MODAL: SELECCIÓN DE EMPRESA CUANDO ESTÁ EN > 1 EMPRESA */}
      {/* ==================================================== */}
      <AppModal legacyContent
        visible={modalEmpresaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loadingEmpresa) setModalEmpresaVisible(false);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: tokens.overlay }]}>
          <TouchableOpacity
            style={styles.modalBackdropTouch}
            activeOpacity={1}
            onPress={() => {
              if (!loadingEmpresa) setModalEmpresaVisible(false);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('common.close', 'Cerrar')}
          />
          <View
            style={[
              styles.modalCardContainer,
              isCompactWidth && { width: '96%', padding: 18 },
              isShortScreen && { maxHeight: '92%' },
              { backgroundColor: tokens.superficie, borderColor: tokens.borde },
            ]}
          >
            {/* Cabecera del modal */}
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalIconBadge, { backgroundColor: tokens.primarioSuave }]}>
                <Building2 size={24} color={tokens.primario} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[styles.modalTitleText, { color: tokens.texto }]}>
                  {t('login.modalEmpresaTitle', '¿A qué empresa deseas consultar?')}
                </Text>
                <Text style={[styles.modalSubtitleText, { color: tokens.textoSuave }]}>
                  {t('login.modalEmpresaSub', 'Tu cuenta está asociada a más de una empresa. Selecciona con cuál deseas ingresar a esta sesión:')}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.modalCloseButton,
                  { backgroundColor: tokens.superficieSuave },
                ]}
                onPress={() => {
                  if (!loadingEmpresa) setModalEmpresaVisible(false);
                }}
                disabled={loadingEmpresa}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('common.close', 'Cerrar')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={18} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>

            {/* Lista de empresas disponibles */}
            <ScrollView
              style={[
                styles.modalListScroll,
                { maxHeight: Math.max(100, Math.min(280, height * 0.35)) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {empresasDisponibles.map((emp) => {
                const isSelected = empresaSeleccionadaId === emp.empresaId;
                return (
                  <TouchableOpacity
                    key={'emp-' + emp.empresaId}
                    style={[
                      styles.empresaCardItem,
                      { backgroundColor: isSelected ? tokens.primarioSuave : tokens.superficie, borderColor: isSelected ? tokens.primario : tokens.borde },
                    ]}
                    onPress={() => setEmpresaSeleccionadaId(emp.empresaId)}
                    activeOpacity={0.85}
                  >
                    <View
                      style={[
                        styles.empresaItemIconBox,
                        { backgroundColor: isSelected ? tokens.primario : tokens.superficieSuave },
                      ]}
                    >
                      <Building2 size={20} color={isSelected ? tokens.textoSobrePrimario : tokens.primario} />
                    </View>

                    <View style={{ flex: 1, marginHorizontal: 12 }}>
                      <Text
                        style={[
                          styles.empresaNombreText,
                          isSelected && styles.empresaNombreTextSelected,
                          { color: isSelected ? tokens.primario : tokens.texto },
                        ]}
                      >
                        {emp.empresaNombre}
                      </Text>

                      <View style={styles.empresaBadgesRow}>
                        {emp.ruc ? (
                          <View style={[styles.empresaChip, { backgroundColor: tokens.superficieSuave }]}>
                            <Text style={[styles.empresaChipText, { color: tokens.textoSuave }]}>RUC: {emp.ruc}</Text>
                          </View>
                        ) : null}

                        <View style={[styles.empresaChip, { backgroundColor: tokens.primarioSuave }]}>
                          <Text style={[styles.empresaChipText, { color: tokens.primario }]}>
                            {emp.rol || emp.tipoCuenta || 'Usuario'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={[styles.radioCircle, { borderColor: isSelected ? tokens.primario : tokens.bordeFuerte }, isSelected && { backgroundColor: tokens.primario }]}>
                      {isSelected && <View style={[styles.radioInnerDot, { backgroundColor: tokens.textoSobrePrimario }]} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Acciones del Modal */}
            <View style={styles.modalActionsCol}>
              <TouchableOpacity
                style={[
                  styles.modalConfirmBtn,
                  loadingEmpresa && { opacity: 0.7 },
                  { backgroundColor: tokens.primario },
                  Platform.OS === 'web' && {
                    boxShadow: `0 4px 10px ${colorConOpacidad(tokens.primario, 0.22)}`,
                  },
                ]}
                onPress={() => handleConfirmarEmpresa()}
                disabled={loadingEmpresa}
                activeOpacity={0.88}
              >
                {loadingEmpresa ? (
                  <ActivityIndicator size="small" color={tokens.textoSobrePrimario} />
                ) : (
                  <View style={styles.btnContentRow}>
                    <Text style={[styles.modalConfirmBtnText, { color: tokens.textoSobrePrimario }]}>
                      {t('login.modalEmpresaConfirm', 'INGRESAR A ESTA EMPRESA')}
                    </Text>
                    <ArrowRight size={17} color={tokens.textoSobrePrimario} strokeWidth={2.4} style={{ marginLeft: 8 }} />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }]}
                onPress={() => {
                  setModalEmpresaVisible(false);
                }}
                disabled={loadingEmpresa}
                activeOpacity={0.7}
              >
                <Text style={[styles.modalCancelBtnText, { color: tokens.textoSuave }]}>
                  {t('common.cancel', 'Cancelar / Cambiar usuario')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </AppModal>

      {/* Modal integrado para alertas, errores y confirmaciones */}
      <CustomModal
        visible={modalAlerta.visible}
        title={modalAlerta.title}
        message={modalAlerta.message}
        type={modalAlerta.type}
        showCancel={modalAlerta.showCancel}
        confirmText={modalAlerta.confirmText}
        cancelText={modalAlerta.cancelText}
        onConfirm={modalAlerta.onConfirm}
        onClose={cerrarModalAlerta}
      />
    </KeyboardAvoidingView>
  );
}

const crearEstilosLogin = (tokens: TokensTema) => StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: tokens.fondo,
  },
  loginScrollView: {
    flex: 1,
  },
  scrollWrapper: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  scrollCenter: {
    justifyContent: 'center',
  },
  scrollStart: {
    justifyContent: 'flex-start',
    paddingVertical: 16,
  },

  /* ======================================================== */
  /* MARCO DE LIMITE: TARJETA CONTENEDORA FIJA Y DEFINIDA     */
  /* ======================================================== */
  cardFrame: {
    width: '100%',
    backgroundColor: tokens.superficie,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: tokens.borde,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        boxShadow: `0 20px 25px -5px ${tokens.sombraSuave}, 0 8px 10px -6px ${tokens.sombraSuave}`,
      } as any,
      default: {
        elevation: 6,
      },
    }),
  },
  /* Marco en modo escritorio (2 columnas equilibradas) */
  cardFrameDesktop: {
    flexDirection: 'row',
    maxWidth: 980,
    minHeight: 560,
    maxHeight: 660,
  },
  cardFrameDesktopShort: {
    maxHeight: undefined,
  },
  /* Marco en modo tablet y móvil (1 columna con límite proporcional) */
  cardFrameSingle: {
    flexDirection: 'column',
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },

  /* ======================================================== */
  /* HERO COLUMN (ESCRITORIO)                                 */
  /* ======================================================== */
  heroColumn: {
    flex: 1.15,
    minHeight: 580,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBackground: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: tokens.overlay,
  },
  heroContent: {
    flex: 1,
    paddingHorizontal: 36,
    paddingTop: 32,
    paddingBottom: 28,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  heroHeader: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroLogoWrapper: {
    width: '100%',
  },
  heroBadgeWrapper: {
    alignSelf: 'flex-start',
  },
  heroProBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  heroProBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  /* Banner Hero en marco de 1 columna */
  heroBannerCompact: {
    width: '100%',
    height: 110,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBannerContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 14,
    justifyContent: 'center',
    zIndex: 2,
  },
  heroHeaderMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroProBadgeCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },
  heroProBadgeTextCompact: {
    fontFamily: Fonts.bold,
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },

  heroCenter: {
    marginVertical: 16,
  },
  heroTitleWhite: {
    fontFamily: Fonts.bold,
    fontSize: 27,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    lineHeight: 33,
  },
  heroTitleAccent: {
    fontFamily: Fonts.bold,
    fontSize: 27,
    fontWeight: '700',
    color: '#A3E6CD',
    letterSpacing: -0.3,
    lineHeight: 33,
    marginBottom: 8,
  },
  heroDescription: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 19,
    maxWidth: 420,
    marginBottom: 18,
  },

  /* Microtarjetas de beneficios */
  featuresList: {
    gap: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  featureIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: 'rgba(8, 127, 91, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  featureSub: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 1,
  },

  heroFooter: {
    alignSelf: 'flex-start',
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(23, 32, 29, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
  },
  trustBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#E5EAE7',
  },

  /* ======================================================== */
  /* FORM COLUMN                                              */
  /* ======================================================== */
  formColumn: {
    flex: 1,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 40,
    paddingVertical: 36,
    justifyContent: 'center',
  },
  formColumnSingle: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  formColumnCompact: {
    paddingHorizontal: 16,
    paddingVertical: 18,
  },

  /* Selector de idioma en modo escritorio */
  langSelectorRowDesktop: {
    position: 'absolute',
    top: 22,
    right: 24,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langSelectorLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.textoSuave,
  },

  /* Selector de idioma en modo marco simple */
  langSelectorRowMobile: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    zIndex: 100,
  },
  langMobileRight: {
    position: 'relative',
    zIndex: 100,
  },

  langButtonWrapper: {
    position: 'relative',
    zIndex: 100,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
  },
  langButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.texto,
  },
  backdropOutside: {
    ...Platform.select({
      web: {
        position: 'fixed' as any,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
      },
      default: {
        position: 'absolute',
        top: -1000,
        left: -1000,
        right: -1000,
        bottom: -1000,
      },
    }),
    zIndex: 9998,
  },
  langDropdownMenu: {
    position: 'absolute',
    top: 36,
    right: 0,
    backgroundColor: tokens.superficie,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingVertical: 4,
    width: 145,
    ...Platform.select({
      web: {
        boxShadow: `0 8px 20px ${tokens.sombraMedia}`,
      } as any,
      default: {
        elevation: 6,
      },
    }),
    zIndex: 9999,
  },
  langMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  langMenuItemActive: {
    backgroundColor: tokens.primarioSuave,
  },
  langMenuLabel: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: tokens.texto,
    flex: 1,
  },
  langMenuLabelActive: {
    fontFamily: Fonts.semiBold,
    fontWeight: '600',
    color: tokens.primario,
  },

  formInner: {
    width: '100%',
    alignSelf: 'center',
  },
  formTitlesWrapper: {
    marginBottom: 18,
  },
  badgeAcceso: {
    alignSelf: 'flex-start',
    backgroundColor: tokens.primarioSuave,
    borderWidth: 1,
    borderColor: tokens.bordeFuerte,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
    marginBottom: 8,
  },
  badgeAccesoText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    fontWeight: '700',
    color: tokens.primario,
    letterSpacing: 0.5,
  },
  welcomeTitle: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    fontWeight: '700',
    color: tokens.texto,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  welcomeTitleAccent: {
    color: tokens.primario,
  },
  welcomeSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: tokens.textoSuave,
    lineHeight: 18,
  },

  /* Campos de formulario */
  inputGroup: {
    marginBottom: 15,
  },
  fieldLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    fontWeight: '600',
    color: tokens.texto,
    marginBottom: 6,
  },
  labelWithLinkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 4,
  },
  forgotPasswordLink: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    fontWeight: '500',
    color: tokens.primario,
  },
  inputFieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: tokens.campoBorde,
    backgroundColor: tokens.campoFondo,
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  inputFieldBoxFocused: {
    borderColor: tokens.campoBordeFoco,
    backgroundColor: tokens.campoFondo,
    ...Platform.select({
      web: {
        boxShadow: `0 0 0 3px ${colorConOpacidad(tokens.anilloFoco, 0.18)}`,
      } as any,
    }),
  },
  inputFieldBoxError: {
    borderColor: tokens.error,
    backgroundColor: tokens.errorSuave,
  },
  inputIconLeft: {
    paddingLeft: 12,
    paddingRight: 8,
    backgroundColor: 'transparent',
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: tokens.texto,
    backgroundColor: tokens.campoFondo,
    paddingHorizontal: 4,
    ...Platform.select({
      web: {
        outlineStyle: 'none' as any,
      },
    }),
  },
  eyeIconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: tokens.error,
    marginTop: 4,
    marginLeft: 2,
  },

  /* Casilla Recordarme */
  rememberMeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  checkboxBox: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: tokens.bordeFuerte,
    backgroundColor: tokens.campoFondo,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: tokens.primario,
    borderColor: tokens.primario,
  },
  rememberMeLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.textoSuave,
  },

  /* ======================================================== */
  /* BOTONES DE ACCION (INGRESAR + LIMPIAR)                   */
  /* ======================================================== */
  actionButtonsRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  actionButtonsColMobile: {
    flexDirection: 'column',
    gap: 10,
    marginBottom: 16,
    width: '100%',
  },
  primaryButton: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    backgroundColor: tokens.primario,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      web: {
        boxShadow: `0 4px 10px ${colorConOpacidad(tokens.primario, 0.22)}`,
      } as any,
      default: {
        elevation: 2,
      },
    }),
  },
  primaryButtonFlex: {
    flex: 1.4,
    width: 'auto',
  },
  secondaryButton: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1.5,
    borderColor: tokens.borde,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  secondaryButtonFlex: {
    flex: 1,
    width: 'auto',
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontFamily: Fonts.bold,
    color: tokens.textoSobrePrimario,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  btnArrowIcon: {
    marginLeft: 6,
  },
  secondaryButtonText: {
    fontFamily: Fonts.medium,
    color: tokens.textoSuave,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },

  /* Divisor estetico */
  dividerLine: {
    height: 1,
    width: '100%',
    backgroundColor: tokens.borde,
    marginBottom: 16,
  },

  /* Pie de Registro */
  formFooterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 2,
  },
  noAccountText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: tokens.textoSuave,
  },
  registerLinkText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    fontWeight: '700',
    color: tokens.primario,
  },

  /* ======================================================== */
  /* COMPONENTE: LOGO GEOVENTAS                               */
  /* ======================================================== */
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    width: '100%',
    flexWrap: 'nowrap',
  },
  logoPin: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  logoPinLight: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  logoTextCol: {
    justifyContent: 'center',
    flexShrink: 0,
  },
  logoBrandName: {
    fontFamily: Fonts.bold,
    fontSize: 28,
    fontWeight: '700',
    color: tokens.texto,
    letterSpacing: -0.4,
    lineHeight: 34,
    flexWrap: 'nowrap',
  },
  logoBrandNameLight: {
    color: '#FFFFFF',
  },
  logoAccentDark: {
    color: tokens.primario,
  },
  logoAccentLight: {
    color: tokens.acento,
  },
  logoTagline: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    fontWeight: '500',
    color: tokens.textoSuave,
    marginTop: 3,
  },
  logoTaglineLight: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: tokens.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBackdropTouch: {
    ...StyleSheet.absoluteFill,
  },
  modalCardContainer: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '90%',
    backgroundColor: tokens.superficieElevada,
    borderRadius: 20,
    padding: 24,
    shadowColor: tokens.sombraLogo || '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
    ...Platform.select({
      web: {
        boxShadow: `0 20px 45px ${tokens.sombraMedia}`,
      },
    }),
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: tokens.superficieSuave,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: tokens.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitleText: {
    fontSize: 18,
    fontWeight: '700',
    color: tokens.texto,
    fontFamily: Fonts.bold,
    lineHeight: 22,
  },
  modalSubtitleText: {
    fontSize: 13,
    color: tokens.textoSuave,
    marginTop: 4,
    lineHeight: 18,
  },
  modalListScroll: {
    maxHeight: 280,
    marginVertical: 8,
  },
  empresaCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: tokens.borde,
    backgroundColor: tokens.superficieSuave,
    marginBottom: 10,
  },
  empresaItemIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: tokens.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empresaNombreText: {
    fontSize: 14,
    fontWeight: '600',
    color: tokens.texto,
    lineHeight: 18,
  },
  empresaNombreTextSelected: {
    fontWeight: '700',
  },
  empresaBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  empresaChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: tokens.superficieSuave,
  },
  empresaChipText: {
    fontSize: 11,
    fontWeight: '500',
    color: tokens.textoSuave,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: tokens.bordeFuerte,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  modalActionsCol: {
    marginTop: 18,
  },
  modalConfirmBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmBtnText: {
    color: tokens.textoSobrePrimario,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  modalCancelBtnText: {
    color: tokens.textoSuave,
    fontSize: 12,
    fontWeight: '500',
  },
});