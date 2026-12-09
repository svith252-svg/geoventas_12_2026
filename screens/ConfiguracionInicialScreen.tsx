import AppModal from '../components/ui/AppModal';
import { VentanaModal } from '../components/ui/VentanaModal';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import {
  Building2,
  Users,
  MapPin,
  CheckCircle2,
  ChevronLeft,
  Plus,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Check,
  Compass,
  Globe,
  X,
} from 'lucide-react-native';
import { api } from '../services/api';
import { Select } from '../components/ui';
import { Empresa, Usuario, Departamento, DepartamentoCatalogoOficial, Provincia, Distrito, Ciudad } from '../types';
import { SCREENS } from '../constants/Screens';
import { getUserSession } from '../services/sessionStorage';

export interface ConfiguracionInicialScreenProps {
  user?: any;
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

export default function ConfiguracionInicialScreen({
  user: propUser,
  onBack,
  onNavigate,
}: ConfiguracionInicialScreenProps) {
  const sessionUser = propUser || getUserSession() || {};
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const { width } = useWindowDimensions();
  const esAncho = width >= 900;
  const [pasoActual, setPasoActual] = useState<1 | 2 | 3>(1);

  // UI: modal de usuarios (móvil)
  const [usuariosModal, setUsuariosModal] = useState<boolean>(false);

  // ==========================================
  // ESTADO PASO 1: EMPRESA
  // ==========================================
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState<Empresa | null>(null);
  const [loadingEmpresas, setLoadingEmpresas] = useState<boolean>(true);
  const [guardandoEmpresa, setGuardandoEmpresa] = useState<boolean>(false);

  // Formulario Empresa
  const [ruc, setRuc] = useState<string>('');
  const [razonSocial, setRazonSocial] = useState<string>('');
  const [direccion, setDireccion] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [emailEmpresa, setEmailEmpresa] = useState<string>('');
  const [modoCrearEmpresa, setModoCrearEmpresa] = useState<boolean>(true);

  // ==========================================
  // ESTADO PASO 2: USUARIOS
  // ==========================================
  const [usuariosEmpresa, setUsuariosEmpresa] = useState<Usuario[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState<boolean>(false);
  const [guardandoUsuario, setGuardandoUsuario] = useState<boolean>(false);

  // Formulario Usuario
  const [userNombres, setUserNombres] = useState<string>('');
  const [userApellidos, setUserApellidos] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userCelular, setUserCelular] = useState<string>('');
  const [userPerfil, setUserPerfil] = useState<string>('Administrador');
  const [userClave, setUserClave] = useState<string>('');

  // ==========================================
  // ESTADO PASO 3: MANTENIMIENTO TABLAS GEOGRÁFICAS
  // ==========================================
  const [tabGeografica, setTabGeografica] = useState<'departamentos' | 'provincias' | 'distritos' | 'ciudades'>('departamentos');
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [catalogoDepartamentos, setCatalogoDepartamentos] = useState<DepartamentoCatalogoOficial[]>([]);
  const [provincias, setProvincias] = useState<Provincia[]>([]);
  const [distritos, setDistritos] = useState<Distrito[]>([]);
  const [ciudades, setCiudades] = useState<Ciudad[]>([]);
  const [loadingGeografia, setLoadingGeografia] = useState<boolean>(false);
  const [guardandoGeo, setGuardandoGeo] = useState<boolean>(false);
  const [departamentoModalVisible, setDepartamentoModalVisible] = useState(false);

  // Formulario Provincias / Distritos / Ciudades
  const [codigoDepartamentoSeleccionado, setCodigoDepartamentoSeleccionado] = useState<string>('');
  const [departamentoIdProvincia, setDepartamentoIdProvincia] = useState<number | null>(null);
  const [nombreProvincia, setNombreProvincia] = useState<string>('');
  const [codigoProvincia, setCodigoProvincia] = useState<string>('');
  const [nombreDistrito, setNombreDistrito] = useState<string>('');
  const [codigoDistrito, setCodigoDistrito] = useState<string>('');
  const [provinciaIdParaDistrito, setProvinciaIdParaDistrito] = useState<number | null>(null);
  const [nombreCiudad, setNombreCiudad] = useState<string>('');

  // 1. CARGA INICIAL
  const cargarEmpresas = useCallback(async () => {
    try {
      setLoadingEmpresas(true);
      const res = await api.getEmpresas();
      if (res && res.success && res.data) {
        setEmpresas(res.data);
        if (res.data.length > 0 && !empresaSeleccionada) {
          const emp = res.data[0];
          setEmpresaSeleccionada(emp);
          setRazonSocial(emp.nombre);
          setRuc(emp.ruc || '');
          setDireccion(emp.direccion || '');
          setTelefono(emp.telefono || '');
          setEmailEmpresa(emp.email || '');
          setModoCrearEmpresa(false);
        }
      }
    } catch (err) {
      console.warn('Error al cargar empresas:', err);
    } finally {
      setLoadingEmpresas(false);
    }
  }, [empresaSeleccionada]);

  const cargarUsuarios = useCallback(async (empresaId?: number) => {
    try {
      setLoadingUsuarios(true);
      const res = await api.getUsuarios();
      if (res && res.success && res.data) {
        // Filtrar usuarios de la empresa
        const empId = empresaId || empresaSeleccionada?.id;
        const filtrados = empId
          ? res.data.filter((u: any) => u.empresaId === empId || !u.empresaId)
          : res.data;
        setUsuariosEmpresa(filtrados);
      }
    } catch (err) {
      console.warn('Error al cargar usuarios:', err);
    } finally {
      setLoadingUsuarios(false);
    }
  }, [empresaSeleccionada]);

  const cargarGeografia = useCallback(async () => {
    try {
      setLoadingGeografia(true);
      const [resDept, resProv, resDist, resCiud, resCatalogoDept] = await Promise.all([
        api.getDepartamentos(true),
        api.getProvincias(true),
        api.getDistritos(),
        api.getCiudades(),
        api.getCatalogoOficialDepartamentos(),
      ]);
      if (resDept?.success && resDept.data) {
        setDepartamentos(resDept.data);
        if (!departamentoIdProvincia && resDept.data.length > 0) {
          setDepartamentoIdProvincia(resDept.data[0].id);
        }
        if (resCatalogoDept?.success && Array.isArray(resCatalogoDept.data)) {
          setCatalogoDepartamentos(resCatalogoDept.data);
        } else {
          setCatalogoDepartamentos([]);
          console.warn('No se pudo cargar el catálogo oficial de departamentos:', resCatalogoDept?.message);
        }
      }
      if (resProv?.success && resProv.data) setProvincias(resProv.data);
      if (resDist?.success && resDist.data) setDistritos(resDist.data);
      if (resCiud?.success && resCiud.data) setCiudades(resCiud.data);

      if (resProv?.data && resProv.data.length > 0 && !provinciaIdParaDistrito) {
        setProvinciaIdParaDistrito(resProv.data[0].id);
      }
    } catch (err) {
      console.warn('Error al cargar datos geográficos:', err);
    } finally {
      setLoadingGeografia(false);
    }
  }, [provinciaIdParaDistrito, departamentoIdProvincia]);

  useEffect(() => {
    void cargarEmpresas();
    void cargarGeografia();
  }, [cargarEmpresas, cargarGeografia]);

  useEffect(() => {
    if (empresaSeleccionada) {
      void cargarUsuarios(empresaSeleccionada.id);
    }
  }, [empresaSeleccionada, cargarUsuarios]);

  // ==========================================
  // MANEJADORES PASO 1: EMPRESA
  // ==========================================
  const handleGuardarEmpresa = async () => {
    if (!razonSocial.trim()) {
      VentanaModal.alerta('Campo Requerido', 'Debe ingresar el Nombre o Razón Social de la empresa.');
      return;
    }
    if (!ruc.trim() || ruc.trim().length !== 11) {
      VentanaModal.alerta('RUC Inválido', 'El RUC debe tener exactamente 11 dígitos numéricos.');
      return;
    }

    try {
      setGuardandoEmpresa(true);
      const datos = {
        nombre: razonSocial.trim(),
        ruc: ruc.trim(),
        direccion: direccion.trim() || 'Av. Principal 123',
        telefono: telefono.trim() || '999888777',
        email: emailEmpresa.trim() || 'contacto@empresa.com',
      };

      let empResult: Empresa | null = null;
      if (empresaSeleccionada && !modoCrearEmpresa) {
        const res = await api.actualizarEmpresa(empresaSeleccionada.id, datos);
        if (res.success && res.data) empResult = res.data;
      } else {
        const res = await api.crearEmpresa(datos);
        if (res.success && res.data) empResult = res.data;
      }

      if (empResult) {
        setEmpresaSeleccionada(empResult);
        await cargarEmpresas();
        setPasoActual(2);
      } else {
        VentanaModal.alerta('Error', 'No se pudo guardar la información de la empresa.');
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al guardar la empresa.');
    } finally {
      setGuardandoEmpresa(false);
    }
  };

  // ==========================================
  // MANEJADORES PASO 2: USUARIOS
  // ==========================================
  const handleRegistrarUsuario = async () => {
    if (!userNombres.trim() || !userApellidos.trim()) {
      VentanaModal.alerta('Campos Requeridos', 'Ingrese los nombres y apellidos del usuario.');
      return;
    }
    if (!userEmail.trim() || !userEmail.includes('@')) {
      VentanaModal.alerta('Correo Inválido', 'Ingrese un correo electrónico válido.');
      return;
    }
    if (!userClave.trim() || userClave.trim().length < 8) {
      VentanaModal.alerta('Contraseña Corta', 'La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      setGuardandoUsuario(true);
      const res = await api.crearUsuario({
        nombres: userNombres.trim(),
        apellidos: userApellidos.trim(),
        correo: userEmail.trim().toLowerCase(),
        celular: userCelular.trim() || undefined,
        clave: userClave.trim(),
        perfil: userPerfil,
        empresaId: empresaSeleccionada?.id || 1,
      });

      if (res.success) {
        // Limpiar formulario y recargar
        setUserNombres('');
        setUserApellidos('');
        setUserEmail('');
        setUserCelular('');
        await cargarUsuarios(empresaSeleccionada?.id);
        VentanaModal.alerta('Usuario Registrado', `Se creó el usuario asignado a ${empresaSeleccionada?.nombre || 'la empresa'}.`);
      } else {
        VentanaModal.alerta('Error', res.message || 'No se pudo registrar el usuario.');
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al registrar el usuario.');
    } finally {
      setGuardandoUsuario(false);
    }
  };

  // ==========================================
  // MANEJADORES PASO 3: TABLAS GEOGRÁFICAS
  // ==========================================
  const handleCrearDepartamento = async () => {
    const departamentoOficial = catalogoDepartamentos.find(
      (departamento) => departamento.codigo === codigoDepartamentoSeleccionado
    );
    if (!departamentoOficial) {
      VentanaModal.alerta('Selección requerida', 'Selecciona un departamento del catálogo oficial del INEI.');
      return;
    }

    try {
      setGuardandoGeo(true);
      const res = await api.crearDepartamento({ nombre: departamentoOficial.nombre, activo: true });
      if (!res.success || !res.data) {
        VentanaModal.alerta('Error', res.message || 'No se pudo registrar el departamento.');
        return;
      }

      setDepartamentos((actuales) => [...actuales, res.data!]);
      setDepartamentoIdProvincia(res.data.id);
      setCodigoDepartamentoSeleccionado('');
      setTabGeografica('provincias');
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al registrar el departamento.');
    } finally {
      setGuardandoGeo(false);
    }
  };

  const handleCrearProvincia = async () => {
    if (!nombreProvincia.trim()) return;
    if (!departamentoIdProvincia) {
      VentanaModal.alerta('Departamento requerido', 'Registra o selecciona un departamento antes de crear la provincia.');
      setTabGeografica('departamentos');
      return;
    }
    try {
      setGuardandoGeo(true);
      const empId = empresaSeleccionada?.id || 1;
      const empNom = empresaSeleccionada?.nombre || 'Inmobiliaria Geoventas';
      const res = await api.crearProvincia({
        nombre: nombreProvincia.trim(),
        codigo: codigoProvincia.trim() || undefined,
        departamentoId: departamentoIdProvincia,
        empresaId: empId,
        empresa: empNom,
      });
      if (res.success) {
        setNombreProvincia('');
        setCodigoProvincia('');
        await cargarGeografia();
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al registrar provincia.');
    } finally {
      setGuardandoGeo(false);
    }
  };

  const handleCrearDistrito = async () => {
    if (!nombreDistrito.trim() || !provinciaIdParaDistrito) return;
    try {
      setGuardandoGeo(true);
      const empId = empresaSeleccionada?.id || 1;
      const empNom = empresaSeleccionada?.nombre || 'Inmobiliaria Geoventas';
      const res = await api.crearDistrito({
        nombre: nombreDistrito.trim(),
        provinciaId: provinciaIdParaDistrito,
        codigo: codigoDistrito.trim() || undefined,
        empresaId: empId,
        empresa: empNom,
      });
      if (res.success) {
        setNombreDistrito('');
        setCodigoDistrito('');
        await cargarGeografia();
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al registrar distrito.');
    } finally {
      setGuardandoGeo(false);
    }
  };

  const handleCrearCiudad = async () => {
    if (!nombreCiudad.trim()) return;
    try {
      setGuardandoGeo(true);
      const empId = empresaSeleccionada?.id || 1;
      const empNom = empresaSeleccionada?.nombre || 'Inmobiliaria Geoventas';
      const res = await api.crearCiudad({
        nombre: nombreCiudad.trim(),
        distritoId: provinciaIdParaDistrito || 1,
        empresaId: empId,
        empresa: empNom,
      });
      if (res.success) {
        setNombreCiudad('');
        await cargarGeografia();
      }
    } catch (err: any) {
      VentanaModal.alerta('Error', err.message || 'Error al registrar ciudad.');
    } finally {
      setGuardandoGeo(false);
    }
  };

  const handlePoblarGeografiaFrecuente = async () => {
    try {
      setGuardandoGeo(true);
      const empId = empresaSeleccionada?.id || 1;
      const empNom = empresaSeleccionada?.nombre || 'Inmobiliaria Geoventas';
      const resDepartamentos = await api.getDepartamentos(true);
      if (!resDepartamentos.success || !resDepartamentos.data) {
        throw new Error(resDepartamentos.message || 'No se pudieron cargar los departamentos.');
      }
      let departamentoLima = resDepartamentos.data.find(
        (departamento) => departamento.nombre.toLocaleLowerCase() === 'lima'
      );
      if (!departamentoLima) {
        const catalogo = await api.getCatalogoOficialDepartamentos();
        const limaOficial = catalogo.data?.find(
          (departamento) => departamento.codigo === '15'
        );
        if (!catalogo.success || !limaOficial) {
          throw new Error(catalogo.message || 'No se encontró Lima en el catálogo oficial del INEI.');
        }
        const resDepartamento = await api.crearDepartamento({ nombre: limaOficial.nombre, activo: true });
        if (!resDepartamento.success || !resDepartamento.data) {
          throw new Error(resDepartamento.message || 'No se pudo registrar el departamento Lima.');
        }
        departamentoLima = resDepartamento.data;
      }
      // Provincias y distritos habituales en proyectos inmobiliarios
      const provLima = await api.crearProvincia({ nombre: 'Lima', codigo: '1501', departamentoId: departamentoLima.id, empresaId: empId, empresa: empNom });
      const provCanete = await api.crearProvincia({ nombre: 'Cañete', codigo: '1505', departamentoId: departamentoLima.id, empresaId: empId, empresa: empNom });
      const provHuaral = await api.crearProvincia({ nombre: 'Huaral', codigo: '1506', departamentoId: departamentoLima.id, empresaId: empId, empresa: empNom });

      const idCanete = provCanete.data?.id;
      if (idCanete) {
        await api.crearDistrito({ nombre: 'San Vicente de Cañete', provinciaId: idCanete, empresaId: empId, empresa: empNom });
        await api.crearDistrito({ nombre: 'Imperial', provinciaId: idCanete, empresaId: empId, empresa: empNom });
        await api.crearDistrito({ nombre: 'Cerro Azul', provinciaId: idCanete, empresaId: empId, empresa: empNom });
        await api.crearDistrito({ nombre: 'Asia', provinciaId: idCanete, empresaId: empId, empresa: empNom });
        await api.crearCiudad({ nombre: 'Cañete', distritoId: idCanete, empresaId: empId, empresa: empNom });
      }

      await cargarGeografia();
      VentanaModal.alerta('Ubicaciones Pobladas', 'Se agregaron las provincias y distritos frecuentes.');
    } catch (err: any) {
      console.warn('Error al poblar geografía:', err);
    } finally {
      setGuardandoGeo(false);
    }
  };

  // ==========================================
  // HELPERS DE RENDER
  // ==========================================
  const textoSobre = tokens.textoSobrePrimario || '#FFFFFF';

  const campo = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
    props: any = {},
    completo = false
  ) => (
    <View style={completo ? styles.formColFull : styles.formCol}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.textInput}
        placeholder={placeholder}
        placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
        value={value}
        onChangeText={onChange}
        {...props}
      />
    </View>
  );

  const renderUsuarios = () =>
    loadingUsuarios ? (
      <View style={styles.centroBox}>
        <ActivityIndicator size="small" color={tokens.primario} />
      </View>
    ) : usuariosEmpresa.length === 0 ? (
      <View style={styles.centroBox}>
        <Users size={32} color={tokens.textoSuave} />
        <Text style={styles.vacioTexto}>Aún no hay usuarios asignados a esta empresa.</Text>
      </View>
    ) : (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.usuariosListCard} showsVerticalScrollIndicator={false}>
        {usuariosEmpresa.map((u) => (
          <View key={(u as any).id || u.usuarioId} style={styles.usuarioRow}>
            <View style={styles.usuarioAvatarBox}>
              <Users size={16} color={tokens.primario} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.usuarioNombre} numberOfLines={1}>
                {u.nombres} {u.apellidos}
              </Text>
              <Text style={styles.usuarioCorreo} numberOfLines={1}>
                {u.correo}
              </Text>
            </View>
            <View style={styles.perfilBadgeMini}>
              <Text style={styles.perfilBadgeMiniText}>{u.perfil || 'Usuario'}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    );

  const btnAgregar = (onPress: () => void) => (
    <TouchableOpacity style={styles.btnAddGeo} onPress={onPress} disabled={guardandoGeo}>
      {guardandoGeo ? (
        <ActivityIndicator size="small" color={textoSobre} />
      ) : (
        <>
          <Plus size={16} color={textoSobre} />
          <Text style={styles.btnAddGeoText}>Agregar</Text>
        </>
      )}
    </TouchableOpacity>
  );

  // Metadatos de cada paso (cabecera de la tarjeta)
  const meta = {
    1: {
      Icono: Building2,
      titulo: 'Paso 1: Información de la Empresa',
      desc: 'Registra la razón social, RUC y datos de contacto de la inmobiliaria o empresa que gestionará los terrenos.',
    },
    2: {
      Icono: Users,
      titulo: 'Paso 2: Crear Usuarios de la Empresa',
      desc: 'Los usuarios creados aquí quedan vinculados a la empresa configurada y solo verán su información.',
    },
    3: {
      Icono: MapPin,
      titulo: 'Paso 3: Mantenimiento de Tablas Geográficas',
      desc: 'Configura las Provincias, Distritos y Ciudades donde se ubicarán los proyectos y lotes de la empresa.',
    },
  }[pasoActual];

  const pasos: {
    n: 1 | 2 | 3;
    titulo: string;
    completo: boolean;
  }[] = [
    { n: 1, titulo: 'Crear Empresa', completo: !!empresaSeleccionada },
    { n: 2, titulo: 'Crear Usuarios', completo: usuariosEmpresa.length > 0 },
    { n: 3, titulo: 'Mantenimiento Tablas', completo: provincias.length > 0 },
  ];

  return (
    <View style={styles.container}>
      {/* Encabezado Superior */}
      <View style={[styles.header, { paddingHorizontal: esAncho ? 20 : 14 }]}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBox}>
            <Compass size={20} color={tokens.primario} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {esAncho ? 'Ruta de Configuración Inicial' : 'Configuración Inicial'}
              </Text>
              <View style={styles.badgeStep}>
                <Sparkles size={11} color={textoSobre} />
                <Text style={styles.badgeStepText}>PASO {pasoActual} DE 3</Text>
              </View>
            </View>
            {esAncho && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                Configura por primera vez tu Empresa, Usuarios con acceso restringido y Tablas de Ubicación
              </Text>
            )}
          </View>
        </View>

        <TouchableOpacity style={styles.btnNavTab} onPress={() => onNavigate && onNavigate(SCREENS.DASHBOARD)}>
          <Text style={styles.btnNavTabText}>Ir al Panel</Text>
        </TouchableOpacity>
      </View>

      {/* Barra Stepper de 3 Pasos */}
      <View style={[styles.stepperContainer, { paddingHorizontal: esAncho ? 20 : 14 }]}>
        {pasos.map((p, i) => {
          const activo = pasoActual === p.n;
          return (
            <React.Fragment key={p.n}>
              {i > 0 && <View style={styles.stepDivider} />}
              <TouchableOpacity
                style={[styles.stepItem, activo && styles.stepItemActive]}
                onPress={() => setPasoActual(p.n)}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.stepCircle,
                    activo ? styles.stepCircleActive : p.completo ? styles.stepCircleCompleted : {},
                  ]}
                >
                  {p.completo && !activo ? (
                    <Check size={14} color={textoSobre} strokeWidth={3} />
                  ) : (
                    <Text style={[styles.stepNumber, activo && styles.stepNumberActive]}>{p.n}</Text>
                  )}
                </View>
                {(esAncho || activo) && (
                  <View style={styles.stepInfo}>
                    <Text style={[styles.stepLabel, activo && styles.stepLabelActive]}>Paso {p.n}</Text>
                    <Text style={styles.stepTitle} numberOfLines={1}>
                      {p.titulo}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </React.Fragment>
          );
        })}
      </View>

      {/* Cuerpo fijo (sin scroll de página) */}
      <View style={[styles.body, estiloScrollContenido]}>
        <View style={[styles.stepCard, { padding: esAncho ? 20 : 14 }]}>
          {/* Cabecera del paso */}
          <View style={styles.stepHeader}>
            <View style={styles.iconBoxStep}>
              <meta.Icono size={22} color={tokens.primario} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepCardTitle} numberOfLines={1}>
                {meta.titulo}
              </Text>
              <Text style={styles.stepCardDesc} numberOfLines={2}>
                {meta.desc}
              </Text>
            </View>
          </View>

          {/* ==================== PASO 1 ==================== */}
          {pasoActual === 1 && (
            <ScrollView
              style={styles.stepContent}
              contentContainerStyle={{ gap: 14 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Selector de empresas si ya existen */}
              {empresas.length > 0 && (
                <View style={styles.selectorEmpresasBox}>
                  <Text style={styles.subTitleSmall}>Empresas Registradas:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.empresasChipsRow}>
                    {empresas.map((emp) => (
                      <TouchableOpacity
                        key={emp.id}
                        style={[styles.empresaChip, empresaSeleccionada?.id === emp.id && styles.empresaChipSelected]}
                        onPress={() => {
                          setEmpresaSeleccionada(emp);
                          setRazonSocial(emp.nombre);
                          setRuc(emp.ruc || '');
                          setDireccion(emp.direccion || '');
                          setTelefono(emp.telefono || '');
                          setEmailEmpresa(emp.email || '');
                          setModoCrearEmpresa(false);
                        }}
                      >
                        <Building2 size={13} color={empresaSeleccionada?.id === emp.id ? textoSobre : tokens.primario} />
                        <Text
                          style={[
                            styles.empresaChipText,
                            empresaSeleccionada?.id === emp.id && styles.empresaChipTextSelected,
                          ]}
                        >
                          {emp.nombre} (ID: {emp.id})
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      style={[styles.empresaChip, modoCrearEmpresa && styles.empresaChipSelected]}
                      onPress={() => {
                        setModoCrearEmpresa(true);
                        setEmpresaSeleccionada(null);
                        setRazonSocial('');
                        setRuc('');
                        setDireccion('');
                        setTelefono('');
                        setEmailEmpresa('');
                      }}
                    >
                      <Plus size={13} color={modoCrearEmpresa ? textoSobre : tokens.primario} />
                      <Text style={[styles.empresaChipText, modoCrearEmpresa && styles.empresaChipTextSelected]}>
                        + Crear Otra Empresa
                      </Text>
                    </TouchableOpacity>
                  </ScrollView>
                </View>
              )}

              <View style={styles.formGrid}>
                {campo('Razón Social / Nombre Comercial *', razonSocial, setRazonSocial, 'Ej: Inversiones Los Andes S.A.C.')}
                {campo('RUC (11 dígitos) *', ruc, setRuc, '20601234567', { keyboardType: 'numeric', maxLength: 11 })}
                {campo(
                  'Dirección Fiscal / Oficina Principal',
                  direccion,
                  setDireccion,
                  'Av. Javier Prado Este 1234, San Isidro, Lima',
                  {},
                  true
                )}
                {campo('Teléfono / Celular de Contacto', telefono, setTelefono, '987654321')}
                {campo('Correo Electrónico Corporativo', emailEmpresa, setEmailEmpresa, 'contacto@empresa.com', {
                  keyboardType: 'email-address',
                  autoCapitalize: 'none',
                })}
              </View>
            </ScrollView>
          )}

          {/* ==================== PASO 2 ==================== */}
          {pasoActual === 2 && (
            <View style={[styles.stepContent, { flexDirection: esAncho ? 'row' : 'column', gap: 16 }]}>
              {/* Formulario de alta */}
              <ScrollView
                style={{ flex: esAncho ? 1.25 : 1 }}
                contentContainerStyle={{ gap: 14 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Badge de Empresa Vinculada */}
                <View style={styles.tenantBadge}>
                  <ShieldCheck size={16} color="#10B981" />
                  <Text style={styles.tenantBadgeText} numberOfLines={2}>
                    Empresa Asignada:{' '}
                    <Text style={styles.bold}>{empresaSeleccionada?.nombre || 'GeoVentas Inmobiliaria'}</Text> (ID:{' '}
                    {empresaSeleccionada?.id || 1})
                  </Text>
                </View>

                <View style={styles.formGrid}>
                  {campo('Nombres *', userNombres, setUserNombres, 'Ej: Marco Antonio')}
                  {campo('Apellidos *', userApellidos, setUserApellidos, 'Ej: Silva Castro')}
                  {campo('Correo de Acceso (Usuario) *', userEmail, setUserEmail, 'usuario@empresa.com', {
                    keyboardType: 'email-address',
                    autoCapitalize: 'none',
                  })}
                  {campo('Celular', userCelular, setUserCelular, '987654321', { keyboardType: 'phone-pad' })}

                  <View style={styles.formColFull}>
                    <Text style={styles.inputLabel}>Perfil en el Sistema *</Text>
                    <View style={styles.perfilSelectorRow}>
                      {['Administrador', 'Gerente', 'Cajero', 'Vendedor', 'Asesor de Ventas'].map((perf) => (
                        <TouchableOpacity
                          key={perf}
                          style={[styles.perfilPill, userPerfil === perf && styles.perfilPillSelected]}
                          onPress={() => setUserPerfil(perf)}
                        >
                          <Text style={[styles.perfilPillText, userPerfil === perf && styles.perfilPillTextSelected]}>
                            {perf}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {campo('Contraseña Inicial *', userClave, setUserClave, 'Mínimo 8 caracteres', {
                    secureTextEntry: true,
                  })}
                </View>

                <TouchableOpacity
                  style={styles.btnCrearUsuarioInline}
                  onPress={handleRegistrarUsuario}
                  disabled={guardandoUsuario}
                >
                  {guardandoUsuario ? (
                    <ActivityIndicator size="small" color={textoSobre} />
                  ) : (
                    <>
                      <Plus size={16} color={textoSobre} />
                      <Text style={styles.btnCrearUsuarioInlineText}>Registrar Usuario en Esta Empresa</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* En móvil el listado va en un modal */}
                {!esAncho && (
                  <TouchableOpacity style={styles.btnVerLista} onPress={() => setUsuariosModal(true)}>
                    <Users size={16} color={tokens.primario} />
                    <Text style={styles.btnVerListaText}>Ver usuarios asignados ({usuariosEmpresa.length})</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>

              {/* Listado de usuarios (escritorio) */}
              {esAncho && (
                <View style={styles.panelLista}>
                  <Text style={styles.subTitleSmall}>Usuarios Asignados ({usuariosEmpresa.length})</Text>
                  {renderUsuarios()}
                </View>
              )}
            </View>
          )}

          {/* ==================== PASO 3 ==================== */}
          {pasoActual === 3 && (
            <View style={[styles.stepContent, { gap: 12 }]}>
              {/* Pestañas geográficas + autocompletar */}
              <View style={styles.tabGeoRow}>
                <View style={styles.tabGeoGroup}>
                  {(
                    [
                      { id: 'departamentos', label: 'Departamentos', n: departamentos.length },
                      { id: 'provincias', label: 'Provincias', n: provincias.length },
                      { id: 'distritos', label: 'Distritos', n: distritos.length },
                      { id: 'ciudades', label: 'Ciudades', n: ciudades.length },
                    ] as const
                  ).map((tb) => (
                    <TouchableOpacity
                      key={tb.id}
                      style={[styles.tabGeoBtn, tabGeografica === tb.id && styles.tabGeoBtnActive]}
                      onPress={() => setTabGeografica(tb.id)}
                    >
                      <Text style={[styles.tabGeoBtnText, tabGeografica === tb.id && styles.tabGeoBtnTextActive]}>
                        {tb.label} ({tb.n})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={styles.btnPoblarGeoRapido}
                  onPress={handlePoblarGeografiaFrecuente}
                  disabled={guardandoGeo}
                >
                  <Sparkles size={15} color={tokens.primario} />
                  <Text style={styles.btnPoblarGeoRapidoText}>
                    {esAncho ? 'Cargar Provincias y Distritos Frecuentes de Perú' : 'Cargar frecuentes'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Formulario en línea según pestaña */}
              {tabGeografica === 'departamentos' && (
                <View style={styles.inlineFormRow}>
                  <Select
                    label="Departamento oficial"
                    value={codigoDepartamentoSeleccionado}
                    options={catalogoDepartamentos.map((departamento) => ({
                      label: departamento.nombre,
                      value: departamento.codigo,
                    }))}
                    onChange={setCodigoDepartamentoSeleccionado}
                    placeholder="Selecciona del catálogo del INEI"
                    containerStyle={styles.inlineGrow2}
                    disabled={guardandoGeo || catalogoDepartamentos.length === 0}
                    searchable
                  />
                  {btnAgregar(handleCrearDepartamento)}
                </View>
              )}

              {tabGeografica === 'provincias' && (
                <View style={styles.inlineFormRow}>
                  <TextInput
                    style={[styles.textInput, styles.inlineGrow2]}
                    placeholder="Nombre de la Provincia (ej: Cañete, Lima, Ica)"
                    placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                    value={nombreProvincia}
                    onChangeText={setNombreProvincia}
                  />
                  <TextInput
                    style={[styles.textInput, styles.inlineGrow1]}
                    placeholder="Código UBIGEO (ej: 1505)"
                    placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                    value={codigoProvincia}
                    onChangeText={setCodigoProvincia}
                  />
                  <TouchableOpacity
                    style={[styles.textInput, styles.inlineGrow1, { justifyContent: 'center' }]}
                    onPress={() => setDepartamentoModalVisible(true)}
                  >
                    <Text style={{ color: departamentoIdProvincia ? tokens.texto : tokens.textoSuave, fontSize: 12 }}>
                      {departamentos.find((departamento) => departamento.id === departamentoIdProvincia)?.nombre || 'Seleccionar departamento'}
                    </Text>
                  </TouchableOpacity>
                  {btnAgregar(handleCrearProvincia)}
                </View>
              )}

              {tabGeografica === 'distritos' && (
                <View style={styles.inlineFormRow}>
                  <TextInput
                    style={[styles.textInput, styles.inlineGrow2]}
                    placeholder="Nombre del Distrito (ej: San Vicente, Asia, Cerro Azul)"
                    placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                    value={nombreDistrito}
                    onChangeText={setNombreDistrito}
                  />
                  <TextInput
                    style={[styles.textInput, styles.inlineGrow1]}
                    placeholder="Código UBIGEO"
                    placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                    value={codigoDistrito}
                    onChangeText={setCodigoDistrito}
                  />
                  {btnAgregar(handleCrearDistrito)}
                </View>
              )}

              {tabGeografica === 'ciudades' && (
                <View style={styles.inlineFormRow}>
                  <TextInput
                    style={[styles.textInput, styles.inlineGrow2]}
                    placeholder="Nombre de la Ciudad (ej: Cañete, Lima, Huancayo)"
                    placeholderTextColor={tokens.campoPlaceholder || tokens.textoSuave}
                    value={nombreCiudad}
                    onChangeText={setNombreCiudad}
                  />
                  {btnAgregar(handleCrearCiudad)}
                </View>
              )}

              {/* Lista con scroll interno */}
              <View style={styles.geoListBox}>
                {loadingGeografia ? (
                  <View style={styles.centroBox}>
                    <ActivityIndicator size="small" color={tokens.primario} />
                  </View>
                ) : (
                  <ScrollView contentContainerStyle={styles.geoList} showsVerticalScrollIndicator={false}>
                    {tabGeografica === 'departamentos' &&
                      departamentos.map((departamento) => (
                        <TouchableOpacity
                          key={departamento.id}
                          style={styles.geoItem}
                          onPress={() => {
                            setDepartamentoIdProvincia(departamento.id);
                            setTabGeografica('provincias');
                          }}
                        >
                          <Building2 size={14} color={tokens.primario} />
                          <Text style={styles.geoItemText}>{departamento.nombre}</Text>
                          <Text style={styles.geoItemCode}>
                            {departamento.totalProvincias} {departamento.totalProvincias === 1 ? 'provincia' : 'provincias'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    {tabGeografica === 'provincias' &&
                      provincias.map((p) => (
                        <View key={p.id} style={styles.geoItem}>
                          <MapPin size={14} color={tokens.primario} />
                          <Text style={styles.geoItemText}>{p.nombre}</Text>
                          {p.departamento && <Text style={styles.geoItemCode}>({p.departamento})</Text>}
                          {p.codigo && <Text style={styles.geoItemCode}>({p.codigo})</Text>}
                        </View>
                      ))}
                    {tabGeografica === 'distritos' &&
                      distritos.map((d) => (
                        <View key={d.id} style={styles.geoItem}>
                          <MapPin size={14} color={tokens.exito} />
                          <Text style={styles.geoItemText}>{d.nombre}</Text>
                          {d.provinciaNombre && <Text style={styles.geoItemCode}>({d.provinciaNombre})</Text>}
                        </View>
                      ))}
                    {tabGeografica === 'ciudades' &&
                      ciudades.map((c) => (
                        <View key={c.id} style={styles.geoItem}>
                          <Globe size={14} color={tokens.primario} />
                          <Text style={styles.geoItemText}>{c.nombre}</Text>
                        </View>
                      ))}
                  </ScrollView>
                )}
              </View>
            </View>
          )}

          {/* Footer de navegación (fijo al pie de la tarjeta) */}
          <View style={styles.stepFooterRow}>
            {pasoActual === 1 ? (
              <View />
            ) : (
              <TouchableOpacity
                style={styles.btnPrevStep}
                onPress={() => setPasoActual(pasoActual === 3 ? 2 : 1)}
              >
                <ChevronLeft size={16} color={tokens.textoSuave} />
                <Text style={styles.btnPrevStepText}>
                  {esAncho ? `Volver al Paso ${pasoActual - 1}` : 'Volver'}
                </Text>
              </TouchableOpacity>
            )}

            {pasoActual === 1 && (
              <TouchableOpacity style={styles.btnNextStep} onPress={handleGuardarEmpresa} disabled={guardandoEmpresa}>
                {guardandoEmpresa ? (
                  <ActivityIndicator size="small" color={textoSobre} />
                ) : (
                  <>
                    <Text style={styles.btnNextStepText}>
                      {esAncho ? 'Guardar Empresa y Avanzar al Paso 2' : 'Guardar y Avanzar'}
                    </Text>
                    <ArrowRight size={16} color={textoSobre} />
                  </>
                )}
              </TouchableOpacity>
            )}

            {pasoActual === 2 && (
              <TouchableOpacity style={styles.btnNextStep} onPress={() => setPasoActual(3)}>
                <Text style={styles.btnNextStepText}>
                  {esAncho ? 'Avanzar al Paso 3: Mantenimiento Geográfico' : 'Paso 3'}
                </Text>
                <ArrowRight size={16} color={textoSobre} />
              </TouchableOpacity>
            )}

            {pasoActual === 3 && (
              <TouchableOpacity
                style={styles.btnFinalizarWizard}
                onPress={() => {
                  VentanaModal.alerta(
                    '¡Configuración Inicial Completa!',
                    'La Empresa, sus Usuarios y las Ubicaciones Geográficas han sido configurados exitosamente en la base de datos.',
                    [
                      {
                        text: 'Ir al Panel Principal',
                        onPress: () => onNavigate && onNavigate(SCREENS.DASHBOARD),
                      },
                    ]
                  );
                }}
              >
                <CheckCircle2 size={18} color={textoSobre} />
                <Text style={styles.btnFinalizarWizardText}>
                  {esAncho ? 'Finalizar Configuración Inicial' : 'Finalizar'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      <AppModal legacyContent
        visible={departamentoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDepartamentoModalVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setDepartamentoModalVisible(false)}>
          <Pressable style={[styles.sheet, { maxHeight: '75%' }]} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Seleccionar departamento</Text>
              <TouchableOpacity onPress={() => setDepartamentoModalVisible(false)}>
                <X size={20} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {departamentos.filter((item) => item.activo).map((departamento) => (
                <TouchableOpacity
                  key={departamento.id}
                  style={[styles.geoItem, departamento.id === departamentoIdProvincia && { backgroundColor: tokens.primarioSuave }]}
                  onPress={() => {
                    setDepartamentoIdProvincia(departamento.id);
                    setDepartamentoModalVisible(false);
                  }}
                >
                  <Building2 size={15} color={tokens.primario} />
                  <Text style={styles.geoItemText}>{departamento.nombre}</Text>
                  {departamento.id === departamentoIdProvincia && <Check size={16} color={tokens.primario} />}
                </TouchableOpacity>
              ))}
              {departamentos.filter((item) => item.activo).length === 0 && (
                <View style={{ padding: 18, gap: 10, alignItems: 'center' }}>
                  <Text style={{ color: tokens.textoSuave, textAlign: 'center' }}>
                    Primero registra un departamento para poder crear la provincia.
                  </Text>
                  <TouchableOpacity
                    style={styles.btnPoblarGeoRapido}
                    onPress={() => {
                      setDepartamentoModalVisible(false);
                      setTabGeografica('departamentos');
                    }}
                  >
                    <Plus size={14} color={tokens.primario} />
                    <Text style={styles.btnPoblarGeoRapidoText}>Crear departamento</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </AppModal>

      {/* Modal: usuarios asignados (móvil) */}
      <AppModal legacyContent
        visible={usuariosModal && !esAncho}
        transparent
        animationType="slide"
        onRequestClose={() => setUsuariosModal(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setUsuariosModal(false)} accessibilityLabel="Cerrar modal" />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Usuarios Asignados ({usuariosEmpresa.length})</Text>
              <TouchableOpacity onPress={() => setUsuariosModal(false)}>
                <X size={20} color={tokens.textoSuave} />
              </TouchableOpacity>
            </View>
            <View style={{ height: 360 }}>{renderUsuarios()}</View>
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const crearEstilos = (tokens: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tokens.fondo,
    },

    // Encabezado
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      backgroundColor: tokens.superficie,
      borderBottomWidth: 1,
      borderBottomColor: tokens.borde,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flexShrink: 1,
    },
    headerIconBox: {
      width: 38,
      height: 38,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexShrink: 1,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: tokens.texto,
      letterSpacing: -0.3,
      flexShrink: 1,
    },
    badgeStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: tokens.primario,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
    },
    badgeStepText: {
      fontSize: 9.5,
      fontWeight: '900',
      color: tokens.textoSobrePrimario || '#FFFFFF',
      letterSpacing: 0.3,
    },
    headerSubtitle: {
      fontSize: 12,
      color: tokens.textoSuave,
      marginTop: 2,
    },
    btnNavTab: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    btnNavTabText: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.texto,
    },

    // Stepper
    stepperContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      backgroundColor: tokens.superficieElevada || tokens.superficie,
      borderBottomWidth: 1,
      borderBottomColor: tokens.borde,
    },
    stepItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 8,
    },
    stepItemActive: {
      backgroundColor: tokens.superficieSuave,
    },
    stepCircle: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    stepCircleActive: {
      backgroundColor: tokens.primario,
      borderColor: tokens.primario,
    },
    stepCircleCompleted: {
      backgroundColor: tokens.exito,
      borderColor: tokens.exito,
    },
    stepNumber: {
      fontSize: 12,
      fontWeight: '800',
      color: tokens.textoSuave,
    },
    stepNumberActive: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },
    stepInfo: {
      gap: 1,
    },
    stepLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: tokens.textoSuave,
      textTransform: 'uppercase',
    },
    stepLabelActive: {
      color: tokens.primario,
    },
    stepTitle: {
      fontSize: 12.5,
      fontWeight: '700',
      color: tokens.texto,
    },
    stepDivider: {
      flex: 1,
      height: 1,
      backgroundColor: tokens.borde,
      marginHorizontal: 10,
    },

    // Cuerpo fijo
    body: {
      flex: 1,
      padding: 16,
      minHeight: 0,
    },
    stepCard: {
      flex: 1,
      minHeight: 0,
      backgroundColor: tokens.superficie,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: tokens.borde,
      gap: 14,
    },
    stepHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: tokens.borde,
    },
    iconBoxStep: {
      width: 42,
      height: 42,
      borderRadius: 10,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepCardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: tokens.texto,
      letterSpacing: -0.3,
    },
    stepCardDesc: {
      fontSize: 12.5,
      color: tokens.textoSuave,
      marginTop: 2,
      lineHeight: 17,
    },
    stepContent: {
      flex: 1,
      minHeight: 0,
    },
    bold: {
      fontWeight: '700',
      color: tokens.texto,
    },

    // Selector de empresas
    selectorEmpresasBox: {
      gap: 8,
      padding: 12,
      backgroundColor: tokens.superficieSuave,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    subTitleSmall: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.textoSuave,
      textTransform: 'uppercase',
    },
    empresasChipsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    empresaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: tokens.superficie,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    empresaChipSelected: {
      backgroundColor: tokens.primario,
      borderColor: tokens.primario,
    },
    empresaChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.texto,
    },
    empresaChipTextSelected: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },

    // Formularios
    formGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 14,
    },
    formCol: {
      flexGrow: 1,
      flexBasis: 240,
      gap: 6,
    },
    formColFull: {
      width: '100%',
      gap: 6,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.texto,
    },
    textInput: {
      backgroundColor: tokens.campoFondo || tokens.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: tokens.campoBorde || tokens.borde,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: tokens.texto,
      fontSize: 13,
    },

    // Badge multi-tenant
    tenantBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: tokens.exitoSuave,
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    tenantBadgeText: {
      flex: 1,
      fontSize: 12.5,
      color: tokens.exito,
    },

    // Perfiles
    perfilSelectorRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    perfilPill: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    perfilPillSelected: {
      backgroundColor: tokens.primario,
      borderColor: tokens.primario,
    },
    perfilPillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: tokens.textoSuave,
    },
    perfilPillTextSelected: {
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },

    btnCrearUsuarioInline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: tokens.primario,
      paddingVertical: 11,
      borderRadius: 8,
    },
    btnCrearUsuarioInlineText: {
      fontSize: 13,
      fontWeight: '800',
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },
    btnVerLista: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 11,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    btnVerListaText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: tokens.primario,
    },

    // Lista de usuarios
    panelLista: {
      flex: 0.75,
      minHeight: 0,
      gap: 8,
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
    },
    usuariosListCard: {
      gap: 8,
    },
    usuarioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 10,
      backgroundColor: tokens.superficie,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    usuarioAvatarBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: tokens.superficieElevada || tokens.superficieSuave,
      alignItems: 'center',
      justifyContent: 'center',
    },
    usuarioNombre: {
      fontSize: 13,
      fontWeight: '700',
      color: tokens.texto,
    },
    usuarioCorreo: {
      fontSize: 11,
      color: tokens.textoSuave,
    },
    perfilBadgeMini: {
      backgroundColor: tokens.superficieSuave,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    perfilBadgeMiniText: {
      fontSize: 10,
      fontWeight: '800',
      color: tokens.primario,
    },
    centroBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 24,
    },
    vacioTexto: {
      fontSize: 12.5,
      color: tokens.textoSuave,
      textAlign: 'center',
    },

    // Footer de pasos
    stepFooterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: tokens.borde,
      gap: 10,
    },
    btnPrevStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    btnPrevStepText: {
      fontSize: 13,
      fontWeight: '600',
      color: tokens.textoSuave,
    },
    btnNextStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 8,
      backgroundColor: tokens.primario,
    },
    btnNextStepText: {
      fontSize: 13,
      fontWeight: '800',
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },
    btnFinalizarWizard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: 8,
      backgroundColor: tokens.exito,
    },
    btnFinalizarWizardText: {
      fontSize: 14,
      fontWeight: '900',
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },

    // Pestañas geográficas
    tabGeoRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    tabGeoGroup: {
      flexDirection: 'row',
      gap: 6,
      flexWrap: 'wrap',
    },
    tabGeoBtn: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    tabGeoBtnActive: {
      backgroundColor: tokens.superficieElevada || tokens.superficie,
      borderColor: tokens.primario,
    },
    tabGeoBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: tokens.textoSuave,
    },
    tabGeoBtnTextActive: {
      color: tokens.primario,
    },
    btnPoblarGeoRapido: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: tokens.superficieSuave,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    btnPoblarGeoRapidoText: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.primario,
    },
    inlineFormRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      alignItems: 'center',
    },
    inlineGrow2: {
      flexGrow: 2,
      flexBasis: 220,
    },
    inlineGrow1: {
      flexGrow: 1,
      flexBasis: 150,
    },
    btnAddGeo: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: tokens.primario,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 8,
      minWidth: 96,
    },
    btnAddGeoText: {
      fontSize: 13,
      fontWeight: '800',
      color: tokens.textoSobrePrimario || '#FFFFFF',
    },
    geoListBox: {
      flex: 1,
      minHeight: 0,
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: tokens.borde,
      backgroundColor: tokens.superficieSuave,
    },
    geoList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    geoItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: tokens.superficie,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    geoItemText: {
      fontSize: 12,
      fontWeight: '700',
      color: tokens.texto,
    },
    geoItemCode: {
      fontSize: 10,
      color: tokens.textoSuave,
    },

    // Modal móvil
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15,23,42,0.5)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: tokens.superficie,
      padding: 16,
      gap: 12,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderWidth: 1,
      borderColor: tokens.borde,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: tokens.texto,
    },
  });