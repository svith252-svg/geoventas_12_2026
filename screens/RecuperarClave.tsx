import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import {
  Mail,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Home,
  RefreshCw,
  AtSign,
  Copy,
  Check,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { BotonVolver } from '../components/ui';
import { api } from '../services/api';
import FlagIcon from '../components/FlagIcon';
import { useTheme } from '../services/themeService';

interface RecuperarClaveProps {
  onBack?: () => void;
  onNavigate?: (screen: string, params?: any) => void;
  routeParams?: any;
}

export default function RecuperarClave({ onBack, onNavigate }: RecuperarClaveProps) {
  const { t, i18n } = useTranslation();
  const { tokens } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  // Estados de navegación interna del flujo
  const [paso, setPaso] = useState<1 | 2 | 3>(1); // 1: Solicitar código, 2: Ingresar código y nueva clave/correo, 3: Éxito

  // Campos de formulario
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [nuevaClave, setNuevaClave] = useState('');
  const [confirmarClave, setConfirmarClave] = useState('');
  const [cambiarEmailActivo, setCambiarEmailActivo] = useState(false);
  const [nuevoEmail, setNuevoEmail] = useState('');

  // Temporizador para el botón de reenvío de código (cooldown de 30s)
  const [segundosReenvio, setSegundosReenvio] = useState(0);

  // Visibilidad de contraseñas
  const [mostrarNuevaClave, setMostrarNuevaClave] = useState(false);
  const [mostrarConfirmarClave, setMostrarConfirmarClave] = useState(false);

  // Estados de UI
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Temporizador para el botón de reenvío de código (cooldown de 30s)
  useEffect(() => {
    let timer: any;
    if (segundosReenvio > 0) {
      timer = setInterval(() => {
        setSegundosReenvio((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [segundosReenvio]);

  // Foco en inputs
  const [emailFocused, setEmailFocused] = useState(false);
  const [codigoFocused, setCodigoFocused] = useState(false);
  const [nuevaClaveFocused, setNuevaClaveFocused] = useState(false);
  const [confirmarClaveFocused, setConfirmarClaveFocused] = useState(false);
  const [nuevoEmailFocused, setNuevoEmailFocused] = useState(false);

  const [showLangPicker, setShowLangPicker] = useState(false);
  const [, setLangTick] = useState(0);

  useEffect(() => {
    const onLangChange = () => setLangTick((v) => v + 1);
    i18n.on('languageChanged', onLangChange);
    return () => {
      i18n.off('languageChanged', onLangChange);
    };
  }, [i18n]);

  const toggleLanguage = () => {
    const current = (i18n.language || 'es').slice(0, 2).toLowerCase();
    const nextLang = current === 'es' ? 'en' : current === 'en' ? 'pt' : 'es';
    i18n.changeLanguage(nextLang);
  };

  const selectLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
    setShowLangPicker(false);
  };

  const currentLang = (i18n.language || 'es').slice(0, 2).toLowerCase();

  const getLanguageLabel = () => {
    switch (currentLang) {
      case 'en': return 'English';
      case 'pt': return 'Português';
      default: return 'Español';
    }
  };

  // PASO 1: Enviar solicitud de código al correo
  const handleSolicitarCodigo = async () => {
    setErrorMsg('');
    const correoLimpio = email.trim();

    if (!correoLimpio) {
      setErrorMsg(t('login.errorRequiredEmail', 'El correo electrónico es obligatorio.'));
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      setErrorMsg(t('login.errorInvalidEmail', 'Ingresa un correo electrónico válido.'));
      return;
    }

    setCargando(true);
    try {
      const res = await api.solicitarRecuperacionClave(correoLimpio);
      if (res && res.success) {
        setSegundosReenvio(30);
        setCodigo('');
        setPaso(2);
      } else {
        setErrorMsg(res?.message || t('recuperar.errCodeGenerate', 'No se pudo generar el código. Verifica que el correo esté registrado.'));
      }
    } catch (err: any) {
      setErrorMsg(t('recuperar.errServerConnection', 'Error de conexión con el servidor.'));
    } finally {
      setCargando(false);
    }
  };

  // PASO 2: Confirmar código y actualizar clave / correo
  const handleActualizarCredenciales = async () => {
    setErrorMsg('');

    if (!codigo.trim()) {
      setErrorMsg(t('recuperar.errCodeRequired', 'Por favor, ingresa el código de 6 dígitos que llegó a tu correo.'));
      return;
    }

    if (codigo.trim().length !== 6) {
      setErrorMsg(t('recuperar.errCodeLength', 'El código de verificación debe tener 6 dígitos.'));
      return;
    }

    if (!nuevaClave.trim() || nuevaClave.length < 3) {
      setErrorMsg(t('recuperar.errPasswordMinLength', 'La nueva contraseña debe tener al menos 3 caracteres.'));
      return;
    }

    if (nuevaClave !== confirmarClave) {
      setErrorMsg(t('recuperar.errPasswordMismatch', 'Las contraseñas no coinciden. Por favor verifícalas.'));
      return;
    }

    if (cambiarEmailActivo) {
      const nuevoMailLimpio = nuevoEmail.trim();
      if (!nuevoMailLimpio) {
        setErrorMsg(t('recuperar.errNewEmailRequired', 'Ingresa la nueva dirección de correo electrónico.'));
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nuevoMailLimpio)) {
        setErrorMsg(t('recuperar.errNewEmailInvalid', 'El nuevo correo electrónico no tiene un formato válido.'));
        return;
      }
    }

    setCargando(true);
    try {
      const payload: { email: string; codigo: string; nuevaClave: string; nuevoEmail?: string } = {
        email: email.trim(),
        codigo: codigo.trim(),
        nuevaClave: nuevaClave.trim(),
      };

      if (cambiarEmailActivo && nuevoEmail.trim()) {
        payload.nuevoEmail = nuevoEmail.trim();
      }

      const res = await api.cambiarClaveRecuperacion(payload);
      if (res && res.success) {
        setPaso(3);
      } else {
        setErrorMsg(res?.message || t('recuperar.errUpdateFailed', 'Error al actualizar las credenciales.'));
      }
    } catch (err: any) {
      setErrorMsg(t('recuperar.errServerConnection', 'Error de conexión con el servidor.'));
    } finally {
      setCargando(false);
    }
  };

  const handleVolverLogin = () => {
    if (onBack) {
      onBack();
    } else if (onNavigate) {
      onNavigate('Login');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.mainContainer, { backgroundColor: tokens.fondo }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollWrapper}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, !isDesktop && styles.cardMobile, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
          
          {/* Barra superior con selector de idioma y retorno */}
          <View style={styles.topBar}>
            <BotonVolver onPress={handleVolverLogin} />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, position: 'relative', zIndex: 100 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: tokens.textoSuave }}>
                {t('login.languageLabel', 'Idioma:')}
              </Text>
              <View style={{ position: 'relative' }}>
                <TouchableOpacity
                  style={styles.langPill}
                  onPress={() => setShowLangPicker(!showLangPicker)}
                  activeOpacity={0.8}
                >
                  <FlagIcon code={currentLang} width={18} height={12} />
                  <Text style={styles.langPillText}>{getLanguageLabel()}</Text>
                </TouchableOpacity>

                {showLangPicker && (
                  <View style={styles.langDropdownMenu}>
                    <TouchableOpacity
                      style={[styles.langMenuItem, currentLang === 'es' && styles.langMenuItemActive]}
                      onPress={() => selectLanguage('es')}
                    >
                      <FlagIcon code="es" width={20} height={14} />
                      <Text style={[styles.langMenuLabel, currentLang === 'es' && styles.langMenuLabelActive]}>Español</Text>
                      {currentLang === 'es' && <Check size={14} color={tokens.primario} />}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.langMenuItem, currentLang === 'en' && styles.langMenuItemActive]}
                      onPress={() => selectLanguage('en')}
                    >
                      <FlagIcon code="en" width={20} height={14} />
                      <Text style={[styles.langMenuLabel, currentLang === 'en' && styles.langMenuLabelActive]}>English</Text>
                      {currentLang === 'en' && <Check size={14} color={tokens.primario} />}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.langMenuItem, currentLang === 'pt' && styles.langMenuItemActive]}
                      onPress={() => selectLanguage('pt')}
                    >
                      <FlagIcon code="pt" width={20} height={14} />
                      <Text style={[styles.langMenuLabel, currentLang === 'pt' && styles.langMenuLabelActive]}>Português</Text>
                      {currentLang === 'pt' && <Check size={14} color={tokens.primario} />}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Logotipo GeoVentas */}
          <View style={styles.logoRow}>
            <View style={[styles.logoPin, { backgroundColor: 'transparent', overflow: 'hidden' }]}>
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
            <View>
              <Text style={[styles.logoBrandName, { color: tokens.texto }]}>
                Geo<Text style={[styles.logoAccent, { color: tokens.primario }]}>Ventas</Text>
              </Text>
              <Text style={[styles.logoTagline, { color: tokens.textoSuave }]}>
                {t('hero.tagline', 'Terrenos que construyen historias')}
              </Text>
            </View>
          </View>

          {/* ======================================================== */}
          {/* PASO 1: SOLICITAR CÓDIGO AL CORREO                       */}
          {/* ======================================================== */}
          {paso === 1 && (
            <View style={styles.stepContainer}>
              <View style={styles.headerBlock}>
                <View style={styles.iconCircle}>
                  <Mail size={26} color={tokens.primario} />
                </View>
                <Text style={[styles.title, { color: tokens.texto }]}>{t('recuperar.title', 'Recuperar Clave')}</Text>
                <Text style={[styles.subtitle, { color: tokens.textoSuave }]}>
                  {t(
                    'recuperar.subtitle',
                    'Ingresa tu correo registrado para recibir un código de verificación y restablecer tu contraseña o cambiar tu correo.'
                  )}
                </Text>
              </View>

              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>{errorMsg}</Text>
                </View>
              ) : null}

              {/* Campo Correo Registrado */}
              <View style={styles.inputGroup}>
                <Text style={[styles.fieldLabel, { color: tokens.texto }]}>
                  {t('recuperar.emailLabel', 'Correo Electrónico Registrado')}
                </Text>
                <View style={[styles.inputBox, { backgroundColor: tokens.campoFondo, borderColor: emailFocused ? tokens.campoBordeFoco : tokens.campoBorde }]}>
                  <Mail size={18} color={emailFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.textInput, { color: tokens.texto }]}
                    placeholder={t('recuperar.emailPlaceholder', 'correo@ejemplo.com')}
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (errorMsg) setErrorMsg('');
                    }}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleSolicitarCodigo}
                  />
                </View>
              </View>

              {/* Botón Enviar Código */}
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: tokens.primario }, cargando && styles.buttonDisabled]}
                onPress={handleSolicitarCodigo}
                disabled={cargando}
                activeOpacity={0.85}
              >
                {cargando ? (
                  <ActivityIndicator color={tokens.textoSobrePrimario} size="small" />
                ) : (
                  <>
                    <Text style={[styles.primaryButtonText, { color: tokens.textoSobrePrimario }]}>
                      {t('recuperar.btnEnviarCodigo', 'Enviar Código de Verificación')}
                    </Text>
                    <ArrowRight size={18} color={tokens.textoSobrePrimario} style={styles.buttonIconRight} />
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryButton, { backgroundColor: tokens.superficieSuave, borderColor: tokens.borde }]}
                onPress={handleVolverLogin}
                activeOpacity={0.7}
              >
                <Text style={[styles.secondaryButtonText, { color: tokens.primario }]}>
                  {t('recuperar.btnVolverLogin', 'Volver a Iniciar Sesión')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ======================================================== */}
          {/* PASO 2: INGRESAR CÓDIGO Y NUEVA CLAVE / CORREO           */}
          {/* ======================================================== */}
          {paso === 2 && (
            <View style={styles.stepContainer}>
              <View style={styles.headerBlock}>
                <View style={[styles.iconCircle, { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde }]}>
                  <ShieldCheck size={26} color={tokens.primario} />
                </View>
                <Text style={[styles.title, { color: tokens.texto }]}>{t('recuperar.step2Title', 'Verificar y Actualizar')}</Text>
                <Text style={[styles.subtitle, { color: tokens.textoSuave }]}>
                  {t('recuperar.step2Subtitle', 'Hemos enviado un código de seguridad de 6 dígitos a tu correo')}{' '}
                  <Text style={[styles.emailHighlight, { color: tokens.primario }]}>{email}</Text>.
                </Text>
              </View>

              {/* Tarjeta informativa de correo enviado */}
              <View style={[styles.emailNoticeCard, { backgroundColor: tokens.primarioSuave, borderColor: tokens.borde }]}>
                <View style={[styles.emailNoticeIconCircle, { backgroundColor: tokens.superficie, borderColor: tokens.borde }]}>
                  <Mail size={22} color={tokens.primario} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.emailNoticeTitle, { color: tokens.primario }]}>
                    {t('recuperar.checkEmailTitle', 'Revisa tu Correo Electrónico')}
                  </Text>
                  <Text style={[styles.emailNoticeText, { color: tokens.texto }]}>
                    {t('recuperar.checkEmailText', 'Enviamos un código de seguridad de 6 dígitos a')}{' '}
                    <Text style={[styles.emailHighlight, { color: tokens.primario }]}>{email}</Text>.{' '}
                    {t('recuperar.checkEmailTextSuffix', 'Ingrésalo a continuación para continuar con el cambio de contraseña.')}
                  </Text>
                </View>
              </View>

              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>{errorMsg}</Text>
                </View>
              ) : null}

              {/* Campo Código con botón de Reenviar código integrado */}
              <View style={styles.inputGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: tokens.texto }]}>
                    {t('recuperar.codigoLabel', 'Código de Verificación (6 dígitos)')}
                  </Text>

                  {/* Botón Reenviar Código */}
                  <TouchableOpacity
                    style={[
                      styles.resendCodeButtonInline,
                      (segundosReenvio > 0 || cargando) && styles.buttonDisabled,
                    ]}
                    onPress={handleSolicitarCodigo}
                    disabled={segundosReenvio > 0 || cargando}
                    activeOpacity={0.7}
                  >
                    <RefreshCw
                      size={13}
                      color={tokens.primario}
                      style={segundosReenvio > 0 ? { opacity: 0.5 } : undefined}
                    />
                    <Text
                      style={[
                        styles.resendCodeButtonInlineText,
                        { color: segundosReenvio > 0 ? tokens.textoDeshabilitado : tokens.primario },
                      ]}
                    >
                      {segundosReenvio > 0
                        ? t('recuperar.resendIn', 'Reenviar en {{seconds}}s', { seconds: segundosReenvio })
                        : t('recuperar.btnReenviarCodigo', 'Reenviar código')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.inputBox, { backgroundColor: tokens.campoFondo, borderColor: codigoFocused ? tokens.campoBordeFoco : tokens.campoBorde }]}>
                  <KeyRound size={18} color={codigoFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.textInput, { color: tokens.texto, letterSpacing: 4, fontWeight: '700', fontSize: 16 }]}
                    placeholder={t('recuperar.codigoPlaceholder', 'Ingresa los 6 dígitos')}
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={codigo}
                    onChangeText={(val) => {
                      setCodigo(val.replace(/\D/g, '').slice(0, 6));
                      if (errorMsg) setErrorMsg('');
                    }}
                    onFocus={() => setCodigoFocused(true)}
                    onBlur={() => setCodigoFocused(false)}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Campo Nueva Contraseña */}
              <View style={styles.inputGroup}>
                <Text style={[styles.fieldLabel, { color: tokens.texto }]}>
                  {t('recuperar.nuevaClaveLabel', 'Nueva Contraseña')}
                </Text>
                <View style={[styles.inputBox, { backgroundColor: tokens.campoFondo, borderColor: nuevaClaveFocused ? tokens.campoBordeFoco : tokens.campoBorde }]}>
                  <Lock size={18} color={nuevaClaveFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.textInput, { color: tokens.texto }]}
                    placeholder={t('recuperar.nuevaClavePlaceholder', 'Mínimo 3 caracteres')}
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={nuevaClave}
                    onChangeText={(val) => {
                      setNuevaClave(val);
                      if (errorMsg) setErrorMsg('');
                    }}
                    onFocus={() => setNuevaClaveFocused(true)}
                    onBlur={() => setNuevaClaveFocused(false)}
                    secureTextEntry={!mostrarNuevaClave}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setMostrarNuevaClave(!mostrarNuevaClave)}
                    style={styles.eyeButton}
                  >
                    {mostrarNuevaClave ? (
                      <EyeOff size={18} color={tokens.textoSuave} />
                    ) : (
                      <Eye size={18} color={tokens.textoSuave} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Campo Confirmar Contraseña */}
              <View style={styles.inputGroup}>
                <Text style={[styles.fieldLabel, { color: tokens.texto }]}>
                  {t('recuperar.confirmarClaveLabel', 'Confirmar Nueva Contraseña')}
                </Text>
                <View style={[styles.inputBox, { backgroundColor: tokens.campoFondo, borderColor: confirmarClaveFocused ? tokens.campoBordeFoco : tokens.campoBorde }]}>
                  <Lock size={18} color={confirmarClaveFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.textInput, { color: tokens.texto }]}
                    placeholder={t('recuperar.confirmarClavePlaceholder', 'Repite la nueva contraseña')}
                    placeholderTextColor={tokens.campoPlaceholder}
                    value={confirmarClave}
                    onChangeText={(val) => {
                      setConfirmarClave(val);
                      if (errorMsg) setErrorMsg('');
                    }}
                    onFocus={() => setConfirmarClaveFocused(true)}
                    onBlur={() => setConfirmarClaveFocused(false)}
                    secureTextEntry={!mostrarConfirmarClave}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    onPress={() => setMostrarConfirmarClave(!mostrarConfirmarClave)}
                    style={styles.eyeButton}
                  >
                    {mostrarConfirmarClave ? (
                      <EyeOff size={18} color={tokens.textoSuave} />
                    ) : (
                      <Eye size={18} color={tokens.textoSuave} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Opción para cambiar también el correo electrónico */}
              <TouchableOpacity
                style={styles.toggleRow}
                onPress={() => setCambiarEmailActivo(!cambiarEmailActivo)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkboxBox, { borderColor: tokens.bordeFuerte }, cambiarEmailActivo && { backgroundColor: tokens.primario, borderColor: tokens.primario }]}>
                  {cambiarEmailActivo ? <CheckCircle2 size={16} color={tokens.textoSobrePrimario} /> : null}
                </View>
                <Text style={[styles.toggleText, { color: tokens.texto }]}>
                  {t('recuperar.cambiarEmailCheck', 'Deseo actualizar mi correo electrónico')}
                </Text>
              </TouchableOpacity>

              {cambiarEmailActivo && (
                <View style={[styles.inputGroup, styles.animatedInputContainer]}>
                  <Text style={[styles.fieldLabel, { color: tokens.texto }]}>
                    {t('recuperar.nuevoEmailLabel', 'Nuevo Correo Electrónico')}
                  </Text>
                  <View style={[styles.inputBox, { backgroundColor: tokens.campoFondo, borderColor: nuevoEmailFocused ? tokens.campoBordeFoco : tokens.campoBorde }]}>
                    <AtSign size={18} color={nuevoEmailFocused ? tokens.primario : tokens.campoPlaceholder} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.textInput, { color: tokens.texto }]}
                      placeholder={t('recuperar.nuevoEmailPlaceholder', 'nuevo_correo@ejemplo.com')}
                      placeholderTextColor={tokens.campoPlaceholder}
                      value={nuevoEmail}
                      onChangeText={(val) => {
                        setNuevoEmail(val);
                        if (errorMsg) setErrorMsg('');
                      }}
                      onFocus={() => setNuevoEmailFocused(true)}
                      onBlur={() => setNuevoEmailFocused(false)}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                </View>
              )}

              {/* Botón Actualizar */}
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: tokens.primario }, cargando && styles.buttonDisabled]}
                onPress={handleActualizarCredenciales}
                disabled={cargando}
                activeOpacity={0.85}
              >
                {cargando ? (
                  <ActivityIndicator color={tokens.textoSobrePrimario} size="small" />
                ) : (
                  <>
                    <Text style={[styles.primaryButtonText, { color: tokens.textoSobrePrimario }]}>
                      {t('recuperar.btnActualizar', 'Actualizar Credenciales')}
                    </Text>
                    <ArrowRight size={18} color={tokens.textoSobrePrimario} style={styles.buttonIconRight} />
                  </>
                )}
              </TouchableOpacity>

              {/* Opciones adicionales: Volver */}
              <View style={styles.footerOptionsRow}>
                <TouchableOpacity
                  onPress={() => setPaso(1)}
                  style={styles.backStepButton}
                >
                  <Text style={[styles.backStepText, { color: tokens.primario }]}>
                    {t('recuperar.btnUsarOtroCorreo', '← Usar otro correo electrónico')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ======================================================== */}
          {/* PASO 3: ÉXITO                                             */}
          {/* ======================================================== */}
          {paso === 3 && (
            <View style={styles.successContainer}>
              <View style={styles.successIconCircle}>
                <CheckCircle2 size={46} color={tokens.exito} />
              </View>

              <Text style={[styles.successTitle, { color: tokens.texto }]}>
                {t('recuperar.successTitle', '¡Credenciales Actualizadas!')}
              </Text>
              <Text style={[styles.successSubtitle, { color: tokens.textoSuave }]}>
                {t(
                  'recuperar.successMsg',
                  '¡Tus credenciales han sido actualizadas con éxito! Ya puedes acceder al sistema con tu nueva contraseña.'
                )}
              </Text>

              {cambiarEmailActivo && nuevoEmail.trim() ? (
                <View style={styles.updatedEmailBadge}>
                  <Text style={styles.updatedEmailLabel}>
                    {t('recuperar.updatedEmailLabel', 'Tu nuevo correo de acceso es:')}
                  </Text>
                  <Text style={styles.updatedEmailValue}>{nuevoEmail.trim()}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: tokens.primario }]}
                onPress={handleVolverLogin}
                activeOpacity={0.85}
              >
                <Text style={[styles.primaryButtonText, { color: tokens.textoSobrePrimario }]}>
                  {t('recuperar.btnIniciarSesionAhora', 'Iniciar Sesión Ahora')}
                </Text>
                <ArrowRight size={18} color={tokens.textoSobrePrimario} style={styles.buttonIconRight} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollWrapper: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    boxShadow: 'none',
    elevation: 0,
  },
  cardMobile: {
    padding: 20,
    borderRadius: 8,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButtonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#087F5B',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAF9',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E5EAE7',
  },
  langPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#17201D',
  },
  langDropdownMenu: {
    position: 'absolute',
    top: 36,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    paddingVertical: 4,
    width: 145,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
    elevation: 4,
    zIndex: 999,
  },
  langMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  langMenuItemActive: {
    backgroundColor: '#EAF6EF',
  },
  langMenuFlag: {
    fontSize: 14,
  },
  langMenuLabel: {
    fontSize: 12,
    color: '#17201D',
    flex: 1,
  },
  langMenuLabelActive: {
    fontWeight: '600',
    color: '#087F5B',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE7',
  },
  logoPin: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#087F5B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBrandName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17201D',
    letterSpacing: -0.3,
  },
  logoAccent: {
    color: '#087F5B',
  },
  logoTagline: {
    fontSize: 10,
    color: '#52615B',
    fontWeight: '500',
  },
  stepContainer: {
    width: '100%',
  },
  headerBlock: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#EAF6EF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17201D',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#52615B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 400,
  },
  emailHighlight: {
    fontWeight: '600',
    color: '#087F5B',
  },
  emailNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EAF6EF',
    borderColor: '#A3E6CD',
    borderWidth: 1,
    borderRadius: 6,
    padding: 12,
    gap: 10,
    marginBottom: 16,
  },
  emailNoticeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A3E6CD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailNoticeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#087F5B',
    marginBottom: 2,
  },
  emailNoticeText: {
    fontSize: 11,
    color: '#17201D',
    lineHeight: 16,
  },
  errorBanner: {
    backgroundColor: '#FEF3F2',
    borderLeftWidth: 3,
    borderLeftColor: '#B42318',
    borderRadius: 4,
    padding: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 14,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#17201D',
  },
  resendCodeButtonInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  resendCodeButtonInlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#087F5B',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAE7',
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 40,
  },
  inputBoxFocused: {
    borderColor: '#087F5B',
    backgroundColor: '#FFFFFF',
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: '#17201D',
    paddingVertical: 0,
    outlineWidth: 0 as any,
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 10,
    gap: 8,
  },
  checkboxBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#087F5B',
    borderColor: '#087F5B',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#17201D',
  },
  animatedInputContainer: {
    backgroundColor: '#F8FAF9',
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    marginBottom: 14,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#087F5B',
    height: 42,
    borderRadius: 6,
    marginTop: 6,
    boxShadow: 'none',
    elevation: 0,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  buttonIconRight: {
    marginLeft: 6,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#52615B',
  },
  footerOptionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5EAE7',
  },
  resendCodeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  resendCodeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#087F5B',
  },
  backStepButton: {
    paddingVertical: 6,
  },
  backStepText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#52615B',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EAF6EF',
    borderWidth: 1,
    borderColor: '#A3E6CD',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#17201D',
    textAlign: 'center',
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 13,
    color: '#52615B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    maxWidth: 360,
  },
  updatedEmailBadge: {
    backgroundColor: '#F8FAF9',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    padding: 10,
    alignItems: 'center',
    marginBottom: 18,
    width: '100%',
  },
  updatedEmailLabel: {
    fontSize: 11,
    color: '#52615B',
    marginBottom: 2,
  },
  updatedEmailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#17201D',
  },
});
