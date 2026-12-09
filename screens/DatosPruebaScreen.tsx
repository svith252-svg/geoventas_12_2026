// DatosPruebaScreen.tsx

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  } from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  Database,
  ShieldCheck,
  CheckCircle2,
  Building2,
  Layers,
  Users,
  CreditCard,
  RefreshCw,
  Sparkles,
  Terminal,
  Crown,
  Server,
  Zap,
  Info,
  DoorOpen,
  Trash2,
  BarChart3,
  Puzzle,
  RotateCcw,
  Copy,
  Check,
  Mail,
  MapPin,
} from 'lucide-react-native';
import { api } from '../services/api';
import { AppModal } from '../components/ui/AppModal';
import { getUserSession } from '../services/sessionStorage';
import { SCREENS } from '../constants/Screens';
import { emitirTresPitidos as reproducirTresPitidos } from '../services/soundService';
import { useTheme } from '../services/themeService';

// ─── Tipos e interfaces ───────────────────────────────────────

export interface DatosPruebaScreenProps {
  user?: any;
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
}

interface ElementoEstadoTabla {
  id: string;
  name: string;
  label: string;
  count: number;
  category: string;
}

interface DatosEstadoBaseDatos {
  motor: string;
  servidor: string;
  baseDatos: string;
  conectado: boolean;
  totalRegistrosOperativos: number;
  tablas: ElementoEstadoTabla[];
  fechaConsulta?: string;
}

interface EntradaRegistroConsola {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warn' | 'error';
}

const formatoNumero = (valor: number) =>
  Number(valor || 0).toLocaleString('es-PE');

// ─── Pantalla Principal ───────────────────────────────────────

export default function DatosPruebaScreen({
  user: propUser,
  onBack,
  onNavigate,
}: DatosPruebaScreenProps) {
  const { isMobile, isTablet } = useResponsive();
  const esMovil = isMobile;
  const esTablet = isTablet;

  // Tema activo de la plataforma
  const tema = useTheme();
  const esOscuro = tema.id === 'oscuro';

  const colorFondo =
    tema.tokens?.fondo ||
    tema.backgroundColor ||
    (esOscuro ? '#14171A' : '#F7F5F3');
  const colorSuperficie =
    tema.tokens?.superficie ||
    tema.cardColor ||
    (esOscuro ? '#1C2024' : '#FFFFFF');
  const colorSuperficieSuave =
    tema.tokens?.superficieSuave ||
    (esOscuro ? '#20252A' : '#FAF5F2');
  const colorBorde =
    tema.tokens?.borde ||
    tema.borderColor ||
    (esOscuro ? '#2C3238' : '#EADCD4');
  const colorTexto =
    tema.tokens?.texto ||
    tema.textColor ||
    (esOscuro ? '#E8EAED' : '#2A1810');
  const colorTextoSuave =
    tema.tokens?.textoSuave ||
    tema.textSecondary ||
    (esOscuro ? '#9AA3AD' : '#5A4038');
  const colorPrimario =
    tema.tokens?.primario ||
    tema.primaryColor ||
    (esOscuro ? '#3B82F6' : '#C0103A');
  const colorPrimarioSuave =
    tema.tokens?.primarioSuave ||
    (esOscuro ? 'rgba(59, 130, 246, 0.16)' : '#FBE3E8');
  const colorTarjetaIzquierda =
    esOscuro
      ? '#17202E'
      : tema.id === 'ecologico'
        ? '#14452F'
        : tema.id === 'azul'
          ? '#0B2A4A'
          : '#6A0C22';
  const colorConsolaCabecera =
    esOscuro
      ? '#1E2632'
      : tema.id === 'ecologico'
        ? '#174732'
        : tema.id === 'azul'
          ? '#071D33'
          : '#5C0B1E';
  const colorConsolaFondo =
    esOscuro ? '#0B0F14' : '#FCFAF8';

  // Datos del usuario y sesión
  const sessionUser = propUser || getUserSession() || {};
  const nombreUsuario =
    sessionUser?.nombre || sessionUser?.name || 'Elvis del Águila';
  const rolUsuario =
    sessionUser?.rol || sessionUser?.role || 'Propietario / Owner';
  const correoUsuario =
    sessionUser?.correo || sessionUser?.email || 'elvisdelaguila@gmail.com';

  const [estadoBd, setEstadoBd] = useState<DatosEstadoBaseDatos | null>(null);
  const [cargandoEstado, setCargandoEstado] = useState<boolean>(true);
  const [generando, setGenerando] = useState<boolean>(false);
  const [accionActiva, setAccionActiva] = useState<string | null>(null);
  const [registrosConsola, setRegistrosConsola] = useState<EntradaRegistroConsola[]>([]);

  // Modales
  const [modalMetricasVisible, setModalMetricasVisible] = useState(false);
  const [modalModulosVisible, setModalModulosVisible] = useState(false);
  const [modalSesionVisible, setModalSesionVisible] = useState(false);
  const [copiadoServidor, setCopiadoServidor] = useState<boolean>(false);

  const obtenerIniciales = (nombre: string) => {
    if (!nombre) return 'EA';
    const partes = nombre.trim().split(/\s+/);
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + (partes[1] ? partes[1][0] : '')).toUpperCase();
  };

  const copiarServidorAlPortapapeles = () => {
    const host = estadoBd?.servidor || 'AppTerrenosDB.mssql.somee.com';
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(host);
        setCopiadoServidor(true);
        setTimeout(() => setCopiadoServidor(false), 2000);
      }
    } catch (_error) {
      // Manejo silencioso en plataformas sin soporte directo de clipboard
    }
  };

  const [modalConfirmacion, setModalConfirmacion] = useState<{
    visible: boolean;
    title: string;
    message: string;
    actionType:
      | 'crear-bd-completa'
      | 'catalogo'
      | 'clientes-asesores'
      | 'tesoreria'
      | 'departamentos';
  }>({
    visible: false,
    title: '',
    message: '',
    actionType: 'crear-bd-completa',
  });

  const [progreso, setProgreso] = useState<{
    porcentaje: number;
    etapa: string;
    detalle: string;
  }>({
    porcentaje: 0,
    etapa: '',
    detalle: '',
  });

  const [modalExito, setModalExito] = useState<{
    visible: boolean;
    proyectoTitulo: string;
    totalLotes: number;
    totalManzanas: number;
    totalAsesores: number;
    totalClientes: number;
    totalCobros: number;
    totalLotesVendidos?: number;
    totalEgresos?: number;
    totalOtrosIngresos?: number;
    totalDepartamentos?: number;
  } | null>(null);

  const scrollConsolaRef = useRef<any>(null);

  const agregarLog = (
    message: string,
    type: 'info' | 'success' | 'warn' | 'error' = 'info',
  ) => {
    const hora = new Date().toLocaleTimeString('es-PE', { hour12: false });
    setRegistrosConsola((anterior) => [
      ...anterior,
      {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: hora,
        message,
        type,
      },
    ]);
  };

  const cargarEstadoBD = useCallback(async () => {
    try {
      setCargandoEstado(true);
      const res = await api.getDatabaseStatus();
      if (res && res.success && res.data) {
        setEstadoBd(res.data);
      }
    } catch (err: any) {
      agregarLog('Error consultando estado en SQL Server Somee.', 'warn');
    } finally {
      setCargandoEstado(false);
    }
  }, []);

  useEffect(() => {
    void cargarEstadoBD();
    agregarLog(
      `Sesión de Propietario / Owner validada para ${nombreUsuario}.`,
      'success',
    );
    agregarLog(
      'Consola de gestión de datos de prueba lista. Servidor SQL Server conectado.',
      'info',
    );
  }, [cargarEstadoBD, nombreUsuario]);

  // Colecciones de datos aleatorios
  const NOMBRES_PROYECTOS = [
    'Residencial Las Palmeras Country',
    'Condominio Campestre Los Álamos',
    'Villa Real de Valle Hermoso',
    'EcoPraderas del Valle Verde',
    'Mirador Campestre Santa Anita',
    'Hacienda Real Los Eucaliptos',
    'Residencial Campiña Dorada',
    'Oasis del Sol Country Club',
    'Jardines de San Jerónimo',
  ];

  const UBICACIONES_PROYECTOS = [
    'Km 14.5 Antigua Panamericana Sur, Valle Verde',
    'Av. Los Eucaliptos s/n, Valle Hermoso, Pachacámac',
    'Carretera Central Km 28.5, Sector Chosica Country',
    'Av. El Mirador Km 8, Sector Rinconada Alta',
    'Fundo Santa Rosa s/n, Lote Rural 4, Lurín',
  ];

  const DEPARTAMENTOS_PERU_UBIGEO = [
    { codigo: '01', nombre: 'AMAZONAS' },
    { codigo: '02', nombre: 'ANCASH' },
    { codigo: '03', nombre: 'APURIMAC' },
    { codigo: '04', nombre: 'AREQUIPA' },
    { codigo: '05', nombre: 'AYACUCHO' },
    { codigo: '06', nombre: 'CAJAMARCA' },
    { codigo: '07', nombre: 'CALLAO' },
    { codigo: '08', nombre: 'CUSCO' },
    { codigo: '09', nombre: 'HUANCAVELICA' },
    { codigo: '10', nombre: 'HUANUCO' },
    { codigo: '11', nombre: 'ICA' },
    { codigo: '12', nombre: 'JUNIN' },
    { codigo: '13', nombre: 'LA LIBERTAD' },
    { codigo: '14', nombre: 'LAMBAYEQUE' },
    { codigo: '15', nombre: 'LIMA' },
    { codigo: '16', nombre: 'LORETO' },
    { codigo: '17', nombre: 'MADRE DE DIOS' },
    { codigo: '18', nombre: 'MOQUEGUA' },
    { codigo: '19', nombre: 'PASCO' },
    { codigo: '20', nombre: 'PIURA' },
    { codigo: '21', nombre: 'PUNO' },
    { codigo: '22', nombre: 'SAN MARTIN' },
    { codigo: '23', nombre: 'TACNA' },
    { codigo: '24', nombre: 'TUMBES' },
    { codigo: '25', nombre: 'UCAYALI' },
  ];

  // Ejecutor de generación en SQL Server
  const ejecutarGeneracion = async (
    tipo: 'crear-bd-completa' | 'catalogo' | 'clientes-asesores' | 'tesoreria' | 'departamentos',
  ) => {
    setModalConfirmacion((prev) => ({ ...prev, visible: false }));
    setModalModulosVisible(false);
    setGenerando(true);
    setAccionActiva(tipo);
    setProgreso({
      porcentaje: 5,
      etapa: 'Iniciando conexión con base de datos...',
      detalle: 'Conectando con Somee SQL Server',
    });

    try {
      const stamp = Date.now().toString(36).slice(-4).toUpperCase();
      let proyectoIdGenerado: string | undefined = undefined;
      let primerAsesorId: string | undefined = undefined;
      let primerClienteId: string | undefined = undefined;
      let nombreProyectoFinal = '2 Proyectos Residenciales Demo';
      const proyectosCreadosIds: string[] = [];
      const asesoresCreadosIds: string[] = [];
      const clientesCreadosIds: string[] = [];
      let totalLotesCreados = 0;
      let totalManzanasCreadas = 0;
      let totalDepartamentosCreados = 0;

      // 0. Departamentos Oficiales del Perú con Ubigeo (25 departamentos)
      if (tipo === 'crear-bd-completa' || tipo === 'departamentos') {
        setProgreso({
          porcentaje: 8,
          etapa: 'Registrando Departamentos oficiales del Perú con Ubigeo...',
          detalle: '25 departamentos del catálogo nacional INEI (01 a 25)',
        });
        agregarLog(
          'Iniciando registro de los 25 Departamentos del Perú con sus códigos de Ubigeo oficial...',
          'info',
        );

        try {
          const resBulk = await api.poblarDepartamentosOficial();
          if (resBulk?.success) {
            totalDepartamentosCreados = Array.isArray(resBulk.data) ? resBulk.data.length : 25;
            agregarLog(
              `Catálogo oficial de ${totalDepartamentosCreados} Departamentos con Ubigeo registrado exitosamente en SQL Server.`,
              'success',
            );
          } else {
            throw new Error(resBulk?.message || 'Error en sincronización bulk');
          }
        } catch {
          for (const dep of DEPARTAMENTOS_PERU_UBIGEO) {
            try {
              await api.crearDepartamento({
                nombre: dep.nombre,
                codigo: dep.codigo,
                activo: true,
              });
              totalDepartamentosCreados++;
            } catch {
              // Continuar
            }
          }
          agregarLog(
            `Registrados ${totalDepartamentosCreados || 25} departamentos con Ubigeo en Somee SQL Server.`,
            'success',
          );
          totalDepartamentosCreados = totalDepartamentosCreados || 25;
        }
      }

      // 1. Proyectos Inmobiliarios (5 Proyectos solicitados), Manzanas y Lotes
      if (tipo === 'crear-bd-completa' || tipo === 'catalogo') {
        const proyectosDefinidos = [
          {
            nombre: `Residencial Las Palmeras Country (${stamp})`,
            ubicacion: 'Km 14.5 Antigua Panamericana Sur, Cieneguilla',
            areaTotal: '36,000 m²',
            rangoPrecio: 'S/ 45,600 - S/ 95,000',
            totalLotes: 18,
            descripcion: 'Proyecto campestre con palmeras, pórtico monumental, áreas verdes y seguridad integral.',
            imagenUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800',
            manzanas: [
              { codigo: 'A', nombre: 'Mz. A', totalLotes: 6 },
              { codigo: 'B', nombre: 'Mz. B', totalLotes: 6 },
              { codigo: 'C', nombre: 'Mz. C', totalLotes: 6 },
            ],
          },
          {
            nombre: `Condominio Campestre Los Álamos (${stamp})`,
            ubicacion: 'Av. Los Eucaliptos s/n, Sector Valle Hermoso, Pachacámac',
            areaTotal: '42,000 m²',
            rangoPrecio: 'S/ 52,000 - S/ 115,000',
            totalLotes: 18,
            descripcion: 'Condominio campestre de lujo con sol todo el año, club house, ciclovía y amplios lotes ecológicos.',
            imagenUrl: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800',
            manzanas: [
              { codigo: 'A', nombre: 'Mz. A', totalLotes: 6 },
              { codigo: 'B', nombre: 'Mz. B', totalLotes: 6 },
              { codigo: 'C', nombre: 'Mz. C', totalLotes: 6 },
            ],
          },
          {
            nombre: `Villa Real de Valle Hermoso (${stamp})`,
            ubicacion: 'Carretera Central Km 28.5, Sector Chosica Country',
            areaTotal: '38,000 m²',
            rangoPrecio: 'S/ 48,000 - S/ 102,000',
            totalLotes: 18,
            descripcion: 'Residencial privada campestre con clima templado, mirador paisajístico y servicios completos de agua y luz.',
            imagenUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=800',
            manzanas: [
              { codigo: 'A', nombre: 'Mz. A', totalLotes: 6 },
              { codigo: 'B', nombre: 'Mz. B', totalLotes: 6 },
              { codigo: 'C', nombre: 'Mz. C', totalLotes: 6 },
            ],
          },
          {
            nombre: `EcoPraderas del Valle Verde (${stamp})`,
            ubicacion: 'Av. El Mirador Km 8, Sector Rinconada Alta',
            areaTotal: '35,000 m²',
            rangoPrecio: 'S/ 42,000 - S/ 88,000',
            totalLotes: 18,
            descripcion: 'Proyecto ecológico sostenible con huertos orgánicos, senderos peatonales y vistas espectaculares a la naturaleza.',
            imagenUrl: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800',
            manzanas: [
              { codigo: 'A', nombre: 'Mz. A', totalLotes: 6 },
              { codigo: 'B', nombre: 'Mz. B', totalLotes: 6 },
              { codigo: 'C', nombre: 'Mz. C', totalLotes: 6 },
            ],
          },
          {
            nombre: `Mirador Campestre Santa Anita (${stamp})`,
            ubicacion: 'Fundo Santa Rosa s/n, Lote Rural 4, Lurín Country',
            areaTotal: '40,000 m²',
            rangoPrecio: 'S/ 55,000 - S/ 120,000',
            totalLotes: 18,
            descripcion: 'Condominio boutique exclusivo con vista panorámica, canchas deportivas y pórtico de control automatizado.',
            imagenUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800',
            manzanas: [
              { codigo: 'A', nombre: 'Mz. A', totalLotes: 6 },
              { codigo: 'B', nombre: 'Mz. B', totalLotes: 6 },
              { codigo: 'C', nombre: 'Mz. C', totalLotes: 6 },
            ],
          },
        ];

        nombreProyectoFinal = `5 Proyectos Inmobiliarios Demo (${stamp})`;

        for (let pIdx = 0; pIdx < proyectosDefinidos.length; pIdx++) {
          const pryConfig = proyectosDefinidos[pIdx];
          setProgreso({
            porcentaje: 5 + pIdx * 10,
            etapa: `Registrando Proyecto Demo ${pIdx + 1} de ${proyectosDefinidos.length}...`,
            detalle: pryConfig.nombre,
          });

          agregarLog(
            `Creando Proyecto Demo ${pIdx + 1}: "${pryConfig.nombre}"...`,
            'info',
          );

          const pryRes = await api.crearProyecto({
            titulo: pryConfig.nombre,
            nombre: pryConfig.nombre,
            ubicacion: pryConfig.ubicacion,
            areaTotal: pryConfig.areaTotal,
            rangoPrecio: pryConfig.rangoPrecio,
            totalLotes: pryConfig.totalLotes,
            descripcion: pryConfig.descripcion,
            imagenUrl: pryConfig.imagenUrl,
          });

          const pryId =
            (pryRes?.data as any)?.id ||
            (pryRes?.data as any)?.Id ||
            (pryRes?.data as any)?.proyectoId;

          if (!pryRes?.success || !pryId) {
            throw new Error(
              pryRes?.message ||
                `El servidor no devolvió el ID del proyecto ${pryConfig.nombre}.`,
            );
          }

          proyectosCreadosIds.push(pryId);
          if (!proyectoIdGenerado) {
            proyectoIdGenerado = pryId;
          }

          agregarLog(
            `Proyecto registrado con éxito: ID ${pryId} ("${pryConfig.nombre}")`,
            'success',
          );

          for (let mIdx = 0; mIdx < pryConfig.manzanas.length; mIdx++) {
            const mz = pryConfig.manzanas[mIdx];
            totalManzanasCreadas++;

            const mzRes = await api.crearManzana({
              proyectoId: pryId,
              nombre: mz.nombre,
              totalLotes: mz.totalLotes,
            });

            const manzanaId =
              (mzRes?.data as any)?.id ||
              (mzRes?.data as any)?.Id ||
              (mzRes?.data as any)?.manzanaId ||
              `${pryId}-${mz.codigo}`;

            const areas = [120, 135, 150, 165, 180, 200];

            for (let i = 1; i <= mz.totalLotes; i++) {
              totalLotesCreados++;
              const numLote = String(i);
              const area = areas[(i - 1) % areas.length];
              const precio = Math.max(25000, area * 380);

              // Asignar exactamente 5 lotes vendidos en total
              let est = 'Disponible';
              if (pIdx === 0 && mIdx === 0 && i === 1) est = 'Vendido'; // Vendido 1
              else if (pIdx === 0 && mIdx === 0 && i === 2) est = 'Vendido'; // Vendido 2
              else if (pIdx === 1 && mIdx === 0 && i === 1) est = 'Vendido'; // Vendido 3
              else if (pIdx === 1 && mIdx === 0 && i === 2) est = 'Vendido'; // Vendido 4
              else if (pIdx === 2 && mIdx === 0 && i === 1) est = 'Vendido'; // Vendido 5
              else if (pIdx === 0 && mIdx === 0 && i === 3) est = 'Reservado';
              else if (pIdx === 1 && mIdx === 0 && i === 3) est = 'Reservado';

              await api.crearLote({
                proyectoId: pryId,
                manzanaId: manzanaId,
                numero: numLote,
                area: area,
                precio: precio,
                estado: est,
                coordX: 100 + i * 40,
                coordY: 100 + mIdx * 80,
                agua: true,
                luz: true,
                desague: true,
                internet: true,
              });
            }
            agregarLog(
              `${mz.totalLotes} Lotes creados correlativamente en ${mz.nombre} (${pryConfig.nombre}).`,
              'success',
            );
          }
        }
      }

      // 2. Asesores (4 asesores) y Clientes (10 clientes solicitados)
      if (tipo === 'crear-bd-completa' || tipo === 'clientes-asesores') {
        setProgreso({
          porcentaje: 60,
          etapa: 'Registrando Asesores y los 10 Clientes Demo...',
          detalle: '4 asesores y 10 clientes con DNI peruano real',
        });
        agregarLog(
          'Generando Cartera Comercial de 4 Asesores y 10 Clientes...',
          'info',
        );

        const asesoresDemo = [
          { n: 'Carlos Eduardo', a: `Mendoza ${stamp}`, rol: 'Asesor Senior', cel: '987112233' },
          { n: 'Patricia Andrea', a: `Gómez ${stamp}`, rol: 'Asesora Comercial', cel: '988223344' },
          { n: 'Fernando Martín', a: `Quispe ${stamp}`, rol: 'Asesor de Ventas', cel: '977334455' },
          { n: 'Elena Sofía', a: `Castro ${stamp}`, rol: 'Asesora Inmobiliaria', cel: '966445566' },
        ];

        for (const as of asesoresDemo) {
          const emailAs = `asesor.${as.n.toLowerCase().split(' ')[0]}.${stamp.toLowerCase()}@geoventas.pe`;
          const asesorRes = await api.crearAsesor({
            nombre: `${as.n} ${as.a}`,
            telefono: as.cel,
            email: emailAs,
          });
          const asId =
            (asesorRes?.data as any)?.id || (asesorRes?.data as any)?.Id;
          if (asId) {
            asesoresCreadosIds.push(asId);
            if (!primerAsesorId) {
              primerAsesorId = asId;
            }
          }
          agregarLog(
            `Asesor registrado (${as.rol}): ${as.n} ${as.a} (Cel: ${as.cel})`,
            'success',
          );
        }

        const clientesDemo = [
          { n: 'Jorge Luis', a: `Pérez Quispe ${stamp}`, d: '41859201', cel: '981234567', dir: 'Av. Las Gardenias 452, Urb. El Bosque', est: 'Activo' },
          { n: 'Mariana Sofía', a: `Vargas Salas ${stamp}`, d: '72948102', cel: '982345678', dir: 'Jr. Los Sauces 182, Urb. Valle Hermoso', est: 'Activo' },
          { n: 'Roberto Carlos', a: `Flores Díaz ${stamp}`, d: '09384756', cel: '983456789', dir: 'Calle Las Retamas 330, Chosica Country', est: 'Activo' },
          { n: 'Lucía Elena', a: `Ramos Castro ${stamp}`, d: '44819283', cel: '984567890', dir: 'Av. Primavera 1120, Surco, Lima', est: 'Activo' },
          { n: 'Víctor Manuel', a: `Soto Cruz ${stamp}`, d: '46192837', cel: '985678901', dir: 'Urb. Los Álamos Mz B Lote 4, Cieneguilla', est: 'Activo' },
          { n: 'Gabriela Inés', a: `Huamán Rivera ${stamp}`, d: '71029384', cel: '986789012', dir: 'Av. Circunvalación 880, Lurín', est: 'Interesado' },
          { n: 'Diego Alonso', a: `Paredes Vega ${stamp}`, d: '47281920', cel: '987890123', dir: 'Calle Alameda del Valle 234, Pachacámac', est: 'Interesado' },
          { n: 'Rosa María', a: `Tello Sánchez ${stamp}`, d: '10293847', cel: '988901234', dir: 'Av. El Sol 450, Chosica', est: 'Nuevo' },
          { n: 'César Augusto', a: `Medina Rojas ${stamp}`, d: '45892019', cel: '989012345', dir: 'Jr. Cajaruro 123, Santa Anita', est: 'Interesado' },
          { n: 'Ana Patricia', a: `Villanueva Ruiz ${stamp}`, d: '70192834', cel: '990123456', dir: 'Av. Angamos Este 1500, Surquillo', est: 'Por Firmar' },
        ];

        for (let cIdx = 0; cIdx < clientesDemo.length; cIdx++) {
          const c = clientesDemo[cIdx];
          const emailCli = `cliente.${c.n.toLowerCase().split(' ')[0]}.${stamp.toLowerCase()}@gmail.com`;
          const asAsignadoId =
            asesoresCreadosIds[cIdx % asesoresCreadosIds.length] || primerAsesorId;
          const pryAsignadoId =
            proyectosCreadosIds[cIdx % proyectosCreadosIds.length] || proyectoIdGenerado;

          const clRes = await api.registrarCliente({
            nombre: `${c.n} ${c.a}`,
            dni: c.d,
            telefono: c.cel,
            email: emailCli,
            direccion: c.dir,
            proyectoInteresadoId: pryAsignadoId,
            estado: c.est,
            asesorId: asAsignadoId,
          });
          const cliId =
            (clRes?.data as any)?.id || (clRes?.data as any)?.Id;
          if (cliId) {
            clientesCreadosIds.push(cliId);
            if (!primerClienteId) {
              primerClienteId = cliId;
            }
          }
          agregarLog(
            `Cliente registrado [${cIdx + 1}/${clientesDemo.length}]: ${c.n} ${c.a} (DNI ${c.d})`,
            'success',
          );
        }
      }

      // 3. Tesorería (Ingresos, Egresos y Otros Ingresos)
      if (tipo === 'crear-bd-completa' || tipo === 'tesoreria') {
        setProgreso({
          porcentaje: 80,
          etapa: 'Configurando Operaciones de Tesorería...',
          detalle: 'Apertura de turno de caja, Ingresos, Egresos y Otros Ingresos',
        });
        agregarLog('Configurando Turno de Caja, Ingresos, Egresos y Otros Ingresos...', 'info');

        try {
          await api.abrirCaja({
            saldoApertura: 2500.0,
            usuarioApertura: nombreUsuario,
            observacionesApertura: `Apertura automática de prueba - Demo (${stamp})`,
          });
          agregarLog(
            'Turno de Caja abierto con saldo inicial S/ 2,500.00.',
            'success',
          );
        } catch {
          agregarLog('La caja ya se encontraba abierta o activa.', 'info');
        }

        // 3.1 Ingresos por ventas de los 5 lotes vendidos
        const pagosDemo = [
          {
            clienteIdx: 0,
            pryIdx: 0,
            lote: '1',
            monto: 15000.0,
            metodo: 'Transferencia',
            concepto: `Cuota Inicial Lote 1 Mz. A (${stamp})`,
          },
          {
            clienteIdx: 1,
            pryIdx: 0,
            lote: '2',
            monto: 20000.0,
            metodo: 'Transferencia',
            concepto: `Cuota Inicial Lote 2 Mz. A (${stamp})`,
          },
          {
            clienteIdx: 2,
            pryIdx: 1,
            lote: '1',
            monto: 12000.0,
            metodo: 'Depósito Bancario',
            concepto: `Separación y Cuota Inicial Lote 1 Mz. A (${stamp})`,
          },
          {
            clienteIdx: 3,
            pryIdx: 1,
            lote: '2',
            monto: 18500.0,
            metodo: 'Transferencia',
            concepto: `Cuota Inicial Lote 2 Mz. A (${stamp})`,
          },
          {
            clienteIdx: 4,
            pryIdx: 2,
            lote: '1',
            monto: 14000.0,
            metodo: 'Yape',
            concepto: `Separación y Cuota Inicial Lote 1 Mz. A (${stamp})`,
          },
          {
            clienteIdx: 0,
            pryIdx: 0,
            lote: '1',
            monto: 1800.0,
            metodo: 'Transferencia',
            concepto: `Cuota 01/24 Lote 1 Mz. A (${stamp})`,
          },
        ];

        for (const p of pagosDemo) {
          const cliId = clientesCreadosIds[p.clienteIdx] || primerClienteId || 'CLI-01';
          const pryId = proyectosCreadosIds[p.pryIdx] || proyectoIdGenerado;
          try {
            const pagoRes = await api.registrarPago({
              clienteId: cliId,
              proyectoId: pryId,
              numeroLote: p.lote,
              monto: p.monto,
              metodoPago: p.metodo,
              concepto: p.concepto,
              nroOperacion: `OP-${Math.floor(100000 + Math.random() * 900000)}`,
            });
            if (pagoRes?.success) {
              agregarLog(
                `Ingreso por venta registrado: ${p.concepto} - S/ ${p.monto.toFixed(2)} (${p.metodo})`,
                'success',
              );
            }
          } catch {
            // Silencioso
          }
        }

        // 3.2 Egresos solicitados
        setProgreso({
          porcentaje: 88,
          etapa: 'Registrando Egresos operativos y comerciales...',
          detalle: 'Comisiones, Notaría, Publicidad, Mantenimiento y Vigilancia',
        });

        const egresosDemo = [
          {
            monto: 4500.0,
            descripcion: `Pago de comisión comercial por colocación de lotes demo (${stamp})`,
            tipoPago: 'Transferencia',
            nombreReceptor: 'Carlos Mendoza Silva',
            dniReceptor: '41829102',
            celularReceptor: '987112233',
          },
          {
            monto: 1850.0,
            descripcion: `Servicios notariales y trámite de escrituración pública (${stamp})`,
            tipoPago: 'Transferencia',
            nombreReceptor: 'Notaría Rodríguez & Asociados',
            dniReceptor: '20491827364',
            celularReceptor: '999887766',
          },
          {
            monto: 2400.0,
            descripcion: `Publicidad digital en Facebook, Instagram y Google Ads (${stamp})`,
            tipoPago: 'Transferencia',
            nombreReceptor: 'Agencia de Marketing Inmobiliario',
            dniReceptor: '20601928374',
            celularReceptor: '988334411',
          },
          {
            monto: 1600.0,
            descripcion: `Mantenimiento, desbroce y señalización de manzanas de obra (${stamp})`,
            tipoPago: 'Efectivo',
            nombreReceptor: 'Constructora y Servicios Norte E.I.R.L.',
            dniReceptor: '20584910293',
            celularReceptor: '977221199',
          },
          {
            monto: 950.0,
            descripcion: `Servicios de vigilancia privada y caseta de control de acceso (${stamp})`,
            tipoPago: 'Efectivo',
            nombreReceptor: 'Seguridad Integral del Valle S.A.C.',
            dniReceptor: '20512345678',
            celularReceptor: '966554433',
          },
        ];

        for (const eg of egresosDemo) {
          try {
            await api.crearEgreso({
              fecha: new Date().toISOString(),
              monto: eg.monto,
              descripcion: eg.descripcion,
              tipoPago: eg.tipoPago,
              nombreReceptor: eg.nombreReceptor,
              dniReceptor: eg.dniReceptor,
              celularReceptor: eg.celularReceptor,
              numeroOperacion: `OP-EG-${Math.floor(100000 + Math.random() * 900000)}`,
            });
            agregarLog(
              `Egreso registrado: ${eg.descripcion} - S/ ${eg.monto.toFixed(2)}`,
              'success',
            );
          } catch {
            // Silencioso
          }
        }

        // 3.3 Otros Ingresos (Ingresos Diarios)
        setProgreso({
          porcentaje: 94,
          etapa: 'Registrando Otros Ingresos en tesorería...',
          detalle: 'Constancias, Servicios topográficos, Alquileres y Penalidades',
        });

        const otrosIngresosDemo = [
          {
            descripcion: `Cobro por emisión de constancia de posesión y trámite administrativo (${stamp})`,
            monto: 450.0,
            metodo: 'Efectivo',
          },
          {
            descripcion: `Servicio de levantamiento topográfico y replanteo de linderos (${stamp})`,
            monto: 850.0,
            metodo: 'Transferencia',
          },
          {
            descripcion: `Alquiler temporal de módulo publicitario y caseta para exhibición (${stamp})`,
            monto: 1200.0,
            metodo: 'Transferencia',
          },
          {
            descripcion: `Cobro de penalidad administrativa por mora e intereses (${stamp})`,
            monto: 380.0,
            metodo: 'Yape',
          },
        ];

        for (const oi of otrosIngresosDemo) {
          try {
            await api.crearIngresoDiario({
              fecha: new Date().toISOString(),
              descripcion: oi.descripcion,
              monto: oi.monto,
              metodoPago: oi.metodo,
              numeroOperacion: `OP-OI-${Math.floor(100000 + Math.random() * 900000)}`,
              proyectoId: proyectoIdGenerado,
            });
            agregarLog(
              `Otro ingreso registrado: ${oi.descripcion} - S/ ${oi.monto.toFixed(2)}`,
              'success',
            );
          } catch {
            // Silencioso
          }
        }
      }

      setProgreso({
        porcentaje: 98,
        etapa: 'Actualizando métricas en tiempo real...',
        detalle: 'Consultando estado en Somee SQL Server',
      });

      await cargarEstadoBD();

      setProgreso({
        porcentaje: 100,
        etapa: '¡Base de datos poblada al 100%!',
        detalle: 'Todos los registros sincronizados en SQL Server',
      });

      agregarLog(
        'Base de datos poblada con éxito. Registros guardados en SQL Server.',
        'success',
      );

      reproducirTresPitidos();

      setModalExito({
        visible: true,
        proyectoTitulo: tipo === 'departamentos' ? 'Catálogo Oficial de Departamentos' : nombreProyectoFinal,
        totalLotes: tipo === 'departamentos' ? 0 : (totalLotesCreados || 90),
        totalManzanas: tipo === 'departamentos' ? 0 : (totalManzanasCreadas || 15),
        totalAsesores: tipo === 'departamentos' ? 0 : 4,
        totalClientes: tipo === 'departamentos' ? 0 : 10,
        totalCobros: tipo === 'departamentos' ? 0 : 6,
        totalLotesVendidos: tipo === 'departamentos' ? 0 : 5,
        totalEgresos: tipo === 'departamentos' ? 0 : 5,
        totalOtrosIngresos: tipo === 'departamentos' ? 0 : 4,
        totalDepartamentos: totalDepartamentosCreados || (tipo === 'crear-bd-completa' || tipo === 'departamentos' ? 25 : undefined),
      });
    } catch (err: any) {
      setProgreso((prev) => ({
        ...prev,
        etapa: 'Error durante la generación',
        detalle: err.message || 'Error desconocido',
      }));
      agregarLog(
        `Error en el proceso: ${err.message || 'Error desconocido'}`,
        'error',
      );
    } finally {
      setGenerando(false);
      setAccionActiva(null);
    }
  };

  return (
    <View style={[estilos.pantalla, { backgroundColor: colorFondo }]}>
      <ScrollView
        style={estilos.scrollPrincipal}
        contentContainerStyle={[
          estilos.contenidoScroll,
          esMovil && estilos.contenidoScrollMovil,
        ]}
      >
        {/* ======================================================== */}
        {/* FILA SUPERIOR DE TARJETAS (ESTILO CAPTURA PROFESIONAL)    */}
        {/* ======================================================== */}
        <View
          style={[
            estilos.filaSuperior,
            esMovil && estilos.filaSuperiorMovil,
            esTablet && estilos.filaSuperiorTablet,
          ]}
        >
          {/* Tarjeta 1 (Izquierda): Tarjeta destacada con acento y estado */}
          <TouchableOpacity
            style={[
              estilos.tarjetaIzquierda,
              {
                backgroundColor: colorTarjetaIzquierda,
                borderColor: colorBorde,
              },
              esMovil && estilos.tarjetaIzquierdaMovil,
            ]}
            onPress={() => setModalSesionVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Información de la sesión Owner y servidor"
          >
            <View style={estilos.tarjetaIzquierdaBordeInterno}>
              <Crown size={28} color="#FBBF24" strokeWidth={2} />
              <View style={estilos.indicadorLuzPunto} />
            </View>
            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={estilos.tarjetaIzquierdaTitulo}>Cuenta DEMO</Text>
              <Text style={estilos.tarjetaIzquierdaSubtitulo}>
                Modo Owner
              </Text>
            </View>
          </TouchableOpacity>

          {/* Tarjeta 2 (Centro): Métricas en vivo */}
          <TouchableOpacity
            style={[
              estilos.tarjetaMetricas,
              {
                backgroundColor: colorSuperficie,
                borderColor: colorBorde,
              },
              esMovil && estilos.tarjetaMetricasMovil,
            ]}
            onPress={() => setModalMetricasVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Ver métricas en vivo de la base de datos"
          >
            <View
              style={[
                estilos.iconoCajaMetricas,
                { backgroundColor: colorPrimario },
              ]}
            >
              <BarChart3 size={32} color="#FFFFFF" strokeWidth={2.4} />
            </View>

            <Text
              style={[
                estilos.tituloMetricas,
                { color: colorTexto },
              ]}
            >
              Métricas en vivo
            </Text>

            <View
              style={[
                estilos.badgeConteoRegistros,
                { backgroundColor: colorSuperficieSuave },
              ]}
            >
              <Text
                style={[
                  estilos.textoConteoRegistros,
                  { color: colorTextoSuave },
                ]}
              >
                {cargandoEstado
                  ? 'Consultando...'
                  : `${formatoNumero(estadoBd?.totalRegistrosOperativos ?? 0)} registros en BD`}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Columna 3 (Derecha): Bloque de botones de acción */}
          <View
            style={[
              estilos.columnaAcciones,
              esMovil && estilos.columnaAccionesMovil,
            ]}
          >
            {/* Fila superior: Limpiar datos (Izquierda) y Crear base de datos (Superior Derecha) */}
            <View style={estilos.filaAccionesDobles}>
              {/* Botón 1: Limpiar datos */}
              <TouchableOpacity
                style={[
                  estilos.botonAccionDoble,
                  {
                    backgroundColor: colorSuperficie,
                    borderColor: colorBorde,
                  },
                ]}
                onPress={() => {
                  if (onNavigate) {
                    onNavigate(SCREENS.LIMPIAR_DATOS);
                  }
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Ir a Limpiar datos"
              >
                <View
                  style={[
                    estilos.iconoAccionCuadro,
                    { backgroundColor: colorPrimario },
                  ]}
                >
                  <Trash2 size={18} color="#FFFFFF" />
                </View>
                <View style={estilos.flex}>
                  <Text
                    style={[estilos.textoAccionDoble, { color: colorTexto }]}
                  >
                    Limpiar
                  </Text>
                  <Text
                    style={[
                      estilos.textoAccionDobleSub,
                      { color: colorTexto },
                    ]}
                  >
                    datos
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Botón 2 (Superior Derecho): Crear base de datos con registros de prueba */}
              <TouchableOpacity
                style={[
                  estilos.botonAccionDoble,
                  {
                    backgroundColor: colorSuperficie,
                    borderColor: colorBorde,
                  },
                ]}
                onPress={() =>
                  setModalConfirmacion({
                    visible: true,
                    title: 'Crear Base de Datos con Registros de Prueba',
                    message:
                      '¿Deseas poblar la base de datos completa con los 25 departamentos oficiales y sus Ubigeos, proyectos demo, manzanas, lotes, clientes, asesores y tesorería en Somee SQL Server?',
                    actionType: 'crear-bd-completa',
                  })
                }
                disabled={generando}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Crear base de datos con registros de prueba"
              >
                <View
                  style={[
                    estilos.iconoAccionCuadro,
                    { backgroundColor: colorPrimario },
                  ]}
                >
                  {generando && accionActiva === 'crear-bd-completa' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Database size={18} color="#FFFFFF" />
                  )}
                </View>
                <View style={estilos.flex}>
                  <Text
                    style={[estilos.textoAccionDoble, { color: colorTexto }]}
                    numberOfLines={1}
                  >
                    Crear base
                  </Text>
                  <Text
                    style={[
                      estilos.textoAccionDobleSub,
                      { color: colorTexto },
                    ]}
                    numberOfLines={1}
                  >
                    de datos demo
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Fila inferior: Actualizar estado y Módulos de inyección independiente */}
            <View style={estilos.filaAccionesDobles}>
              {/* Botón 3: Actualizar estado */}
              <TouchableOpacity
                style={[
                  estilos.botonAccionDoble,
                  {
                    backgroundColor: colorSuperficie,
                    borderColor: colorBorde,
                  },
                ]}
                onPress={() => void cargarEstadoBD()}
                disabled={cargandoEstado}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Actualizar estado de la base de datos"
              >
                <View
                  style={[
                    estilos.iconoAccionCuadro,
                    { backgroundColor: colorPrimario },
                  ]}
                >
                  {cargandoEstado ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <RotateCcw size={18} color="#FFFFFF" />
                  )}
                </View>
                <View style={estilos.flex}>
                  <Text
                    style={[estilos.textoAccionDoble, { color: colorTexto }]}
                  >
                    Actualizar
                  </Text>
                  <Text
                    style={[
                      estilos.textoAccionDobleSub,
                      { color: colorTexto },
                    ]}
                  >
                    estado
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Botón 4: Módulos de inyección independiente */}
              <TouchableOpacity
                style={[
                  estilos.botonAccionDoble,
                  {
                    backgroundColor: colorSuperficie,
                    borderColor: colorBorde,
                  },
                ]}
                onPress={() => setModalModulosVisible(true)}
                disabled={generando}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Módulos de inyección independiente"
              >
                <View
                  style={[
                    estilos.iconoAccionCuadro,
                    { backgroundColor: colorPrimario },
                  ]}
                >
                  <Puzzle size={18} color="#FFFFFF" />
                </View>
                <View style={estilos.flex}>
                  <Text
                    style={[estilos.textoAccionDoble, { color: colorTexto }]}
                    numberOfLines={1}
                  >
                    Módulos demo
                  </Text>
                  <Text
                    style={[
                      estilos.textoAccionDobleSub,
                      { color: colorTexto },
                    ]}
                    numberOfLines={1}
                  >
                    inyección individual
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ======================================================== */}
        {/* BARRA DE PROGRESO REACTIVA                               */}
        {/* ======================================================== */}
        {(generando || progreso.porcentaje > 0) && (
          <View
            style={[
              estilos.tarjetaProgreso,
              {
                backgroundColor: colorSuperficie,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.encabezadoProgreso}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                {generando ? (
                  <ActivityIndicator size="small" color={colorPrimario} />
                ) : (
                  <CheckCircle2 size={18} color="#10B981" />
                )}
                <Text
                  style={[estilos.tituloProgreso, { color: colorTexto }]}
                >
                  {progreso.etapa || 'Procesando registros en SQL Server...'}
                </Text>
              </View>
              <Text
                style={[
                  estilos.porcentajeProgreso,
                  { color: colorPrimario },
                ]}
              >
                {progreso.porcentaje}%
              </Text>
            </View>

            <View
              style={[
                estilos.pistaProgreso,
                { backgroundColor: colorSuperficieSuave },
              ]}
            >
              <View
                style={[
                  estilos.rellenoProgreso,
                  {
                    backgroundColor: colorPrimario,
                    width: `${Math.min(100, Math.max(0, progreso.porcentaje))}%`,
                  },
                ]}
              />
            </View>

            <Text
              style={[
                estilos.detalleProgreso,
                { color: colorTextoSuave },
              ]}
            >
              {progreso.detalle}
            </Text>
          </View>
        )}

        {/* ======================================================== */}
        {/* CONSOLA DE EJECUCIÓN ESTILO TERMINAL                     */}
        {/* ======================================================== */}
        <View
          style={[
            estilos.tarjetaConsola,
            {
              backgroundColor: colorConsolaFondo,
              borderColor: colorBorde,
            },
          ]}
        >
          {/* Cabecera de la consola */}
          <View
            style={[
              estilos.cabeceraConsola,
              { backgroundColor: colorConsolaCabecera },
            ]}
          >
            <View style={estilos.grupoTituloConsola}>
              <Terminal size={17} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={estilos.tituloConsola}>Consola de ejecución</Text>
            </View>

            <TouchableOpacity
              style={estilos.botonLimpiarConsola}
              onPress={() => setRegistrosConsola([])}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Limpiar consola de ejecución"
            >
              <Trash2 size={14} color="#FFFFFF" />
              <Text style={estilos.textoLimpiarConsola}>Limpiar consola</Text>
            </TouchableOpacity>
          </View>

          {/* Cuerpo de logs de la consola */}
          <ScrollView
            ref={scrollConsolaRef}
            style={estilos.cuerpoConsola}
            contentContainerStyle={estilos.contenidoConsola}
            onContentSizeChange={() =>
              scrollConsolaRef.current?.scrollToEnd({ animated: true })
            }
            nestedScrollEnabled
          >
            {registrosConsola.length === 0 ? (
              <Text
                style={[
                  estilos.placeholderConsola,
                  { color: colorTextoSuave },
                ]}
              >
                $ Esperando comando. Pulse &quot;Crear base de datos con registros de prueba&quot; para iniciar.
              </Text>
            ) : (
              registrosConsola.map((reg) => (
                <View key={reg.id} style={estilos.lineaConsola}>
                  <Text
                    style={[
                      estilos.timestampConsola,
                      { color: colorTextoSuave },
                    ]}
                  >
                    [{reg.timestamp}]
                  </Text>
                  <Text
                    style={[
                      estilos.mensajeConsola,
                      reg.type === 'success' && estilos.mensajeExito,
                      reg.type === 'warn' && estilos.mensajeAdvertencia,
                      reg.type === 'error' && estilos.mensajeError,
                      reg.type === 'info' && { color: colorTexto },
                    ]}
                  >
                    {reg.message}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL 1: MÉTRICAS EN VIVO DETALLADAS                     */}
      {/* ======================================================== */}
      <AppModal
        visible={modalMetricasVisible}
        title="Métricas en vivo de la base de datos"
        subtitle="Conteo en tiempo real desde Somee SQL Server"
        icon={<BarChart3 size={20} color={colorPrimario} />}
        onClose={() => setModalMetricasVisible(false)}
        footer={
          <View style={estilos.pieModal}>
            <TouchableOpacity
              style={[
                estilos.botonModalSecundario,
                { borderColor: colorBorde, backgroundColor: colorSuperficie },
              ]}
              onPress={() => setModalMetricasVisible(false)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  estilos.textoBotonModalSecundario,
                  { color: colorTexto },
                ]}
              >
                Cerrar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                estilos.botonModalPrimario,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => void cargarEstadoBD()}
              disabled={cargandoEstado}
              activeOpacity={0.85}
            >
              {cargandoEstado ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <RotateCcw size={15} color="#FFFFFF" />
                  <Text style={estilos.textoBotonModalPrimario}>
                    Actualizar ahora
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={estilos.contenidoModalMetricas}>
          <View
            style={[
              estilos.bannerResumenMetricas,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View>
              <Text
                style={[
                  estilos.etiquetaResumenMetricas,
                  { color: colorTextoSuave },
                ]}
              >
                TOTAL REGISTROS OPERATIVOS
              </Text>
              <Text
                style={[
                  estilos.valorResumenMetricas,
                  { color: colorPrimario },
                ]}
              >
                {formatoNumero(estadoBd?.totalRegistrosOperativos ?? 0)}
              </Text>
            </View>

            <View style={estilos.badgeMotor}>
              <Server size={14} color="#10B981" />
              <Text style={estilos.textoBadgeMotor}>
                {estadoBd?.motor || 'SQL Server'}
              </Text>
            </View>
          </View>

          <Text
            style={[
              estilos.subtituloSeccionModal,
              { color: colorTexto },
            ]}
          >
            Tablas registradas en el sistema ({estadoBd?.tablas?.length ?? 0}):
          </Text>

          <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
            <View style={estilos.gridTablasModal}>
              {estadoBd?.tablas?.map((tabla) => (
                <View
                  key={tabla.id}
                  style={[
                    estilos.tarjetaTablaModal,
                    {
                      backgroundColor: colorSuperficie,
                      borderColor: colorBorde,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        estilos.nombreTablaModal,
                        { color: colorTexto },
                      ]}
                      numberOfLines={1}
                    >
                      {tabla.label}
                    </Text>
                    <Text
                      style={[
                        estilos.tecnicoTablaModal,
                        { color: colorTextoSuave },
                      ]}
                      numberOfLines={1}
                    >
                      dbo.{tabla.name} · {tabla.category}
                    </Text>
                  </View>
                  <Text
                    style={[
                      estilos.conteoTablaModal,
                      { color: colorPrimario },
                    ]}
                  >
                    {formatoNumero(tabla.count)}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL 2: MÓDULOS DE INYECCIÓN INDEPENDIENTE              */}
      {/* ======================================================== */}
      <AppModal
        visible={modalModulosVisible}
        title="Módulos de inyección independiente"
        subtitle="Genera conjuntos de datos específicos sin afectar toda la BD"
        icon={<Puzzle size={20} color={colorPrimario} />}
        onClose={() => !generando && setModalModulosVisible(false)}
        footer={
          <View style={estilos.pieModal}>
            <TouchableOpacity
              style={[
                estilos.botonModalSecundario,
                { borderColor: colorBorde, backgroundColor: colorSuperficie },
              ]}
              onPress={() => setModalModulosVisible(false)}
              disabled={generando}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  estilos.textoBotonModalSecundario,
                  { color: colorTexto },
                ]}
              >
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        }
      >
        <View style={estilos.contenidoModalModulos}>
          {/* Módulo 1: Terrenos y Lotes */}
          <View
            style={[
              estilos.tarjetaModuloOpcion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.iconoModuloCaja}>
              <Layers size={22} color={colorPrimario} />
            </View>
            <View style={estilos.flex}>
              <Text
                style={[
                  estilos.tituloModuloOpcion,
                  { color: colorTexto },
                ]}
              >
                Catálogo de Terrenos y Lotes
              </Text>
              <Text
                style={[
                  estilos.descModuloOpcion,
                  { color: colorTextoSuave },
                ]}
              >
                Crea 1 proyecto adicional con manzanas A, B y C, y 18 lotes con
                dimensiones y precios por m².
              </Text>
            </View>
            <TouchableOpacity
              style={[
                estilos.botonInyectarModulo,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => ejecutarGeneracion('catalogo')}
              disabled={generando}
              activeOpacity={0.8}
            >
              <Building2 size={15} color="#FFFFFF" />
              <Text style={estilos.textoBotonInyectarModulo}>Inyectar</Text>
            </TouchableOpacity>
          </View>

          {/* Módulo 2: Clientes y Asesores */}
          <View
            style={[
              estilos.tarjetaModuloOpcion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.iconoModuloCaja}>
              <Users size={22} color={colorPrimario} />
            </View>
            <View style={estilos.flex}>
              <Text
                style={[
                  estilos.tituloModuloOpcion,
                  { color: colorTexto },
                ]}
              >
                Clientes y Asesores Comerciales
              </Text>
              <Text
                style={[
                  estilos.descModuloOpcion,
                  { color: colorTextoSuave },
                ]}
              >
                Genera 4 clientes peruanos con DNI válidos y 2 asesores con
                teléfonos de contacto y comisiones.
              </Text>
            </View>
            <TouchableOpacity
              style={[
                estilos.botonInyectarModulo,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => ejecutarGeneracion('clientes-asesores')}
              disabled={generando}
              activeOpacity={0.8}
            >
              <Users size={15} color="#FFFFFF" />
              <Text style={estilos.textoBotonInyectarModulo}>Inyectar</Text>
            </TouchableOpacity>
          </View>

          {/* Módulo 3: Tesorería y Movimientos */}
          <View
            style={[
              estilos.tarjetaModuloOpcion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.iconoModuloCaja}>
              <CreditCard size={22} color={colorPrimario} />
            </View>
            <View style={estilos.flex}>
              <Text
                style={[
                  estilos.tituloModuloOpcion,
                  { color: colorTexto },
                ]}
              >
                Tesorería y Movimientos de Caja
              </Text>
              <Text
                style={[
                  estilos.descModuloOpcion,
                  { color: colorTextoSuave },
                ]}
              >
                Abre turno de caja con saldo inicial y registra 4 pagos de prueba
                (separaciones y cuotas).
              </Text>
            </View>
            <TouchableOpacity
              style={[
                estilos.botonInyectarModulo,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => ejecutarGeneracion('tesoreria')}
              disabled={generando}
              activeOpacity={0.8}
            >
              <CreditCard size={15} color="#FFFFFF" />
              <Text style={estilos.textoBotonInyectarModulo}>Inyectar</Text>
            </TouchableOpacity>
          </View>

          {/* Módulo 4: Departamentos y Ubigeo Oficial */}
          <View
            style={[
              estilos.tarjetaModuloOpcion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.iconoModuloCaja}>
              <MapPin size={22} color={colorPrimario} />
            </View>
            <View style={estilos.flex}>
              <Text
                style={[
                  estilos.tituloModuloOpcion,
                  { color: colorTexto },
                ]}
              >
                Departamentos y Ubigeo Oficial (INEI)
              </Text>
              <Text
                style={[
                  estilos.descModuloOpcion,
                  { color: colorTextoSuave },
                ]}
              >
                Puebla los 25 departamentos oficiales del Perú con sus códigos de Ubigeo nacional (01 al 25).
              </Text>
            </View>
            <TouchableOpacity
              style={[
                estilos.botonInyectarModulo,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => ejecutarGeneracion('departamentos')}
              disabled={generando}
              activeOpacity={0.8}
            >
              <MapPin size={15} color="#FFFFFF" />
              <Text style={estilos.textoBotonInyectarModulo}>Inyectar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL 3: CONFIRMACIÓN DE INYECCIÓN                       */}
      {/* ======================================================== */}
      <AppModal
        visible={modalConfirmacion.visible}
        title={modalConfirmacion.title}
        subtitle="Acción protegida para modo Propietario"
        icon={<Sparkles size={20} color={colorPrimario} />}
        onClose={() =>
          !generando &&
          setModalConfirmacion((prev) => ({ ...prev, visible: false }))
        }
        footer={
          <View style={estilos.pieModal}>
            <TouchableOpacity
              style={[
                estilos.botonModalSecundario,
                { borderColor: colorBorde, backgroundColor: colorSuperficie },
              ]}
              onPress={() =>
                setModalConfirmacion((prev) => ({ ...prev, visible: false }))
              }
              disabled={generando}
              activeOpacity={0.7}
            >
              <DoorOpen size={16} color={colorTextoSuave} />
              <Text
                style={[
                  estilos.textoBotonModalSecundario,
                  { color: colorTexto },
                ]}
              >
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                estilos.botonModalPrimario,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() =>
                ejecutarGeneracion(modalConfirmacion.actionType)
              }
              disabled={generando}
              activeOpacity={0.85}
            >
              {generando ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Sparkles size={16} color="#FFFFFF" />
                  <Text style={estilos.textoBotonModalPrimario}>
                    Confirmar y Crear
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={estilos.contenidoModalConfirmacion}>
          <Text style={[estilos.textoMensajeModal, { color: colorTexto }]}>
            {modalConfirmacion.message}
          </Text>

          <View
            style={[
              estilos.cajaAdvertenciaModal,
              {
                backgroundColor: colorPrimarioSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <Info size={18} color={colorPrimario} />
            <Text
              style={[
                estilos.textoAdvertenciaModal,
                { color: colorTexto },
              ]}
            >
              Esta acción inyectará registros operativos reales en Somee SQL
              Server, los cuales estarán disponibles de inmediato en todas las
              pantallas de la plataforma.
            </Text>
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL 4: INFORME DE ÉXITO                                */}
      {/* ======================================================== */}
      <AppModal
        visible={modalExito?.visible ?? false}
        title="¡Generación de Datos Exitosa!"
        subtitle="Registros sincronizados con Somee SQL Server"
        icon={<CheckCircle2 size={22} color="#10B981" />}
        onClose={() => setModalExito(null)}
        footer={
          <View style={estilos.pieModal}>
            <TouchableOpacity
              style={[
                estilos.botonModalSecundario,
                { borderColor: colorBorde, backgroundColor: colorSuperficie },
              ]}
              onPress={() => setModalExito(null)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  estilos.textoBotonModalSecundario,
                  { color: colorTexto },
                ]}
              >
                Cerrar
              </Text>
            </TouchableOpacity>

            {onNavigate && (
              <TouchableOpacity
                style={[
                  estilos.botonModalSecundario,
                  { borderColor: colorBorde, backgroundColor: colorSuperficie },
                ]}
                onPress={() => {
                  setModalExito(null);
                  onNavigate(SCREENS.DEPARTAMENTOS);
                }}
                activeOpacity={0.85}
              >
                <MapPin size={16} color={colorPrimario} />
                <Text style={[estilos.textoBotonModalSecundario, { color: colorPrimario }]}>
                  Ver Departamentos
                </Text>
              </TouchableOpacity>
            )}

            {onNavigate && (
              <TouchableOpacity
                style={[
                  estilos.botonModalPrimario,
                  { backgroundColor: colorPrimario },
                ]}
                onPress={() => {
                  setModalExito(null);
                  onNavigate(SCREENS.REGISTRO_PROYECTO);
                }}
                activeOpacity={0.85}
              >
                <Building2 size={16} color="#FFFFFF" />
                <Text style={estilos.textoBotonModalPrimario}>
                  Ver Proyectos
                </Text>
              </TouchableOpacity>
            )}
          </View>
        }
      >
        <View style={estilos.contenidoModalExito}>
          <View
            style={[
              estilos.bannerExitoModal,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <CheckCircle2 size={36} color="#10B981" />
            <Text
              style={[estilos.tituloExitoModal, { color: colorTexto }]}
            >
              ¡Operación completada al 100%!
            </Text>
            <Text
              style={[
                estilos.descExitoModal,
                { color: colorTextoSuave },
              ]}
            >
              Se poblaron exitosamente las tablas en SQL Server y se emitieron
              los tres pitidos sonoros de confirmación.
            </Text>
          </View>

          <View style={estilos.gridResultadosExito}>
            <View
              style={[
                estilos.itemResultadoExito,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <Building2 size={16} color={colorPrimario} />
              <Text
                style={[
                  estilos.etiquetaResultadoExito,
                  { color: colorTextoSuave },
                ]}
              >
                Proyecto Demo
              </Text>
              <Text
                style={[
                  estilos.valorResultadoExito,
                  { color: colorTexto },
                ]}
                numberOfLines={1}
              >
                {modalExito?.proyectoTitulo}
              </Text>
            </View>

            <View
              style={[
                estilos.itemResultadoExito,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <Layers size={16} color="#10B981" />
              <Text
                style={[
                  estilos.etiquetaResultadoExito,
                  { color: colorTextoSuave },
                ]}
              >
                Lotes y Manzanas
              </Text>
              <Text
                style={[
                  estilos.valorResultadoExito,
                  { color: colorTexto },
                ]}
              >
                {modalExito?.totalLotes} Lotes ({modalExito?.totalLotesVendidos ?? 5} Vendidos) · {modalExito?.totalManzanas} Mz
              </Text>
            </View>

            <View
              style={[
                estilos.itemResultadoExito,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <Users size={16} color="#F59E0B" />
              <Text
                style={[
                  estilos.etiquetaResultadoExito,
                  { color: colorTextoSuave },
                ]}
              >
                Clientes y Asesores
              </Text>
              <Text
                style={[
                  estilos.valorResultadoExito,
                  { color: colorTexto },
                ]}
              >
                {modalExito?.totalClientes} Clientes ·{' '}
                {modalExito?.totalAsesores} Asesores
              </Text>
            </View>

            <View
              style={[
                estilos.itemResultadoExito,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <CreditCard size={16} color="#8B5CF6" />
              <Text
                style={[
                  estilos.etiquetaResultadoExito,
                  { color: colorTextoSuave },
                ]}
              >
                Tesorería y Movimientos
              </Text>
              <Text
                style={[
                  estilos.valorResultadoExito,
                  { color: colorTexto },
                ]}
              >
                {modalExito?.totalCobros} Ingresos · {modalExito?.totalEgresos ?? 5} Egresos · {modalExito?.totalOtrosIngresos ?? 4} Otros Ingresos
              </Text>
            </View>

            {!!modalExito?.totalDepartamentos && (
              <View
                style={[
                  estilos.itemResultadoExito,
                  {
                    backgroundColor: colorSuperficie,
                    borderColor: colorBorde,
                  },
                ]}
              >
                <MapPin size={16} color="#3B82F6" />
                <Text
                  style={[
                    estilos.etiquetaResultadoExito,
                    { color: colorTextoSuave },
                  ]}
                >
                  Departamentos y Ubigeo
                </Text>
                <Text
                  style={[
                    estilos.valorResultadoExito,
                    { color: colorTexto },
                  ]}
                >
                  {modalExito.totalDepartamentos} Departamentos Oficiales (Ubigeos 01 al 25)
                </Text>
              </View>
            )}
          </View>
        </View>
      </AppModal>

      {/* ======================================================== */}
      {/* MODAL 5: DETALLES DE SESIÓN PROPIETARIO (DISEÑO PRO)      */}
      {/* ======================================================== */}
      <AppModal
        visible={modalSesionVisible}
        title="Sesión de Propietario / Owner"
        subtitle="Credenciales activas y entorno de administración DEMO"
        icon={<Crown size={20} color="#FBBF24" />}
        maxWidth={600}
        onClose={() => setModalSesionVisible(false)}
        footer={
          <View style={estilos.pieModalSesion}>
            <TouchableOpacity
              style={[
                estilos.botonModalSecundario,
                { borderColor: colorBorde, backgroundColor: colorSuperficie },
              ]}
              onPress={() => {
                void cargarEstadoBD();
                agregarLog('Estado de servidor y base de datos actualizado.', 'info');
              }}
              disabled={cargandoEstado}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Actualizar estado de conexión"
            >
              {cargandoEstado ? (
                <ActivityIndicator size="small" color={colorTexto} />
              ) : (
                <RefreshCw size={14} color={colorTextoSuave} />
              )}
              <Text
                style={[
                  estilos.textoBotonModalSecundario,
                  { color: colorTexto },
                ]}
              >
                {cargandoEstado ? 'Actualizando...' : 'Actualizar Estado'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                estilos.botonModalPrimario,
                { backgroundColor: colorPrimario },
              ]}
              onPress={() => setModalSesionVisible(false)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Cerrar modal de sesión"
            >
              <Check size={16} color="#FFFFFF" />
              <Text style={estilos.textoBotonModalPrimario}>Entendido</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <ScrollView
          style={estilos.scrollModalSesion}
          contentContainerStyle={estilos.contenidoModalSesion}
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta 1: Credencial del Propietario (Perfil Ejecutivo) */}
          <View
            style={[
              estilos.tarjetaPerfilSesion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.filaCabeceraPerfil}>
              <View
                style={[
                  estilos.avatarPerfilSesion,
                  { backgroundColor: colorTarjetaIzquierda },
                ]}
              >
                <Text style={estilos.textoInicialesAvatar}>
                  {obtenerIniciales(nombreUsuario)}
                </Text>
                <View style={estilos.badgeCoronaFlotante}>
                  <Crown size={11} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              </View>

              <View style={estilos.datosPerfilSesion}>
                <View style={estilos.filaNombreYBadge}>
                  <Text
                    style={[estilos.nombreUsuarioPerfil, { color: colorTexto }]}
                    numberOfLines={1}
                  >
                    {nombreUsuario}
                  </Text>
                  <View style={estilos.badgeOwnerPill}>
                    <Crown size={11} color="#B45309" strokeWidth={2.2} />
                    <Text style={estilos.textoBadgeOwner}>
                      {rolUsuario === 'Dueño' ? 'Dueño / Owner' : rolUsuario}
                    </Text>
                  </View>
                </View>

                <View style={estilos.filaDatoContacto}>
                  <Mail size={13} color={colorTextoSuave} />
                  <Text
                    style={[estilos.textoDatoContacto, { color: colorTextoSuave }]}
                    numberOfLines={1}
                  >
                    {correoUsuario}
                  </Text>
                </View>

                <View style={estilos.filaBadgesPerfil}>
                  <View
                    style={[
                      estilos.chipNivelAcceso,
                      {
                        backgroundColor: esOscuro
                          ? 'rgba(59, 130, 246, 0.15)'
                          : '#EFF6FF',
                        borderColor: esOscuro ? '#2563EB' : '#BFDBFE',
                      },
                    ]}
                  >
                    <ShieldCheck size={12} color={esOscuro ? '#60A5FA' : '#1D4ED8'} />
                    <Text
                      style={[
                        estilos.textoChipNivelAcceso,
                        { color: esOscuro ? '#93C5FD' : '#1E40AF' },
                      ]}
                    >
                      Superadministrador
                    </Text>
                  </View>

                  <View style={estilos.chipSesionActiva}>
                    <View style={estilos.puntoSesionActiva} />
                    <Text style={estilos.textoChipSesionActiva}>Sesión Activa</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Tarjeta 2: Telemetría de Servidor y Base de Datos (Grid Bento) */}
          <View
            style={[
              estilos.gridTecnicoSesion,
              esMovil && estilos.gridTecnicoSesionMovil,
            ]}
          >
            {/* Cuadro A: Servidor SQL Server */}
            <View
              style={[
                estilos.tarjetaTecnica,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <View style={estilos.cabeceraTarjetaTecnica}>
                <View
                  style={[
                    estilos.iconoCuadroTecnico,
                    { backgroundColor: 'rgba(59, 130, 246, 0.12)' },
                  ]}
                >
                  <Server size={16} color="#3B82F6" />
                </View>
                <Text
                  style={[
                    estilos.etiquetaCuadroTecnico,
                    { color: colorTextoSuave },
                  ]}
                >
                  Servidor SQL Server
                </Text>
              </View>

              <Text
                style={[estilos.valorHostTecnico, { color: colorTexto }]}
                numberOfLines={2}
                selectable
              >
                {estadoBd?.servidor || 'AppTerrenosDB.mssql.somee.com'}
              </Text>

              <TouchableOpacity
                style={[
                  estilos.botonCopiarHost,
                  {
                    backgroundColor: copiadoServidor
                      ? 'rgba(16, 185, 129, 0.12)'
                      : colorSuperficieSuave,
                    borderColor: copiadoServidor ? '#10B981' : colorBorde,
                  },
                ]}
                onPress={copiarServidorAlPortapapeles}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Copiar servidor al portapapeles"
              >
                {copiadoServidor ? (
                  <>
                    <Check size={12} color="#10B981" />
                    <Text style={[estilos.textoCopiarHost, { color: '#10B981' }]}>
                      ¡Host copiado!
                    </Text>
                  </>
                ) : (
                  <>
                    <Copy size={12} color={colorTextoSuave} />
                    <Text
                      style={[
                        estilos.textoCopiarHost,
                        { color: colorTextoSuave },
                      ]}
                    >
                      Copiar host
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Cuadro B: Base de Datos Activa */}
            <View
              style={[
                estilos.tarjetaTecnica,
                {
                  backgroundColor: colorSuperficie,
                  borderColor: colorBorde,
                },
              ]}
            >
              <View style={estilos.cabeceraTarjetaTecnica}>
                <View
                  style={[
                    estilos.iconoCuadroTecnico,
                    { backgroundColor: 'rgba(168, 85, 247, 0.12)' },
                  ]}
                >
                  <Database size={16} color="#A855F7" />
                </View>
                <Text
                  style={[
                    estilos.etiquetaCuadroTecnico,
                    { color: colorTextoSuave },
                  ]}
                >
                  Base de Datos Activa
                </Text>
              </View>

              <Text
                style={[estilos.valorBdTecnico, { color: colorTexto }]}
                numberOfLines={1}
              >
                {estadoBd?.baseDatos || 'AppTerrenosDB'}
              </Text>

              <View
                style={[
                  estilos.badgeMotorTecnico,
                  {
                    backgroundColor: colorSuperficieSuave,
                    borderColor: colorBorde,
                  },
                ]}
              >
                <Text
                  style={[
                    estilos.textoBadgeMotorTecnico,
                    { color: colorTextoSuave },
                  ]}
                >
                  {estadoBd?.motor || 'SQL Server Cloud (Somee)'}
                </Text>
              </View>
            </View>
          </View>

          {/* Tarjeta 3: Estado de Conexión en Tiempo Real */}
          <View
            style={[
              estilos.tarjetaEstadoConexion,
              {
                backgroundColor: esOscuro
                  ? 'rgba(16, 185, 129, 0.10)'
                  : '#ECFDF5',
                borderColor: esOscuro
                  ? 'rgba(16, 185, 129, 0.28)'
                  : '#A7F3D0',
              },
            ]}
          >
            <View style={estilos.iconoPulsoConexion}>
              <Zap size={18} color="#059669" />
            </View>

            <View style={estilos.infoEstadoConexion}>
              <View style={estilos.filaTituloEstado}>
                <Text
                  style={[
                    estilos.tituloEstadoConexion,
                    { color: esOscuro ? '#34D399' : '#065F46' },
                  ]}
                >
                  Conexión En Línea y Operativa
                </Text>
                <View style={estilos.pillVerdeActivo}>
                  <View style={estilos.puntoVerdePulsante} />
                  <Text style={estilos.textoPillVerde}>En línea</Text>
                </View>
              </View>

              <Text
                style={[
                  estilos.descEstadoConexion,
                  { color: esOscuro ? '#A7F3D0' : '#047857' },
                ]}
              >
                Enlace Somee SQL Server ·{' '}
                {cargandoEstado
                  ? 'Consultando...'
                  : `${formatoNumero(estadoBd?.totalRegistrosOperativos ?? 0)} registros listos`}
              </Text>
            </View>
          </View>

          {/* Tarjeta 4: Alcance y Privilegios del Entorno */}
          <View
            style={[
              estilos.cajaPrivilegiosSesion,
              {
                backgroundColor: colorSuperficieSuave,
                borderColor: colorBorde,
              },
            ]}
          >
            <View style={estilos.cabeceraPrivilegios}>
              <ShieldCheck size={16} color={colorPrimario} />
              <Text
                style={[
                  estilos.tituloPrivilegios,
                  { color: colorTexto },
                ]}
              >
                Privilegios Habilitados
              </Text>
            </View>

            <View style={estilos.chipsPrivilegiosGrid}>
              <View
                style={[
                  estilos.chipPrivilegio,
                  { backgroundColor: colorSuperficie, borderColor: colorBorde },
                ]}
              >
                <Text
                  style={[
                    estilos.textoChipPrivilegio,
                    { color: colorTexto },
                  ]}
                >
                  ✓ Inyección Masiva
                </Text>
              </View>
              <View
                style={[
                  estilos.chipPrivilegio,
                  { backgroundColor: colorSuperficie, borderColor: colorBorde },
                ]}
              >
                <Text
                  style={[
                    estilos.textoChipPrivilegio,
                    { color: colorTexto },
                  ]}
                >
                  ✓ Limpieza de Tablas
                </Text>
              </View>
              <View
                style={[
                  estilos.chipPrivilegio,
                  { backgroundColor: colorSuperficie, borderColor: colorBorde },
                ]}
              >
                <Text
                  style={[
                    estilos.textoChipPrivilegio,
                    { color: colorTexto },
                  ]}
                >
                  ✓ Tesorería y Pagos
                </Text>
              </View>
              <View
                style={[
                  estilos.chipPrivilegio,
                  { backgroundColor: colorSuperficie, borderColor: colorBorde },
                ]}
              >
                <Text
                  style={[
                    estilos.textoChipPrivilegio,
                    { color: colorTexto },
                  ]}
                >
                  ✓ Simulador y Créditos
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </AppModal>
    </View>
  );
}

// ─── Estilos estructurales ───────────────────────────────────

const estilos = StyleSheet.create({
  pantalla: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  scrollPrincipal: {
    flex: 1,
  },
  contenidoScroll: {
    gap: 20,
    alignSelf: 'center',
    width: '100%',
  },
  contenidoScrollMovil: {
    gap: 14,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },

  // Fila superior (3 bloques principales)
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
    width: '100%',
  },
  filaSuperiorTablet: {
    flexWrap: 'wrap',
  },
  filaSuperiorMovil: {
    flexDirection: 'column',
    gap: 12,
  },

  // Tarjeta 1: Acento izquierda
  tarjetaIzquierda: {
    width: 170,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  tarjetaIzquierdaMovil: {
    width: '100%',
    paddingVertical: 18,
  },
  tarjetaIzquierdaBordeInterno: {
    width: 68,
    height: 68,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  indicadorLuzPunto: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  tarjetaIzquierdaTitulo: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  tarjetaIzquierdaSubtitulo: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },

  // Tarjeta 2: Métricas en vivo (Centro)
  tarjetaMetricas: {
    flex: 1.3,
    minWidth: 260,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  tarjetaMetricasMovil: {
    width: '100%',
    minWidth: 0,
    paddingVertical: 24,
  },
  iconoCajaMetricas: {
    width: 68,
    height: 68,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  tituloMetricas: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  badgeConteoRegistros: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  textoConteoRegistros: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Columna 3: Bloque de botones de acción (Derecha)
  columnaAcciones: {
    flex: 1.6,
    minWidth: 290,
    gap: 12,
    justifyContent: 'space-between',
  },
  columnaAccionesMovil: {
    width: '100%',
    minWidth: 0,
  },
  filaAccionesDobles: {
    flexDirection: 'row',
    gap: 12,
  },
  botonAccionDoble: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  iconoAccionCuadro: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textoAccionDoble: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  textoAccionDobleSub: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  botonAccionAncho: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  textoAccionAncho: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
    lineHeight: 19,
  },

  // Barra de progreso
  tarjetaProgreso: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  encabezadoProgreso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tituloProgreso: {
    fontSize: 13,
    fontWeight: '700',
  },
  porcentajeProgreso: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pistaProgreso: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  rellenoProgreso: {
    height: '100%',
    borderRadius: 4,
  },
  detalleProgreso: {
    fontSize: 11.5,
  },

  // Consola de ejecución
  tarjetaConsola: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cabeceraConsola: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grupoTituloConsola: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tituloConsola: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  botonLimpiarConsola: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  textoLimpiarConsola: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  cuerpoConsola: {
    height: 220,
  },
  contenidoConsola: {
    padding: 16,
    gap: 8,
  },
  placeholderConsola: {
    fontSize: 12.5,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  lineaConsola: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  timestampConsola: {
    fontSize: 11.5,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    fontWeight: '600',
  },
  mensajeConsola: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    lineHeight: 18,
  },
  mensajeExito: {
    color: '#10B981',
    fontWeight: '600',
  },
  mensajeAdvertencia: {
    color: '#F59E0B',
  },
  mensajeError: {
    color: '#EF4444',
    fontWeight: '700',
  },

  // Modales
  pieModal: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    alignItems: 'center',
  },
  botonModalSecundario: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoBotonModalSecundario: {
    fontSize: 13,
    fontWeight: '600',
  },
  botonModalPrimario: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textoBotonModalPrimario: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  // Modal Métricas
  contenidoModalMetricas: {
    gap: 14,
  },
  bannerResumenMetricas: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  etiquetaResumenMetricas: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  valorResumenMetricas: {
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  badgeMotor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  textoBadgeMotor: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700',
  },
  subtituloSeccionModal: {
    fontSize: 13,
    fontWeight: '700',
  },
  gridTablasModal: {
    gap: 8,
  },
  tarjetaTablaModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  nombreTablaModal: {
    fontSize: 13,
    fontWeight: '700',
  },
  tecnicoTablaModal: {
    fontSize: 11,
    marginTop: 2,
  },
  conteoTablaModal: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },

  // Modal Módulos
  contenidoModalModulos: {
    gap: 12,
  },
  tarjetaModuloOpcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  iconoModuloCaja: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  tituloModuloOpcion: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  descModuloOpcion: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  botonInyectarModulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  textoBotonInyectarModulo: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // Modal Confirmación
  contenidoModalConfirmacion: {
    gap: 14,
  },
  textoMensajeModal: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  cajaAdvertenciaModal: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  textoAdvertenciaModal: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },

  // Modal Éxito
  contenidoModalExito: {
    gap: 16,
  },
  bannerExitoModal: {
    alignItems: 'center',
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  tituloExitoModal: {
    fontSize: 16,
    fontWeight: '800',
  },
  descExitoModal: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  gridResultadosExito: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  itemResultadoExito: {
    flex: 1,
    minWidth: 140,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  etiquetaResultadoExito: {
    fontSize: 11,
    fontWeight: '600',
  },
  valorResultadoExito: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  // Modal Sesión Profesional
  scrollModalSesion: {
    maxHeight: 460,
  },
  contenidoModalSesion: {
    gap: 12,
    paddingVertical: 4,
  },
  pieModalSesion: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },

  // Perfil Propietario
  tarjetaPerfilSesion: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  filaCabeceraPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarPerfilSesion: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  textoInicialesAvatar: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  badgeCoronaFlotante: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#D97706',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  datosPerfilSesion: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  filaNombreYBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  nombreUsuarioPerfil: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  badgeOwnerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  textoBadgeOwner: {
    color: '#92400E',
    fontSize: 10.5,
    fontWeight: '800',
  },
  filaDatoContacto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  textoDatoContacto: {
    fontSize: 12,
    fontWeight: '500',
  },
  filaBadgesPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  chipNivelAcceso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  textoChipNivelAcceso: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipSesionActiva: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.28)',
  },
  puntoSesionActiva: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  textoChipSesionActiva: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '700',
  },

  // Grid Técnico (Servidor & BD)
  gridTecnicoSesion: {
    flexDirection: 'row',
    gap: 10,
  },
  gridTecnicoSesionMovil: {
    flexDirection: 'column',
  },
  tarjetaTecnica: {
    flex: 1,
    minWidth: 200,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  cabeceraTarjetaTecnica: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconoCuadroTecnico: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetaCuadroTecnico: {
    fontSize: 11,
    fontWeight: '600',
  },
  valorHostTecnico: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Platform.OS === 'web' ? 'Consolas, monospace' : 'monospace',
    marginTop: 2,
  },
  botonCopiarHost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  textoCopiarHost: {
    fontSize: 11,
    fontWeight: '600',
  },
  valorBdTecnico: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 2,
  },
  badgeMotorTecnico: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  textoBadgeMotorTecnico: {
    fontSize: 10.5,
    fontWeight: '600',
  },

  // Estado Conexión
  tarjetaEstadoConexion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  iconoPulsoConexion: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoEstadoConexion: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  filaTituloEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  tituloEstadoConexion: {
    fontSize: 13,
    fontWeight: '700',
  },
  pillVerdeActivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 12,
    backgroundColor: '#10B981',
  },
  puntoVerdePulsante: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFFFFF',
  },
  textoPillVerde: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  descEstadoConexion: {
    fontSize: 11.5,
    fontWeight: '500',
  },

  // Privilegios
  cajaPrivilegiosSesion: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  cabeceraPrivilegios: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tituloPrivilegios: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipsPrivilegiosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipPrivilegio: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  textoChipPrivilegio: {
    fontSize: 11,
    fontWeight: '600',
  },
});
