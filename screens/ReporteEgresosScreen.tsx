import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useResponsive } from '../hooks/useResponsive';
import {
  Printer,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Calendar,
  Layers,
  FileText,
  ArrowUpDown,
  TrendingDown,
  DollarSign,
  Receipt,
  User,
  CreditCard,
  Building,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { api } from '../services/api';
import { Empresa, Egreso } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { PRINT_STYLES } from '../utils/print';
import { ControlFecha, obtenerFechaHoyDDMMYYYY } from '../components/ControlFecha';
import { VentanaModal } from '../components/ui/VentanaModal';

export interface ReporteEgresosScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export type TipoReporteEgreso = 'detallado' | 'consolidado';

interface EgresoConsolidado {
  fechaKey: string; // YYYY-MM-DD para ordenar
  fechaFormateada: string; // DD/MM/YYYY
  cantidad: number;
  totalMonto: number;
  porcentaje: number;
}

function parseFechaFlexible(str: any): Date | null {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
  const s = String(str).trim();
  if (!s) return null;

  // 1. DD/MM/YYYY o DD-MM-YYYY
  const m1 = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(s);
  if (m1) {
    let y = parseInt(m1[3], 10);
    if (y < 100) y += 2000;
    const m = parseInt(m1[2], 10) - 1;
    const d = parseInt(m1[1], 10);
    const hh = m1[4] ? parseInt(m1[4], 10) : 0;
    const mm = m1[5] ? parseInt(m1[5], 10) : 0;
    const ss = m1[6] ? parseInt(m1[6], 10) : 0;
    return new Date(y, m, d, hh, mm, ss);
  }

  // 2. YYYY-MM-DD
  const m2 = /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/.exec(s);
  if (m2) {
    const y = parseInt(m2[1], 10);
    const m = parseInt(m2[2], 10) - 1;
    const d = parseInt(m2[3], 10);
    const hh = m2[4] ? parseInt(m2[4], 10) : 0;
    const mm = m2[5] ? parseInt(m2[5], 10) : 0;
    const ss = m2[6] ? parseInt(m2[6], 10) : 0;
    return new Date(y, m, d, hh, mm, ss);
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function formatearFechaDDMMYYYY(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export const ReporteEgresosScreen: React.FC<ReporteEgresosScreenProps> = () => {
  const themeContext = useTheme();
  const isDark = (themeContext as any)?.isDark ?? false;
  const { isMobile } = useResponsive();

  const hoyStr = useMemo(() => obtenerFechaHoyDDMMYYYY(), []);
  const [fechaDesde, setFechaDesde] = useState<string>(hoyStr);
  const [fechaHasta, setFechaHasta] = useState<string>(hoyStr);
  const [tipoReporte, setTipoReporte] = useState<TipoReporteEgreso>('detallado');
  const [filtroTexto, setFiltroTexto] = useState<string>('');

  const [cargando, setCargando] = useState<boolean>(true);
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);

  // Paleta dinámica según modo
  const tokens = useMemo(
    () => ({
      fondo: isDark ? '#0F172A' : '#F1F5F9',
      card: isDark ? '#1E293B' : '#FFFFFF',
      cardSubtle: isDark ? '#182234' : '#F8FAFC',
      texto: isDark ? '#F8FAFC' : '#0F172A',
      textoSec: isDark ? '#94A3B8' : '#64748B',
      textoMuted: isDark ? '#64748B' : '#94A3B8',
      borde: isDark ? '#334155' : '#E2E8F0',
      bordeFuerte: isDark ? '#475569' : '#CBD5E1',
      primary: '#059669',
      primaryLight: isDark ? '#064E3B' : '#ECFDF5',
      primaryText: isDark ? '#6EE7B7' : '#047857',
      danger: '#EF4444',
      dangerLight: isDark ? '#451A1A' : '#FEE2E2',
      dangerText: isDark ? '#FCA5A5' : '#B91C1C',
      accent: '#3B82F6',
      accentLight: isDark ? '#1E3A8A' : '#EFF6FF',
    }),
    [isDark]
  );

  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true);
      const [empresaRes, egresosRes] = await Promise.all([
        api.getEmpresaPrincipal().catch(() => null),
        api.getEgresos().catch(() => [] as Egreso[]),
      ]);
      setEmpresa(empresaRes);
      setEgresos(Array.isArray(egresosRes) ? egresosRes : []);
    } catch (err: any) {
      VentanaModal.alerta('Error', 'No se pudieron cargar los datos de egresos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Aplicar filtro por rango de fechas
  const egresosFiltrados = useMemo(() => {
    const dDesde = parseFechaFlexible(fechaDesde);
    const dHasta = parseFechaFlexible(fechaHasta);

    let inicioTs = 0;
    let finTs = Infinity;

    if (dDesde) {
      const d = new Date(dDesde);
      d.setHours(0, 0, 0, 0);
      inicioTs = d.getTime();
    }

    if (dHasta) {
      const d = new Date(dHasta);
      d.setHours(23, 59, 59, 999);
      finTs = d.getTime();
    }

    const txt = filtroTexto.trim().toLowerCase();

    return egresos
      .filter((e) => {
        const fechaObj = parseFechaFlexible(e.fecha || e.fechaRegistro);
        if (fechaObj) {
          const ts = fechaObj.getTime();
          if (ts < inicioTs || ts > finTs) return false;
        }

        if (txt) {
          const desc = (e.descripcion || '').toLowerCase();
          const rec = (e.nombreReceptor || '').toLowerCase();
          const dni = (e.dniReceptor || '').toLowerCase();
          const op = (e.numeroOperacion || '').toLowerCase();
          const metodo = (e.tipoPago || '').toLowerCase();
          if (!desc.includes(txt) && !rec.includes(txt) && !dni.includes(txt) && !op.includes(txt) && !metodo.includes(txt)) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const dateA = parseFechaFlexible(a.fecha || a.fechaRegistro)?.getTime() || 0;
        const dateB = parseFechaFlexible(b.fecha || b.fechaRegistro)?.getTime() || 0;
        return dateB - dateA; // Más recientes primero
      });
  }, [egresos, fechaDesde, fechaHasta, filtroTexto]);

  // Cálculo de totales
  const totalMontoEgresos = useMemo(() => {
    return egresosFiltrados.reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
  }, [egresosFiltrados]);

  // Datos para reporte consolidado por fecha
  const egresosConsolidados = useMemo<EgresoConsolidado[]>(() => {
    const grupos: Record<string, { fechaFormateada: string; cantidad: number; totalMonto: number }> = {};

    egresosFiltrados.forEach((e) => {
      const d = parseFechaFlexible(e.fecha || e.fechaRegistro);
      let fechaKey = 'SIN-FECHA';
      let fechaFormateada = 'Sin Fecha';

      if (d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        fechaKey = `${y}-${m}-${day}`;
        fechaFormateada = `${day}/${m}/${y}`;
      }

      if (!grupos[fechaKey]) {
        grupos[fechaKey] = {
          fechaFormateada,
          cantidad: 0,
          totalMonto: 0,
        };
      }

      grupos[fechaKey].cantidad += 1;
      grupos[fechaKey].totalMonto += Number(e.monto) || 0;
    });

    const totalGeneral = totalMontoEgresos || 1;

    return Object.entries(grupos)
      .map(([key, val]) => ({
        fechaKey: key,
        fechaFormateada: val.fechaFormateada,
        cantidad: val.cantidad,
        totalMonto: val.totalMonto,
        porcentaje: (val.totalMonto / totalGeneral) * 100,
      }))
      .sort((a, b) => b.fechaKey.localeCompare(a.fechaKey));
  }, [egresosFiltrados, totalMontoEgresos]);

  // Accesos rápidos de rango
  const setPreset = (preset: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todo') => {
    const hoy = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatD = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

    if (preset === 'hoy') {
      const hStr = formatD(hoy);
      setFechaDesde(hStr);
      setFechaHasta(hStr);
    } else if (preset === 'ayer') {
      const ayer = new Date(hoy);
      ayer.setDate(hoy.getDate() - 1);
      const ayStr = formatD(ayer);
      setFechaDesde(ayStr);
      setFechaHasta(ayStr);
    } else if (preset === 'semana') {
      const inicio = new Date(hoy);
      const diaSem = hoy.getDay();
      const diff = diaSem === 0 ? 6 : diaSem - 1;
      inicio.setDate(hoy.getDate() - diff);
      setFechaDesde(formatD(inicio));
      setFechaHasta(formatD(hoy));
    } else if (preset === 'mes') {
      const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      const fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
      setFechaDesde(formatD(inicio));
      setFechaHasta(formatD(fin));
    } else if (preset === 'todo') {
      setFechaDesde('01/01/2020');
      setFechaHasta(formatD(hoy));
    }
  };

  // Función de exportación a Excel / CSV con BOM UTF-8
  const handleExportarExcel = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Aviso', 'La exportación a Excel está disponible en la versión web.');
      return;
    }

    if (egresosFiltrados.length === 0) {
      VentanaModal.alerta('Sin datos', 'No existen egresos registrados en el período seleccionado.');
      return;
    }

    let csvContent = '';
    const fechaHoy = new Date().toISOString().slice(0, 10);

    if (tipoReporte === 'detallado') {
      const lines: string[] = [
        '"N°","Fecha","Hora","Concepto / Descripcion","Beneficiario / Receptor","DNI","Metodo de Pago","N° Operacion","Monto (S/)"',
      ];
      egresosFiltrados.forEach((e, idx) => {
        const d = parseFechaFlexible(e.fecha || e.fechaRegistro);
        const fechaStr = d ? formatearFechaDDMMYYYY(d) : (e.fecha || '-');
        const horaStr = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '-';
        lines.push(
          `"${idx + 1}","${fechaStr}","${horaStr}","${(e.descripcion || '').replace(/"/g, '""')}","${(e.nombreReceptor || '').replace(/"/g, '""')}","${e.dniReceptor || '-'}","${e.tipoPago || 'Efectivo'}","${e.numeroOperacion || '-'}","${(Number(e.monto) || 0).toFixed(2)}"`
        );
      });
      lines.push(`"TOTAL EGRESOS","${egresosFiltrados.length} Registros","","","","","","","${totalMontoEgresos.toFixed(2)}"`);
      csvContent = '\uFEFF' + lines.join('\r\n');
    } else {
      const lines: string[] = ['"N°","Fecha","Cantidad Egresos","Total Monto (S/)","% Participacion"'];
      egresosConsolidados.forEach((c, idx) => {
        lines.push(
          `"${idx + 1}","${c.fechaFormateada}","${c.cantidad}","${c.totalMonto.toFixed(2)}","${c.porcentaje.toFixed(1)}%"`
        );
      });
      lines.push(`"TOTAL GENERAL CONSOLIDADO","","${egresosFiltrados.length} operaciones","${totalMontoEgresos.toFixed(2)}","100.0%"`);
      csvContent = '\uFEFF' + lines.join('\r\n');
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Reporte_Egresos_${tipoReporte.toUpperCase()}_${fechaHoy}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Función de impresión
  const handleImprimir = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Aviso', 'La impresión directa solo está disponible en la versión web.');
      return;
    }

    if (egresosFiltrados.length === 0) {
      VentanaModal.alerta('Sin datos', 'No existen egresos registrados en el período seleccionado.');
      return;
    }

    const ventana = window.open('', '_blank', 'width=1000,height=900');
    if (!ventana) {
      VentanaModal.alerta('Bloqueo emergente', 'El navegador bloqueó la ventana de impresión.');
      return;
    }

    const nombreEmpresa = empresa?.nombre || 'GEOVENTAS INMOBILIARIA S.A.C.';
    const rucEmpresa = empresa?.ruc ? `RUC: ${empresa.ruc}` : 'RUC: 20608541258';
    const dirEmpresa = empresa?.direccion || 'Oficina Principal';
    const telEmpresa = empresa?.telefono ? `Teléf: ${empresa.telefono}` : '';
    const nowStr = formatDateTime(new Date(), true);

    const tituloDoc =
      tipoReporte === 'detallado'
        ? 'REPORTE DE EGRESOS - DETALLADO'
        : 'REPORTE DE EGRESOS - CONSOLIDADO';

    let tablaHtml = '';

    if (tipoReporte === 'detallado') {
      const filas = egresosFiltrados
        .map((e, idx) => {
          const d = parseFechaFlexible(e.fecha || e.fechaRegistro);
          const fechaStr = d ? formatearFechaDDMMYYYY(d) : (e.fecha || '-');
          const horaStr = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';

          return `
            <tr>
              <td style="text-align: center; color: #64748B; font-size: 9.5px;">${idx + 1}</td>
              <td style="font-weight: 600; font-family: monospace; font-size: 9.5px; white-space: nowrap; color: #1E293B;">
                ${fechaStr} ${horaStr ? `<span style="font-size: 8px; color: #64748B;">${horaStr}</span>` : ''}
              </td>
              <td>
                <div style="font-weight: 600; color: #0F172A; font-size: 10px;">${e.descripcion || 'Sin descripción'}</div>
              </td>
              <td>
                <div style="font-weight: 600; color: #1E293B; font-size: 9.5px;">${e.nombreReceptor || '-'}</div>
                ${e.dniReceptor ? `<div style="font-size: 8.5px; color: #64748B;">DNI: ${e.dniReceptor}</div>` : ''}
              </td>
              <td>
                <div style="font-size: 9.5px; color: #334155; font-weight: 500;">${e.tipoPago || 'Efectivo'}</div>
                ${e.numeroOperacion ? `<div style="font-size: 8px; color: #64748B;">Op: ${e.numeroOperacion}</div>` : ''}
              </td>
              <td style="text-align: right; font-weight: 700; color: #991B1B; font-size: 10px;">
                -${formatCurrency(Number(e.monto) || 0)}
              </td>
            </tr>
          `;
        })
        .join('');

      tablaHtml = `
        <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
          <thead>
            <tr style="background: #F1F5F9; border-bottom: 2px solid #CBD5E1;">
              <th style="padding: 6px; text-align: center; font-size: 9px; width: 30px;">#</th>
              <th style="padding: 6px; text-align: left; font-size: 9px; width: 110px;">FECHA</th>
              <th style="padding: 6px; text-align: left; font-size: 9px;">CONCEPTO / DESCRIPCIÓN</th>
              <th style="padding: 6px; text-align: left; font-size: 9px; width: 180px;">BENEFICIARIO / RECEPTOR</th>
              <th style="padding: 6px; text-align: left; font-size: 9px; width: 120px;">MÉTODO DE PAGO</th>
              <th style="padding: 6px; text-align: right; font-size: 9px; width: 100px;">MONTO (S/)</th>
            </tr>
          </thead>
          <tbody>
            ${filas}
          </tbody>
          <tfoot>
            <tr style="background: #FEF2F2; border-top: 2px solid #EF4444; font-weight: 800;">
              <td colspan="5" style="padding: 8px 10px; text-align: right; font-size: 10px; color: #991B1B;">
                TOTAL EGRESOS DEL PERÍODO (${egresosFiltrados.length} REGISTROS):
              </td>
              <td style="padding: 8px 10px; text-align: right; font-size: 11px; color: #991B1B;">
                -${formatCurrency(totalMontoEgresos)}
              </td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      // Consolidado
      const filas = egresosConsolidados
        .map((c, idx) => {
          return `
            <tr>
              <td style="text-align: center; color: #64748B; font-size: 9.5px;">${idx + 1}</td>
              <td style="font-weight: 700; font-family: monospace; font-size: 10px; color: #1E293B;">
                ${c.fechaFormateada}
              </td>
              <td style="text-align: center; font-size: 10px; font-weight: 600; color: #334155;">
                ${c.cantidad} ${c.cantidad === 1 ? 'egreso' : 'egresos'}
              </td>
              <td style="text-align: right; font-weight: 700; color: #991B1B; font-size: 10px;">
                -${formatCurrency(c.totalMonto)}
              </td>
              <td style="text-align: right; font-size: 9.5px; color: #64748B;">
                ${c.porcentaje.toFixed(1)}%
              </td>
            </tr>
          `;
        })
        .join('');

      tablaHtml = `
        <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
          <thead>
            <tr style="background: #F1F5F9; border-bottom: 2px solid #CBD5E1;">
              <th style="padding: 6px; text-align: center; font-size: 9px; width: 35px;">#</th>
              <th style="padding: 6px; text-align: left; font-size: 9px; width: 140px;">FECHA</th>
              <th style="padding: 6px; text-align: center; font-size: 9px; width: 120px;">CANTIDAD EGRESOS</th>
              <th style="padding: 6px; text-align: right; font-size: 9px; width: 140px;">TOTAL MONTO (S/)</th>
              <th style="padding: 6px; text-align: right; font-size: 9px; width: 90px;">% PARTICIPACIÓN</th>
            </tr>
          </thead>
          <tbody>
            ${filas}
          </tbody>
          <tfoot>
            <tr style="background: #FEF2F2; border-top: 2px solid #EF4444; font-weight: 800;">
              <td colspan="2" style="padding: 8px 10px; text-align: right; font-size: 10px; color: #991B1B;">
                TOTAL GENERAL CONSOLIDADO:
              </td>
              <td style="padding: 8px 10px; text-align: center; font-size: 10px; color: #991B1B;">
                ${egresosFiltrados.length} operaciones
              </td>
              <td style="padding: 8px 10px; text-align: right; font-size: 11px; color: #991B1B;">
                -${formatCurrency(totalMontoEgresos)}
              </td>
              <td style="padding: 8px 10px; text-align: right; font-size: 10px; color: #991B1B;">
                100.0%
              </td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    ventana.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${tituloDoc} - ${fechaDesde} al ${fechaHasta}</title>
        <style>
          ${PRINT_STYLES}
          @page { size: A4; margin: 12mm 10mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0F172A; background: #FFF; margin: 0; padding: 15px; }
          .header-box { border-bottom: 2px solid #0F172A; padding-bottom: 8px; margin-bottom: 12px; }
          .doc-title { text-align: center; font-size: 15px; font-weight: 800; color: #0F172A; letter-spacing: 0.5px; margin: 8px 0 2px 0; }
          .doc-subtitle { text-align: center; font-size: 11px; color: #64748B; font-weight: 600; margin-bottom: 10px; }
          .kpi-row { display: flex; gap: 12px; margin: 12px 0; }
          .kpi-card { flex: 1; border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px 12px; background: #F8FAFC; }
          .kpi-lbl { font-size: 9px; color: #64748B; text-transform: uppercase; font-weight: 700; }
          .kpi-val { font-size: 14px; font-weight: 800; color: #0F172A; margin-top: 2px; }
          .firma-box { display: flex; justify-content: space-between; margin-top: 50px; padding: 0 40px; page-break-inside: avoid; }
          .firma-col { width: 220px; text-align: center; border-top: 1px solid #64748B; padding-top: 5px; font-size: 9.5px; font-weight: 700; color: #334155; }
          td, th { padding: 6px 8px; font-size: 9px; border-bottom: 1px solid #E2E8F0; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <table style="width: 100%; border: none;">
            <tr>
              <td style="border: none; padding: 0;">
                <div style="font-size: 14px; font-weight: 800; color: #0F172A;">${nombreEmpresa}</div>
                <div style="font-size: 9.5px; color: #475569;">${rucEmpresa} • ${dirEmpresa} ${telEmpresa ? `• ${telEmpresa}` : ''}</div>
              </td>
              <td style="border: none; padding: 0; text-align: right;">
                <div style="font-size: 9px; color: #64748B;">Fecha de Emisión:</div>
                <div style="font-size: 10px; font-weight: 700; color: #0F172A;">${nowStr}</div>
              </td>
            </tr>
          </table>
        </div>

        <div class="doc-title">${tituloDoc}</div>
        <div class="doc-subtitle">Período de consulta: Desde <b>${fechaDesde}</b> hasta <b>${fechaHasta}</b></div>

        <div class="kpi-row">
          <div class="kpi-card" style="border-left: 4px solid #EF4444; background: #FEF2F2;">
            <div class="kpi-lbl" style="color: #991B1B;">Total de Egresos</div>
            <div class="kpi-val" style="color: #991B1B;">-${formatCurrency(totalMontoEgresos)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-lbl">Operaciones / Gastos</div>
            <div class="kpi-val">${egresosFiltrados.length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-lbl">Modalidad de Informe</div>
            <div class="kpi-val" style="font-size: 12px; text-transform: uppercase;">${tipoReporte}</div>
          </div>
        </div>

        ${tablaHtml}

        <div class="firma-box">
          <div class="firma-col">
            <div>V° B° Tesorería / Caja</div>
            <div style="font-size: 8px; color: #94A3B8; font-weight: 400; margin-top: 2px;">Responsable de Turno</div>
          </div>
          <div class="firma-col">
            <div>Gerencia / Administración</div>
            <div style="font-size: 8px; color: #94A3B8; font-weight: 400; margin-top: 2px;">Aprobación y Liquidación</div>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          }
        </script>
      </body>
      </html>
    `);
    ventana.document.close();
  };

  return (
    <View style={[styles.contenedor, { backgroundColor: tokens.fondo }]}>
      {/* BARRA SUPERIOR */}
      <View style={[styles.headerBar, { backgroundColor: tokens.card, borderBottomColor: tokens.borde }]}>
        <View style={styles.headerInfo}>
          <View style={[styles.headerIconWrap, { backgroundColor: tokens.dangerLight }]}>
            <TrendingDown size={22} color={tokens.danger} />
          </View>
          <View>
            <Text style={[styles.headerTitulo, { color: tokens.texto }]}>Reporte de Egresos</Text>
            <Text style={[styles.headerSubtitulo, { color: tokens.textoSec }]}>
              Control, auditoría e impresión de gastos y salidas de caja
            </Text>
          </View>
        </View>

        <View style={styles.headerAcciones}>
          <TouchableOpacity
            style={[styles.btnAccionSecundario, { borderColor: tokens.borde, backgroundColor: tokens.cardSubtle }]}
            onPress={cargarDatos}
            disabled={cargando}
          >
            <RefreshCw size={16} color={tokens.texto} style={cargando ? styles.spin : undefined} />
            {!isMobile && <Text style={[styles.btnAccionSecTexto, { color: tokens.texto }]}>Actualizar</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnExportarExcel, { borderColor: '#107C41', backgroundColor: '#F0FDF4' }]}
            onPress={handleExportarExcel}
          >
            <FileSpreadsheet size={16} color="#107C41" />
            <Text style={[styles.btnExportarExcelTexto, { color: '#107C41' }]}>Exportar a Excel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnImprimir, { backgroundColor: tokens.primary }]}
            onPress={handleImprimir}
          >
            <Printer size={16} color="#FFFFFF" />
            <Text style={styles.btnImprimirTexto}>Imprimir Reporte</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* TARJETA DE FILTROS Y CONTROLES */}
        <View style={[styles.filtroCard, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
          <View style={styles.filtrosRow}>
            {/* Control Fecha Desde */}
            <View style={styles.campoFechaWrap}>
              <ControlFecha
                label="Fecha Desde"
                value={fechaDesde}
                onChangeText={setFechaDesde}
                placeholder="dd/mm/yyyy"
                defaultToday={true}
              />
            </View>

            {/* Control Fecha Hasta */}
            <View style={styles.campoFechaWrap}>
              <ControlFecha
                label="Fecha Hasta"
                value={fechaHasta}
                onChangeText={setFechaHasta}
                placeholder="dd/mm/yyyy"
                defaultToday={true}
              />
            </View>

            {/* Selector de Modalidad: Detallado / Consolidado */}
            <View style={styles.tipoReporteWrap}>
              <Text style={[styles.inputLabel, { color: tokens.textoSec }]}>Modalidad de Reporte</Text>
              <View style={[styles.tipoSelector, { backgroundColor: tokens.cardSubtle, borderColor: tokens.borde }]}>
                <TouchableOpacity
                  style={[
                    styles.tipoBtn,
                    tipoReporte === 'detallado' && { backgroundColor: tokens.primary },
                  ]}
                  onPress={() => setTipoReporte('detallado')}
                >
                  <FileText
                    size={14}
                    color={tipoReporte === 'detallado' ? '#FFFFFF' : tokens.textoSec}
                  />
                  <Text
                    style={[
                      styles.tipoBtnTexto,
                      { color: tipoReporte === 'detallado' ? '#FFFFFF' : tokens.textoSec },
                    ]}
                  >
                    Detallado
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tipoBtn,
                    tipoReporte === 'consolidado' && { backgroundColor: tokens.primary },
                  ]}
                  onPress={() => setTipoReporte('consolidado')}
                >
                  <Layers
                    size={14}
                    color={tipoReporte === 'consolidado' ? '#FFFFFF' : tokens.textoSec}
                  />
                  <Text
                    style={[
                      styles.tipoBtnTexto,
                      { color: tipoReporte === 'consolidado' ? '#FFFFFF' : tokens.textoSec },
                    ]}
                  >
                    Consolidado
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Botón Buscar */}
            <View style={styles.btnBuscarWrap}>
              <TouchableOpacity
                style={[styles.btnBuscar, { backgroundColor: tokens.accent }]}
                onPress={cargarDatos}
              >
                <Search size={16} color="#FFFFFF" />
                <Text style={styles.btnBuscarTexto}>Buscar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Accesos rápidos y búsqueda rápida */}
          <View style={styles.presetRow}>
            <View style={styles.presetsBtns}>
              {(['hoy', 'ayer', 'semana', 'mes', 'todo'] as const).map((p) => {
                const label =
                  p === 'hoy'
                    ? 'Hoy'
                    : p === 'ayer'
                    ? 'Ayer'
                    : p === 'semana'
                    ? 'Esta semana'
                    : p === 'mes'
                    ? 'Este mes'
                    : 'Todo';
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.presetBadge,
                      { borderColor: tokens.borde, backgroundColor: tokens.cardSubtle },
                    ]}
                    onPress={() => setPreset(p)}
                  >
                    <Text style={[styles.presetBadgeText, { color: tokens.textoSec }]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Búsqueda por texto libre */}
            <View style={[styles.searchBox, isMobile && { minWidth: 0, width: '100%' }, { borderColor: tokens.borde, backgroundColor: tokens.cardSubtle }]}>
              <Search size={14} color={tokens.textoMuted} />
              <TextInput
                style={[styles.searchInput, { color: tokens.texto }]}
                placeholder="Filtrar por concepto, receptor, DNI u op..."
                placeholderTextColor={tokens.textoMuted}
                value={filtroTexto}
                onChangeText={setFiltroTexto}
              />
            </View>
          </View>
        </View>

        {/* TARJETAS DE RESUMEN (KPIS) */}
        <View style={styles.kpisGrid}>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: tokens.card, borderColor: tokens.borde, borderLeftColor: tokens.danger },
            ]}
          >
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiTitulo, { color: tokens.textoSec }]}>Total Egresos</Text>
              <View style={[styles.kpiIcon, { backgroundColor: tokens.dangerLight }]}>
                <DollarSign size={18} color={tokens.danger} />
              </View>
            </View>
            <Text style={[styles.kpiValor, { color: tokens.danger }]}>
              -{formatCurrency(totalMontoEgresos)}
            </Text>
            <Text style={[styles.kpiSub, { color: tokens.textoMuted }]}>
              Rango: {fechaDesde} al {fechaHasta}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiTitulo, { color: tokens.textoSec }]}>Cantidad de Registros</Text>
              <View style={[styles.kpiIcon, { backgroundColor: tokens.primaryLight }]}>
                <Receipt size={18} color={tokens.primary} />
              </View>
            </View>
            <Text style={[styles.kpiValor, { color: tokens.texto }]}>
              {egresosFiltrados.length}
            </Text>
            <Text style={[styles.kpiSub, { color: tokens.textoMuted }]}>
              {tipoReporte === 'detallado' ? 'Gastos individuales' : `${egresosConsolidados.length} fechas agrupadas`}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiTitulo, { color: tokens.textoSec }]}>Gasto Promedio</Text>
              <View style={[styles.kpiIcon, { backgroundColor: tokens.accentLight }]}>
                <TrendingDown size={18} color={tokens.accent} />
              </View>
            </View>
            <Text style={[styles.kpiValor, { color: tokens.texto }]}>
              {formatCurrency(
                egresosFiltrados.length > 0 ? totalMontoEgresos / egresosFiltrados.length : 0
              )}
            </Text>
            <Text style={[styles.kpiSub, { color: tokens.textoMuted }]}>Por comprobante/registro</Text>
          </View>
        </View>

        {/* CONTENEDOR DE TABLA DE DATOS */}
        <View style={[styles.tablaCard, { backgroundColor: tokens.card, borderColor: tokens.borde }]}>
          <View style={[styles.tablaHeaderBar, { borderBottomColor: tokens.borde }]}>
            <View>
              <Text style={[styles.tablaTitulo, { color: tokens.texto }]}>
                {tipoReporte === 'detallado' ? 'Listado Detallado de Egresos' : 'Resumen Consolidado por Fecha'}
              </Text>
              <Text style={[styles.tablaSubtitulo, { color: tokens.textoSec }]}>
                {tipoReporte === 'detallado'
                  ? 'Cada salida de dinero con su beneficiario y método de pago'
                  : 'Total gastado agrupado día a día'}
              </Text>
            </View>

            <View style={[styles.badgeModalidad, { backgroundColor: tokens.primaryLight }]}>
              <Text style={[styles.badgeModalidadTexto, { color: tokens.primaryText }]}>
                {tipoReporte.toUpperCase()}
              </Text>
            </View>
          </View>

          {cargando ? (
            <View style={styles.centroVacio}>
              <ActivityIndicator size="large" color={tokens.primary} />
              <Text style={[styles.txtVacio, { color: tokens.textoSec, marginTop: 12 }]}>
                Cargando registros de egresos...
              </Text>
            </View>
          ) : egresosFiltrados.length === 0 ? (
            <View style={styles.centroVacio}>
              <AlertCircle size={40} color={tokens.textoMuted} />
              <Text style={[styles.txtVacioTitulo, { color: tokens.texto }]}>
                No se encontraron egresos
              </Text>
              <Text style={[styles.txtVacio, { color: tokens.textoSec }]}>
                No existen registros en el rango seleccionado ({fechaDesde} al {fechaHasta}).
              </Text>
            </View>
          ) : tipoReporte === 'detallado' ? (
            isMobile ? (
              <View style={styles.listaTarjetasMovil}>
                {egresosFiltrados.map((item, index) => {
                  const d = parseFechaFlexible(item.fecha || item.fechaRegistro);
                  const fechaStr = d ? formatearFechaDDMMYYYY(d) : (item.fecha || '-');
                  const horaStr = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';

                  return (
                    <View
                      key={item.id || index}
                      style={[
                        styles.tarjetaMovil,
                        { backgroundColor: tokens.card, borderColor: tokens.borde },
                      ]}
                    >
                      <View style={styles.tarjetaMovilCabecera}>
                        <View style={styles.tarjetaMovilTituloWrap}>
                          <Text style={[styles.tdBold, { color: tokens.texto }]}>
                            {item.descripcion || 'Sin descripción'}
                          </Text>
                          <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>
                            #{index + 1} · {fechaStr}{horaStr ? ` ${horaStr}` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.tdMonto, { color: tokens.danger }]}>
                          -{formatCurrency(Number(item.monto) || 0)}
                        </Text>
                      </View>

                      <View style={[styles.tarjetaMovilDetalles, { borderTopColor: tokens.borde }]}>
                        <View style={styles.tarjetaMovilDato}>
                          <Text style={[styles.tarjetaMovilEtiqueta, { color: tokens.textoSec }]}>Beneficiario</Text>
                          <Text style={[styles.td, { color: tokens.texto, fontWeight: '500' }]}>
                            {item.nombreReceptor || '-'}
                          </Text>
                          {!!item.dniReceptor && (
                            <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>
                              DNI: {item.dniReceptor}
                            </Text>
                          )}
                        </View>
                        <View style={styles.tarjetaMovilDato}>
                          <Text style={[styles.tarjetaMovilEtiqueta, { color: tokens.textoSec }]}>Método de pago</Text>
                          <Text style={[styles.td, { color: tokens.texto }]}>
                            {item.tipoPago || 'Efectivo'}
                          </Text>
                          {!!item.numeroOperacion && (
                            <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>
                              Op: {item.numeroOperacion}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}

                <View style={[styles.tarjetaTotalMovil, { backgroundColor: tokens.cardSubtle, borderColor: tokens.bordeFuerte }]}>
                  <Text style={[styles.tdFooterLbl, { color: tokens.texto, flex: 1 }]}>
                    TOTAL EGRESOS ({egresosFiltrados.length})
                  </Text>
                  <Text style={[styles.tdFooterTotal, { color: tokens.danger }]}>
                    -{formatCurrency(totalMontoEgresos)}
                  </Text>
                </View>
              </View>
            ) : (
            // ================= MODO DETALLADO =================
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ minWidth: '100%' }}>
              <View style={styles.tablaWrap}>
                {/* Encabezado */}
                <View style={[styles.trHeader, { backgroundColor: tokens.cardSubtle, borderBottomColor: tokens.borde }]}>
                  <Text style={[styles.th, styles.colIdx, { color: tokens.textoSec }]}>#</Text>
                  <Text style={[styles.th, styles.colFecha, { color: tokens.textoSec }]}>FECHA</Text>
                  <Text style={[styles.th, styles.colDesc, { color: tokens.textoSec }]}>CONCEPTO / DESCRIPCIÓN</Text>
                  <Text style={[styles.th, styles.colReceptor, { color: tokens.textoSec }]}>BENEFICIARIO / RECEPTOR</Text>
                  <Text style={[styles.th, styles.colMetodo, { color: tokens.textoSec }]}>MÉTODO DE PAGO</Text>
                  <Text style={[styles.th, styles.colMonto, { color: tokens.textoSec, textAlign: 'right' }]}>MONTO (S/)</Text>
                </View>

                {/* Filas */}
                {egresosFiltrados.map((item, index) => {
                  const d = parseFechaFlexible(item.fecha || item.fechaRegistro);
                  const fechaStr = d ? formatearFechaDDMMYYYY(d) : (item.fecha || '-');
                  const horaStr = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';

                  return (
                    <View
                      key={item.id || index}
                      style={[
                        styles.tr,
                        { borderBottomColor: tokens.borde },
                        index % 2 === 1 && { backgroundColor: tokens.cardSubtle },
                      ]}
                    >
                      <Text style={[styles.td, styles.colIdx, { color: tokens.textoMuted }]}>{index + 1}</Text>
                      <View style={[styles.colFecha]}>
                        <Text style={[styles.tdBold, { color: tokens.texto }]}>{fechaStr}</Text>
                        {!!horaStr && <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>{horaStr}</Text>}
                      </View>
                      <View style={[styles.colDesc]}>
                        <Text style={[styles.tdBold, { color: tokens.texto }]}>{item.descripcion || 'Sin descripción'}</Text>
                      </View>
                      <View style={[styles.colReceptor]}>
                        <Text style={[styles.td, { color: tokens.texto, fontWeight: '500' }]}>
                          {item.nombreReceptor || '-'}
                        </Text>
                        {!!item.dniReceptor && (
                          <Text style={[styles.tdPequeno, { color: tokens.textoSec }]}>
                            DNI: {item.dniReceptor}
                          </Text>
                        )}
                      </View>
                      <View style={[styles.colMetodo]}>
                        <Text style={[styles.td, { color: tokens.texto }]}>{item.tipoPago || 'Efectivo'}</Text>
                        {!!item.numeroOperacion && (
                          <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>
                            Op: {item.numeroOperacion}
                          </Text>
                        )}
                      </View>
                      <View style={[styles.colMonto, { alignItems: 'flex-end' }]}>
                        <Text style={[styles.tdMonto, { color: tokens.danger }]}>
                          -{formatCurrency(Number(item.monto) || 0)}
                        </Text>
                      </View>
                    </View>
                  );
                })}

                {/* Pie de tabla */}
                <View style={[styles.trFooter, { backgroundColor: tokens.cardSubtle, borderTopColor: tokens.bordeFuerte }]}>
                  <Text style={[styles.tdFooterLbl, { color: tokens.texto, flex: 1 }]}>
                    TOTAL EGRESOS ({egresosFiltrados.length} REGISTROS):
                  </Text>
                  <Text style={[styles.tdFooterTotal, { color: tokens.danger }]}>
                    -{formatCurrency(totalMontoEgresos)}
                  </Text>
                </View>
              </View>
            </ScrollView>
            )
          ) : isMobile ? (
            <View style={styles.listaTarjetasMovil}>
              {egresosConsolidados.map((item, index) => (
                <View
                  key={item.fechaKey || index}
                  style={[
                    styles.tarjetaMovil,
                    { backgroundColor: tokens.card, borderColor: tokens.borde },
                  ]}
                >
                  <View style={styles.tarjetaMovilCabecera}>
                    <View style={styles.tarjetaMovilTituloWrap}>
                      <Text style={[styles.tdBold, { color: tokens.texto }]}>
                        {item.fechaFormateada}
                      </Text>
                      <Text style={[styles.tdPequeno, { color: tokens.textoMuted }]}>
                        #{index + 1} · {item.cantidad} {item.cantidad === 1 ? 'egreso' : 'egresos'}
                      </Text>
                    </View>
                    <Text style={[styles.tdMonto, { color: tokens.danger }]}>
                      -{formatCurrency(item.totalMonto)}
                    </Text>
                  </View>
                  <View style={[styles.tarjetaMovilPie, { borderTopColor: tokens.borde }]}>
                    <Text style={[styles.tarjetaMovilEtiqueta, { color: tokens.textoSec }]}>
                      Participación del total
                    </Text>
                    <Text style={[styles.tdBold, { color: tokens.texto }]}>
                      {item.porcentaje.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              ))}

              <View style={[styles.tarjetaTotalMovil, { backgroundColor: tokens.cardSubtle, borderColor: tokens.bordeFuerte }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tdFooterLbl, { color: tokens.texto }]}>
                    TOTAL GENERAL CONSOLIDADO
                  </Text>
                  <Text style={[styles.tdPequeno, { color: tokens.textoSec }]}>
                    {egresosFiltrados.length} operaciones · 100.0%
                  </Text>
                </View>
                <Text style={[styles.tdFooterTotal, { color: tokens.danger }]}>
                  -{formatCurrency(totalMontoEgresos)}
                </Text>
              </View>
            </View>
          ) : (
            // ================= MODO CONSOLIDADO =================
            <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={{ minWidth: '100%' }}>
              <View style={styles.tablaWrap}>
                {/* Encabezado */}
                <View style={[styles.trHeader, { backgroundColor: tokens.cardSubtle, borderBottomColor: tokens.borde }]}>
                  <Text style={[styles.th, styles.colIdx, { color: tokens.textoSec }]}>#</Text>
                  <Text style={[styles.th, { width: 180 }, { color: tokens.textoSec }]}>FECHA</Text>
                  <Text style={[styles.th, { width: 160, textAlign: 'center' }, { color: tokens.textoSec }]}>CANTIDAD OPERACIONES</Text>
                  <Text style={[styles.th, { width: 180, textAlign: 'right' }, { color: tokens.textoSec }]}>TOTAL MONTO (S/)</Text>
                  <Text style={[styles.th, { width: 140, textAlign: 'right' }, { color: tokens.textoSec }]}>% PARTICIPACIÓN</Text>
                </View>

                {/* Filas */}
                {egresosConsolidados.map((item, index) => (
                  <View
                    key={item.fechaKey || index}
                    style={[
                      styles.tr,
                      { borderBottomColor: tokens.borde },
                      index % 2 === 1 && { backgroundColor: tokens.cardSubtle },
                    ]}
                  >
                    <Text style={[styles.td, styles.colIdx, { color: tokens.textoMuted }]}>{index + 1}</Text>
                    <View style={{ width: 180 }}>
                      <Text style={[styles.tdBold, { color: tokens.texto }]}>{item.fechaFormateada}</Text>
                    </View>
                    <View style={{ width: 160, alignItems: 'center' }}>
                      <View style={[styles.badgeCantidad, { backgroundColor: tokens.cardSubtle, borderColor: tokens.borde }]}>
                        <Text style={[styles.badgeCantidadTexto, { color: tokens.texto }]}>
                          {item.cantidad} {item.cantidad === 1 ? 'egreso' : 'egresos'}
                        </Text>
                      </View>
                    </View>
                    <View style={{ width: 180, alignItems: 'flex-end' }}>
                      <Text style={[styles.tdMonto, { color: tokens.danger }]}>
                        -{formatCurrency(item.totalMonto)}
                      </Text>
                    </View>
                    <View style={{ width: 140, alignItems: 'flex-end' }}>
                      <Text style={[styles.td, { color: tokens.textoSec }]}>
                        {item.porcentaje.toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                ))}

                {/* Pie de tabla */}
                <View style={[styles.trFooter, { backgroundColor: tokens.cardSubtle, borderTopColor: tokens.bordeFuerte }]}>
                  <Text style={[styles.tdFooterLbl, { color: tokens.texto, width: 220 }]}>
                    TOTAL GENERAL CONSOLIDADO:
                  </Text>
                  <Text style={[styles.tdFooterLbl, { color: tokens.textoSec, width: 160, textAlign: 'center' }]}>
                    {egresosFiltrados.length} operaciones
                  </Text>
                  <Text style={[styles.tdFooterTotal, { color: tokens.danger, width: 180, textAlign: 'right' }]}>
                    -{formatCurrency(totalMontoEgresos)}
                  </Text>
                  <Text style={[styles.tdFooterLbl, { color: tokens.textoSec, width: 140, textAlign: 'right' }]}>
                    100.0%
                  </Text>
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default ReporteEgresosScreen;

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
  },
  headerBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitulo: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSubtitulo: {
    fontSize: 12,
    marginTop: 2,
  },
  headerAcciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnAccionSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnAccionSecTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  btnImprimir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  btnImprimirTexto: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  filtroCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  filtrosRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 12,
  },
  campoFechaWrap: {
    flex: 1,
    minWidth: 180,
  },
  tipoReporteWrap: {
    minWidth: 220,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  tipoSelector: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
  },
  tipoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  tipoBtnTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  btnBuscarWrap: {
    justifyContent: 'flex-end',
  },
  btnBuscar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnBuscarTexto: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.15)',
  },
  presetsBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  presetBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    minWidth: 260,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    padding: 0,
  },
  kpisGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  kpiCard: {
    flex: 1,
    minWidth: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
    padding: 16,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiTitulo: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  kpiIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValor: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 4,
  },
  tablaCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tablaHeaderBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tablaTitulo: {
    fontSize: 15,
    fontWeight: '800',
  },
  tablaSubtitulo: {
    fontSize: 11,
    marginTop: 2,
  },
  badgeModalidad: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeModalidadTexto: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tablaWrap: {
    minWidth: 880,
    width: '100%',
  },
  listaTarjetasMovil: {
    padding: 12,
    gap: 10,
  },
  tarjetaMovil: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  tarjetaMovilCabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  tarjetaMovilTituloWrap: {
    flex: 1,
    minWidth: 0,
  },
  tarjetaMovilDetalles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tarjetaMovilDato: {
    flex: 1,
    minWidth: '45%',
  },
  tarjetaMovilEtiqueta: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  tarjetaMovilPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tarjetaTotalMovil: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  trHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  th: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  td: {
    fontSize: 12,
  },
  tdBold: {
    fontSize: 12,
    fontWeight: '700',
  },
  tdPequeno: {
    fontSize: 10,
    marginTop: 1,
  },
  tdMonto: {
    fontSize: 12,
    fontWeight: '800',
  },
  colIdx: {
    width: 35,
    textAlign: 'center',
  },
  colFecha: {
    width: 120,
  },
  colDesc: {
    flex: 1,
    minWidth: 200,
    paddingRight: 10,
  },
  colReceptor: {
    width: 190,
    paddingRight: 10,
  },
  colMetodo: {
    width: 150,
  },
  colMonto: {
    width: 130,
  },
  trFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderTopWidth: 2,
  },
  tdFooterLbl: {
    fontSize: 12,
    fontWeight: '800',
  },
  tdFooterTotal: {
    fontSize: 14,
    fontWeight: '900',
  },
  badgeCantidad: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeCantidadTexto: {
    fontSize: 11,
    fontWeight: '600',
  },
  centroVacio: {
    paddingVertical: 45,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtVacioTitulo: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  txtVacio: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  spin: {
    transform: [{ rotate: '45deg' }],
  },
  btnExportarExcel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnExportarExcelTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
});

