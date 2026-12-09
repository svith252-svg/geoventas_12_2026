import { VentanaModal } from '../components/ui/VentanaModal';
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
  Alert,
  useWindowDimensions,
} from 'react-native';
import {
  Printer,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Calendar,
  Clock,
  ChevronLeft,
  TrendingUp,
  TrendingDown,
  Scale,
  CreditCard,
  Filter,
  AlertCircle,
  ArrowUpDown,
  Table as TableIcon,
  Columns as ColumnsIcon,
} from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { useTheme } from '../services/themeService';
import { api } from '../services/api';
import { Empresa, Pago, Egreso } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { PRINT_STYLES } from '../utils/print';

export interface ReporteArqueoCajaScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export interface MovimientoArqueo {
  id: string;
  tipoMovimiento: 'INGRESO' | 'EGRESO';
  subtipo: string; // 'Venta / Cuota' | 'Otro Ingreso' | 'Egreso de Caja'
  concepto: string;
  descripcionDetallada?: string;
  monto: number;
  metodoPago: string;
  nroOperacion: string;
  fechaHoraRaw: string;
  fechaHoraFormateada: string;
  timestamp: number;
  responsable?: string;
  cliente?: string;
  saldoAcumulado?: number;
  correlativo?: number;
}

function parseDateTimeFlexible(str: any): Date | null {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
  const trimmed = String(str).trim();
  if (!trimmed) return null;

  // 1. Formato dd/mm/yyyy HH:mm:ss o dd/mm/yyyy HH:mm o dd/mm/yyyy
  const peMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(trimmed);
  if (peMatch) {
    let year = parseInt(peMatch[3], 10);
    if (year < 100) year += 2000;
    const month = parseInt(peMatch[2], 10) - 1;
    const day = parseInt(peMatch[1], 10);
    const h = peMatch[4] ? parseInt(peMatch[4], 10) : 0;
    const m = peMatch[5] ? parseInt(peMatch[5], 10) : 0;
    const s = peMatch[6] ? parseInt(peMatch[6], 10) : 0;
    return new Date(year, month, day, h, m, s);
  }

  // 2. Formato ISO / SQL yyyy-mm-ddTHH:mm:ss o yyyy-mm-dd HH:mm:ss o yyyy-mm-dd
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/.exec(trimmed);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    const h = isoMatch[4] ? parseInt(isoMatch[4], 10) : 0;
    const m = isoMatch[5] ? parseInt(isoMatch[5], 10) : 0;
    const s = isoMatch[6] ? parseInt(isoMatch[6], 10) : 0;
    return new Date(year, month, day, h, m, s);
  }

  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

function getPresetRange(preset: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todo') {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const fmt = (d: Date, endOfDay = false) => {
    const day = pad(d.getDate());
    const month = pad(d.getMonth() + 1);
    const year = d.getFullYear();
    const time = endOfDay ? '23:59:59' : '00:00:00';
    return `${day}/${month}/${year} ${time}`;
  };

  if (preset === 'hoy') {
    return { desde: fmt(now, false), hasta: fmt(now, true) };
  }
  if (preset === 'ayer') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { desde: fmt(y, false), hasta: fmt(y, true) };
  }
  if (preset === 'semana') {
    const d = new Date(now);
    const dayOfWeek = d.getDay();
    const diff = d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const startOfWeek = new Date(d.setDate(diff));
    return { desde: fmt(startOfWeek, false), hasta: fmt(now, true) };
  }
  if (preset === 'mes') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { desde: fmt(startOfMonth, false), hasta: fmt(endOfMonth, true) };
  }
  return { desde: '', hasta: '' };
}

export default function ReporteArqueoCajaScreen({ onBack }: ReporteArqueoCajaScreenProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);

  // Rangos de fecha y hora predeterminados (Hoy)
  const defaultRange = useMemo(() => getPresetRange('hoy'), []);
  const [fechaDesde, setFechaDesde] = useState<string>(defaultRange.desde);
  const [fechaHasta, setFechaHasta] = useState<string>(defaultRange.hasta);
  const [activePreset, setActivePreset] = useState<'hoy' | 'ayer' | 'semana' | 'mes' | 'todo'>('hoy');

  // Filtros secundarios
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroMetodo, setFiltroMetodo] = useState<string>('todos');
  const [filtroTipoMov, setFiltroTipoMov] = useState<'todos' | 'INGRESO' | 'EGRESO'>('todos');

  // Vista en Pantalla: 'tabla' (por defecto: sola tabla) o 'columnas'
  const [vistaModo, setVistaModo] = useState<'tabla' | 'columnas'>('tabla');
  const [ordenAsc, setOrdenAsc] = useState<boolean>(true); // cronológico por defecto

  // Datos brutos
  const [ingresosRaw, setIngresosRaw] = useState<MovimientoArqueo[]>([]);
  const [egresosRaw, setEgresosRaw] = useState<MovimientoArqueo[]>([]);

  const cargarDatos = useCallback(async () => {
    try {
      setIsLoading(true);
      const [empRes, pagosRes, ingresosDiariosRes, egresosRes] = await Promise.all([
        api.getEmpresaPrincipal().catch(() => null),
        api.getPagos().catch(() => null),
        api.getIngresosDiarios(1, 500).catch(() => null),
        api.getEgresos().catch(() => null),
      ]);

      if (empRes?.success && empRes.data) {
        setEmpresa(empRes.data);
      }

      // 1. Normalizar Ingresos
      const listaIngresos: MovimientoArqueo[] = [];

      // A) Pagos de cuotas, separaciones, iniciales
      const pagosList: Pago[] = Array.isArray(pagosRes?.data)
        ? pagosRes.data
        : Array.isArray(pagosRes)
        ? (pagosRes as any)
        : [];

      pagosList.forEach((p) => {
        const fRaw = p.fechaPago || (p as any).fechaCreacion || (p as any).fechaRegistro || '';
        const dObj = parseDateTimeFlexible(fRaw) || new Date();
        const fFmt = formatDateTime(fRaw || dObj, true);
        const cli = p.clienteNombre || p.clientesNombres || (p as any).cliente || 'Cliente';
        const numLote = p.numeroLote ? ` - Lote ${p.numeroLote}` : '';
        const conc = p.concepto || (p.numeroRecibo ? `Recibo N° ${p.numeroRecibo}` : 'Cobranza / Pago');

        listaIngresos.push({
          id: `pago-${p.id}`,
          tipoMovimiento: 'INGRESO',
          subtipo: 'Venta / Cuota',
          concepto: `${conc} (${cli}${numLote})`,
          descripcionDetallada: `Cliente: ${cli}${numLote ? ` | ${numLote}` : ''}`,
          monto: Number(p.monto) || 0,
          metodoPago: p.metodoPago || 'Efectivo',
          nroOperacion: p.nroOperacion || p.numeroOperacion || (p.numeroRecibo ? `REC-${p.numeroRecibo}` : '-'),
          fechaHoraRaw: fRaw,
          fechaHoraFormateada: fFmt,
          timestamp: dObj.getTime(),
          responsable: p.asesorNombre || 'Caja',
          cliente: cli,
        });
      });

      // B) Otros Ingresos Diarios
      const rawDiarios = ingresosDiariosRes?.data?.items || ingresosDiariosRes?.data || ingresosDiariosRes || [];
      const otrosIngresosList: any[] = Array.isArray(rawDiarios) ? rawDiarios : [];

      otrosIngresosList.forEach((i) => {
        const fRaw = i.fecha || i.fechaRegistro || i.fechaCreacion || '';
        const dObj = parseDateTimeFlexible(fRaw) || new Date();
        const fFmt = formatDateTime(fRaw || dObj, true);
        const desc = i.descripcion || i.tipoIngreso || 'Ingreso Vario';
        const cli = i.clienteNombre ? ` - ${i.clienteNombre}` : '';

        listaIngresos.push({
          id: `ing-diario-${i.id}`,
          tipoMovimiento: 'INGRESO',
          subtipo: 'Otro Ingreso',
          concepto: `${desc}${cli}`,
          descripcionDetallada: i.tipoIngreso ? `Tipo: ${i.tipoIngreso}` : undefined,
          monto: Number(i.monto) || 0,
          metodoPago: i.metodoPago || 'Efectivo',
          nroOperacion: i.nroOperacion || i.numeroOperacion || '-',
          fechaHoraRaw: fRaw,
          fechaHoraFormateada: fFmt,
          timestamp: dObj.getTime(),
          responsable: i.usuario || 'Cajero',
          cliente: i.clienteNombre,
        });
      });

      listaIngresos.sort((a, b) => a.timestamp - b.timestamp);
      setIngresosRaw(listaIngresos);

      // 2. Normalizar Egresos
      const listaEgresos: MovimientoArqueo[] = [];
      const egresosList: Egreso[] = Array.isArray(egresosRes?.data)
        ? egresosRes.data
        : Array.isArray(egresosRes)
        ? (egresosRes as any)
        : [];

      egresosList.forEach((e) => {
        const fRaw = e.fecha || (e as any).fechaRegistro || '';
        const dObj = parseDateTimeFlexible(fRaw) || new Date();
        const fFmt = formatDateTime(fRaw || dObj, true);
        const receptor = e.nombreReceptor ? `Receptor: ${e.nombreReceptor}` : '';
        const dni = e.dniReceptor ? ` (DNI: ${e.dniReceptor})` : '';

        listaEgresos.push({
          id: `egr-${e.id}`,
          tipoMovimiento: 'EGRESO',
          subtipo: 'Egreso de Caja',
          concepto: e.descripcion || 'Salida de Caja',
          descripcionDetallada: receptor ? `${receptor}${dni}` : undefined,
          monto: Number(e.monto) || 0,
          metodoPago: e.tipoPago || 'Efectivo',
          nroOperacion: e.numeroOperacion || '-',
          fechaHoraRaw: fRaw,
          fechaHoraFormateada: fFmt,
          timestamp: dObj.getTime(),
          responsable: e.nombreReceptor || 'Caja',
        });
      });

      listaEgresos.sort((a, b) => a.timestamp - b.timestamp);
      setEgresosRaw(listaEgresos);
    } catch (error) {
      console.error('Error al cargar datos de arqueo:', error);
      VentanaModal.alerta('Error', 'No se pudieron cargar todos los movimientos de caja.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Aplicar Preset de Fecha
  const aplicarPreset = (preset: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todo') => {
    setActivePreset(preset);
    const range = getPresetRange(preset);
    setFechaDesde(range.desde);
    setFechaHasta(range.hasta);
  };

  // Filtrado de Ingresos
  const ingresosFiltrados = useMemo(() => {
    const dDesde = parseDateTimeFlexible(fechaDesde);
    const dHasta = parseDateTimeFlexible(fechaHasta);
    const term = filtroTexto.trim().toLowerCase();

    return ingresosRaw.filter((mov) => {
      if (dDesde && mov.timestamp < dDesde.getTime()) return false;
      if (dHasta && mov.timestamp > dHasta.getTime()) return false;
      if (filtroMetodo !== 'todos' && mov.metodoPago.toLowerCase() !== filtroMetodo.toLowerCase()) {
        return false;
      }
      if (term) {
        const c1 = mov.concepto.toLowerCase();
        const c2 = (mov.descripcionDetallada || '').toLowerCase();
        const c3 = mov.nroOperacion.toLowerCase();
        const c4 = (mov.cliente || '').toLowerCase();
        const c5 = (mov.responsable || '').toLowerCase();
        if (!c1.includes(term) && !c2.includes(term) && !c3.includes(term) && !c4.includes(term) && !c5.includes(term)) {
          return false;
        }
      }
      return true;
    });
  }, [ingresosRaw, fechaDesde, fechaHasta, filtroMetodo, filtroTexto]);

  // Filtrado de Egresos
  const egresosFiltrados = useMemo(() => {
    const dDesde = parseDateTimeFlexible(fechaDesde);
    const dHasta = parseDateTimeFlexible(fechaHasta);
    const term = filtroTexto.trim().toLowerCase();

    return egresosRaw.filter((mov) => {
      if (dDesde && mov.timestamp < dDesde.getTime()) return false;
      if (dHasta && mov.timestamp > dHasta.getTime()) return false;
      if (filtroMetodo !== 'todos' && mov.metodoPago.toLowerCase() !== filtroMetodo.toLowerCase()) {
        return false;
      }
      if (term) {
        const c1 = mov.concepto.toLowerCase();
        const c2 = (mov.descripcionDetallada || '').toLowerCase();
        const c3 = mov.nroOperacion.toLowerCase();
        const c4 = (mov.responsable || '').toLowerCase();
        if (!c1.includes(term) && !c2.includes(term) && !c3.includes(term) && !c4.includes(term)) {
          return false;
        }
      }
      return true;
    });
  }, [egresosRaw, fechaDesde, fechaHasta, filtroMetodo, filtroTexto]);

  // Totales Generales
  const totalIngresos = useMemo(
    () => ingresosFiltrados.reduce((acc, curr) => acc + curr.monto, 0),
    [ingresosFiltrados]
  );

  const totalEgresos = useMemo(
    () => egresosFiltrados.reduce((acc, curr) => acc + curr.monto, 0),
    [egresosFiltrados]
  );

  const saldoNeto = totalIngresos - totalEgresos;

  // Totales en Efectivo
  const totalIngresosEfectivo = useMemo(
    () =>
      ingresosFiltrados
        .filter((i) => i.metodoPago.toLowerCase().includes('efectivo'))
        .reduce((acc, curr) => acc + curr.monto, 0),
    [ingresosFiltrados]
  );

  const totalEgresosEfectivo = useMemo(
    () =>
      egresosFiltrados
        .filter((e) => e.metodoPago.toLowerCase().includes('efectivo'))
        .reduce((acc, curr) => acc + curr.monto, 0),
    [egresosFiltrados]
  );

  const saldoEfectivo = totalIngresosEfectivo - totalEgresosEfectivo;

  // MOVIMIENTOS UNIFICADOS PARA LA SOLA TABLA (INGRESOS + EGRESOS)
  const movimientosUnificados = useMemo(() => {
    const todos: MovimientoArqueo[] = [...ingresosFiltrados, ...egresosFiltrados];

    // Ordenar cronológicamente ascendente para cálculo estricto de saldo
    todos.sort((a, b) => a.timestamp - b.timestamp);

    let saldo = 0;
    const conSaldo = todos.map((m, idx) => {
      if (m.tipoMovimiento === 'INGRESO') {
        saldo += m.monto;
      } else {
        saldo -= m.monto;
      }
      return {
        ...m,
        correlativo: idx + 1,
        saldoAcumulado: saldo,
      };
    });

    let filtrados = conSaldo;
    if (filtroTipoMov !== 'todos') {
      filtrados = filtrados.filter((m) => m.tipoMovimiento === filtroTipoMov);
    }

    if (!ordenAsc) {
      return [...filtrados].reverse();
    }
    return filtrados;
  }, [ingresosFiltrados, egresosFiltrados, filtroTipoMov, ordenAsc]);

  // EXPORTACIÓN A EXCEL / CSV CON BOM UTF-8
  const handleExportarExcel = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Aviso', 'La exportación a Excel está disponible en la versión web.');
      return;
    }
    const lista = [...ingresosFiltrados, ...egresosFiltrados].sort((a, b) => a.timestamp - b.timestamp);
    if (lista.length === 0) {
      VentanaModal.alerta('Sin datos', 'No existen movimientos registrados para exportar en el rango seleccionado.');
      return;
    }

    let running = 0;
    const lines: string[] = [
      '"N°","Tipo","Fecha y Hora","Concepto","Detalle / Observacion","Responsable / Cliente","Metodo de Pago","N° Operacion","Ingreso (S/)","Egreso (S/)","Saldo Acumulado (S/)"',
    ];

    lista.forEach((m, idx) => {
      const esIngreso = m.tipoMovimiento === 'INGRESO';
      if (esIngreso) running += m.monto;
      else running -= m.monto;

      lines.push(
        `"${idx + 1}","${m.tipoMovimiento}","${m.fechaHoraFormateada}","${(m.concepto || '').replace(/"/g, '""')}","${(m.descripcionDetallada || '').replace(/"/g, '""')}","${(m.cliente || m.responsable || '').replace(/"/g, '""')}","${m.metodoPago}","${m.nroOperacion}","${esIngreso ? m.monto.toFixed(2) : '0.00'}","${!esIngreso ? m.monto.toFixed(2) : '0.00'}","${running.toFixed(2)}"`
      );
    });

    lines.push(`"TOTALES GENERALES","","","","","","","","${totalIngresos.toFixed(2)}","${totalEgresos.toFixed(2)}","${(totalIngresos - totalEgresos).toFixed(2)}"`);

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Reporte_Arqueo_Caja_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // IMPRESIÓN: REPORTE EN HOJA VERTICAL (A4 PORTRAIT) CON UNA SOLA TABLA
  const handleImprimir = () => {
    if (Platform.OS !== 'web') {
      VentanaModal.alerta('Información', 'La impresión directa está optimizada para la versión Web.');
      return;
    }

    const ventana = window.open('', '_blank', 'width=950,height=900');
    if (!ventana) {
      VentanaModal.alerta('Aviso', 'El navegador bloqueó la ventana emergente de impresión.');
      return;
    }

    const rucEmpresa = empresa?.ruc ? `RUC: ${empresa.ruc}` : 'RUC: 20608541258';
    const nombreEmpresa = empresa?.nombre || 'GEOVENTAS INMOBILIARIA S.A.C.';
    const dirEmpresa = empresa?.direccion || 'Oficina Principal - Tarapoto, San Martín';
    const telEmpresa = empresa?.telefono ? `Teléf: ${empresa.telefono}` : '';
    const nowStr = formatDateTime(new Date(), true);

    // Lista unificada para la impresión (orden cronológico ascendente)
    const listaPrint = [...ingresosFiltrados, ...egresosFiltrados].sort(
      (a, b) => a.timestamp - b.timestamp
    );

    let running = 0;
    const filasUnificadasHtml =
      listaPrint.length === 0
        ? `<tr><td colspan="7" style="text-align:center; padding:16px; color:#888;">No se registraron movimientos en el rango de fecha/hora seleccionado.</td></tr>`
        : listaPrint
            .map((m, idx) => {
              const esIngreso = m.tipoMovimiento === 'INGRESO';
              if (esIngreso) running += m.monto;
              else running -= m.monto;

              const badgeColor = esIngreso ? '#065F46' : '#991B1B';
              const badgeBg = esIngreso ? '#D1FAE5' : '#FEE2E2';

              return `
          <tr>
            <td style="text-align:center; font-size:9.5px; color:#64748B;">${idx + 1}</td>
            <td style="font-size:9.5px; white-space:nowrap; font-family:monospace; font-weight:600; color:#1E293B;">
              ${m.fechaHoraFormateada}
            </td>
            <td>
              <div style="font-weight:600; color:#0F172A; display:flex; align-items:center; gap:4px;">
                <span style="display:inline-block; font-size:8px; font-weight:700; padding:1px 4px; border-radius:3px; background:${badgeBg}; color:${badgeColor}; text-transform:uppercase;">
                  ${m.tipoMovimiento}
                </span>
                <span>${m.concepto}</span>
              </div>
              ${m.descripcionDetallada ? `<div style="font-size:9px; color:#64748B; margin-top:1px;">${m.descripcionDetallada}</div>` : ''}
            </td>
            <td style="font-size:9.5px; color:#334155;">
              <div>${m.metodoPago}</div>
              <div style="font-size:8.5px; color:#94A3B8;">${m.nroOperacion}</div>
            </td>
            <td class="td-ingreso">
              ${esIngreso ? `+${formatCurrency(m.monto)}` : '<span style="color:#CBD5E1;">-</span>'}
            </td>
            <td class="td-egreso">
              ${!esIngreso ? `-${formatCurrency(m.monto)}` : '<span style="color:#CBD5E1;">-</span>'}
            </td>
            <td class="td-saldo">
              ${formatCurrency(running)}
            </td>
          </tr>`;
            })
            .join('');

    ventana.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Reporte de Arqueo de Caja - Ingresos y Egresos</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm 8mm 12mm 8mm;
          }
          * { box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            color: #0F172A;
            background: #FFFFFF;
            margin: 0;
            padding: 8px;
            font-size: 10px;
            line-height: 1.3;
          }
          .header-table {
            width: 100%;
            border-bottom: 2px solid #087F5B;
            padding-bottom: 6px;
            margin-bottom: 8px;
          }
          .empresa-title {
            font-size: 15px;
            font-weight: 800;
            color: #087F5B;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .doc-title {
            text-align: center;
            font-size: 14px;
            font-weight: 800;
            color: #1E293B;
            letter-spacing: 0.5px;
            text-transform: uppercase;
            margin-top: 2px;
          }
          .doc-subtitle {
            text-align: center;
            font-size: 10px;
            color: #475569;
            margin-top: 1px;
            margin-bottom: 8px;
          }
          .kpi-row {
            display: flex;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 10px;
          }
          .kpi-box {
            flex: 1;
            padding: 6px 10px;
            border-radius: 5px;
            border: 1px solid #CBD5E1;
            text-align: center;
            background: #F8FAF9;
          }
          .kpi-box.green { background: #ECFDF5; border-color: #A7F3D0; }
          .kpi-box.red { background: #FEF2F2; border-color: #FECACA; }
          .kpi-box.blue { background: #EAF6EF; border-color: #A7D9C1; }
          .kpi-label {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            color: #64748B;
          }
          .kpi-val {
            font-size: 13px;
            font-weight: 800;
            margin-top: 1px;
          }
          .kpi-val.green { color: #059669; }
          .kpi-val.red { color: #DC2626; }
          .kpi-val.blue { color: #087F5B; }

          /* TABLA ÚNICA DE ARQUEO EN HOJA VERTICAL */
          table.arqueo-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
            border: 1px solid #94A3B8;
          }
          table.arqueo-table th {
            background: #1E293B;
            color: #FFFFFF;
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            padding: 6px 6px;
            border: 1px solid #475569;
            text-align: left;
          }
          table.arqueo-table th.th-ingreso {
            background: #059669;
            text-align: right;
            width: 82px;
          }
          table.arqueo-table th.th-egreso {
            background: #DC2626;
            text-align: right;
            width: 82px;
          }
          table.arqueo-table th.th-saldo {
            background: #0F172A;
            text-align: right;
            width: 88px;
          }
          table.arqueo-table td {
            padding: 5px 6px;
            border-bottom: 1px solid #CBD5E1;
            border-right: 1px solid #E2E8F0;
            vertical-align: middle;
          }
          table.arqueo-table tr:nth-child(even) {
            background: #F8FAFC;
          }
          table.arqueo-table td.td-ingreso {
            text-align: right;
            font-weight: 700;
            color: #059669;
            white-space: nowrap;
            background: #F0FDF4;
          }
          table.arqueo-table td.td-egreso {
            text-align: right;
            font-weight: 700;
            color: #DC2626;
            white-space: nowrap;
            background: #FEF2F2;
          }
          table.arqueo-table td.td-saldo {
            text-align: right;
            font-weight: 700;
            color: #0F172A;
            white-space: nowrap;
            background: #F8FAFC;
          }
          table.arqueo-table tfoot tr.total-row td {
            background: #F1F5F9;
            font-weight: 800;
            font-size: 10px;
            padding: 7px 6px;
            border-top: 2px solid #64748B;
            border-bottom: 2px solid #64748B;
          }

          .summary-footer-box {
            margin-top: 12px;
            background: #F8FAF9;
            border: 1px solid #A7D9C1;
            border-radius: 6px;
            padding: 8px 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 10px;
          }
          .sign-area {
            margin-top: 40px;
            display: flex;
            justify-content: space-around;
            text-align: center;
            font-size: 9.5px;
            page-break-inside: avoid;
          }
          .sign-line {
            width: 220px;
            border-top: 1px solid #334155;
            padding-top: 5px;
          }
          @media print {
            .no-print { display: none !important; }
            body { margin: 0; padding: 0; }
          }
          ${PRINT_STYLES}
        </style>
      </head>
      <body>
        <table class="header-table">
          <tr>
            <td style="vertical-align:top; width:60%;">
              <div class="empresa-title">${nombreEmpresa}</div>
              <div style="font-size:9.5px; color:#475569;">${rucEmpresa} | ${telEmpresa}</div>
              <div style="font-size:9.5px; color:#475569;">${dirEmpresa}</div>
            </td>
            <td style="vertical-align:top; text-align:right; width:40%;">
              <div style="font-weight:700; font-size:10.5px; color:#0F172A;">ARQUEO DE CAJA (HOJA VERTICAL)</div>
              <div style="font-size:9.5px; color:#475569;">Emisión: <b>${nowStr}</b></div>
              <div style="font-size:9.5px; color:#087F5B; font-weight:600;">Filtro: ${fechaDesde || 'Inicio'} AL ${fechaHasta || 'Fin'}</div>
            </td>
          </tr>
        </table>

        <div class="doc-title">ESTADO DE CUADRE Y ARQUEO DE CAJA</div>
        <div class="doc-subtitle">Tabla Unificada de Movimientos con Diferenciación de Ingresos y Egresos</div>

        <div class="kpi-row">
          <div class="kpi-box green">
            <div class="kpi-label">TOTAL INGRESOS (+)</div>
            <div class="kpi-val green">${formatCurrency(totalIngresos)}</div>
            <div style="font-size:8.5px; color:#059669; font-weight:600;">${ingresosFiltrados.length} Movimientos</div>
          </div>
          <div class="kpi-box red">
            <div class="kpi-label">TOTAL EGRESOS (-)</div>
            <div class="kpi-val red">${formatCurrency(totalEgresos)}</div>
            <div style="font-size:8.5px; color:#DC2626; font-weight:600;">${egresosFiltrados.length} Movimientos</div>
          </div>
          <div class="kpi-box blue">
            <div class="kpi-label">SALDO NETO (=)</div>
            <div class="kpi-val blue">${formatCurrency(saldoNeto)}</div>
            <div style="font-size:8.5px; color:#087F5B; font-weight:600;">Efectivo en Caja: ${formatCurrency(saldoEfectivo)}</div>
          </div>
        </div>

        <!-- SOLA TABLA UNIFICADA CON COLUMNA INGRESO Y COLUMNA EGRESO -->
        <table class="arqueo-table">
          <thead>
            <tr>
              <th style="width:24px; text-align:center;">#</th>
              <th style="width:110px;">Fecha y Hora</th>
              <th>Concepto / Detalle de Operación</th>
              <th style="width:85px;">Método / Op</th>
              <th class="th-ingreso">Ingreso (S/)</th>
              <th class="th-egreso">Egreso (S/)</th>
              <th class="th-saldo">Saldo (S/)</th>
            </tr>
          </thead>
          <tbody>
            ${filasUnificadasHtml}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="4" style="text-align:right;">TOTALES GENERALES (${listaPrint.length} movimientos):</td>
              <td class="td-ingreso" style="background:#D1FAE5; font-size:10.5px;">+${formatCurrency(totalIngresos)}</td>
              <td class="td-egreso" style="background:#FEE2E2; font-size:10.5px;">-${formatCurrency(totalEgresos)}</td>
              <td class="td-saldo" style="background:#E2E8F0; font-size:10.5px;">${formatCurrency(saldoNeto)}</td>
            </tr>
          </tfoot>
        </table>

        <div class="summary-footer-box">
          <div>
            <b>RESUMEN DE CUADRE:</b>
            <span style="color:#059669; margin-left:6px;">Ingresos: ${formatCurrency(totalIngresos)}</span>
            <span style="color:#64748B; margin: 0 4px;">|</span>
            <span style="color:#DC2626;">Egresos: ${formatCurrency(totalEgresos)}</span>
            <span style="color:#64748B; margin: 0 4px;">|</span>
            <b>Saldo Neto: ${formatCurrency(saldoNeto)}</b>
          </div>
          <div>
            <b>Efectivo Disponible:</b> <span style="color:#087F5B; font-weight:800;">${formatCurrency(saldoEfectivo)}</span>
          </div>
        </div>

        <div class="sign-area">
          <div class="sign-col">
            <div class="sign-line">
              <b>Responsable de Caja / Cajero(a)</b><br />
              Firma y Sello
            </div>
          </div>
          <div class="sign-col">
            <div class="sign-line">
              <b>V°B° Auditoría / Administración</b><br />
              Firma y Conformidad
            </div>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `);
    ventana.document.close();
  };

  return (
    <View style={styles.container}>
      {/* 1. Header Superior */}
      <View style={[styles.header, { backgroundColor: tokens.superficie, borderBottomColor: tokens.borde }]}>
        <View style={styles.headerLeft}>
          <View>
            <Text style={[styles.headerTitle, { color: tokens.texto }]}>Arqueo de Caja - Ingresos y Egresos</Text>
            <Text style={[styles.headerSubtitle, { color: tokens.textoSuave }]}>
              Tabla unificada con diferenciación de columna de Ingresos y columna de Egresos (dd/mm/yyyy HH:mm:ss)
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={cargarDatos}
            disabled={isLoading}
            accessibilityRole="button"
          >
            <RefreshCw size={16} color={Colors.textDark} />
            <Text style={styles.refreshBtnText}>Refrescar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.refreshBtn, { borderColor: '#107C41', backgroundColor: '#F0FDF4' }]}
            onPress={handleExportarExcel}
            accessibilityRole="button"
          >
            <FileSpreadsheet size={16} color="#107C41" />
            <Text style={[styles.refreshBtnText, { color: '#107C41', fontWeight: '700' }]}>Exportar a Excel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.printBtn}
            onPress={handleImprimir}
            accessibilityRole="button"
          >
            <Printer size={18} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.printBtnText}>Imprimir Arqueo (Vertical)</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={true}>
        {/* 2. Barra de Filtros y Rango de Fecha / Hora */}
        <View style={styles.filterCard}>
          <View style={styles.filterCardHeader}>
            <View style={styles.filterCardTitleRow}>
              <Filter size={18} color={Colors.primary600} />
              <Text style={styles.filterCardTitle}>Filtros de Operación por Fecha y Hora</Text>
            </View>

            {/* Presets Rápidos */}
            <View style={styles.presetRow}>
              {(['hoy', 'ayer', 'semana', 'mes', 'todo'] as const).map((p) => {
                const labels: Record<string, string> = {
                  hoy: 'Hoy',
                  ayer: 'Ayer',
                  semana: 'Esta Semana',
                  mes: 'Este Mes',
                  todo: 'Todo',
                };
                const isActive = activePreset === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.presetBtn, isActive && styles.presetBtnActive]}
                    onPress={() => aplicarPreset(p)}
                  >
                    <Text style={[styles.presetBtnText, isActive && styles.presetBtnTextActive]}>
                      {labels[p]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.filterInputsRow}>
            {/* Input Fecha Desde */}
            <View style={styles.filterInputCol}>
              <Text style={styles.inputLabel}>
                <Calendar size={13} color={Colors.textMuted} /> Fecha y Hora Desde:
              </Text>
              <TextInput
                style={styles.inputField}
                value={fechaDesde}
                onChangeText={(v) => {
                  setFechaDesde(v);
                  setActivePreset('todo');
                }}
                placeholder="dd/mm/yyyy 00:00:00"
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Input Fecha Hasta */}
            <View style={styles.filterInputCol}>
              <Text style={styles.inputLabel}>
                <Clock size={13} color={Colors.textMuted} /> Fecha y Hora Hasta:
              </Text>
              <TextInput
                style={styles.inputField}
                value={fechaHasta}
                onChangeText={(v) => {
                  setFechaHasta(v);
                  setActivePreset('todo');
                }}
                placeholder="dd/mm/yyyy 23:59:59"
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Búsqueda por Texto */}
            <View style={[styles.filterInputCol, { flex: 1.5 }]}>
              <Text style={styles.inputLabel}>
                <Search size={13} color={Colors.textMuted} /> Buscar Concepto / Cliente / Op:
              </Text>
              <TextInput
                style={styles.inputField}
                value={filtroTexto}
                onChangeText={setFiltroTexto}
                placeholder="Filtrar por texto, N° op, receptor..."
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Método de Pago */}
            <View style={styles.filterInputCol}>
              <Text style={styles.inputLabel}>
                <CreditCard size={13} color={Colors.textMuted} /> Método de Pago:
              </Text>
              <View style={styles.selectWrapper}>
                <select
                  value={filtroMetodo}
                  onChange={(e) => setFiltroMetodo(e.target.value)}
                  style={{
                    height: 38,
                    borderRadius: 6,
                    border: '1px solid #CBD5E1',
                    padding: '0 8px',
                    fontSize: 13,
                    color: '#1E293B',
                    background: '#FFFFFF',
                    width: '100%',
                  }}
                >
                  <option value="todos">Todos los Métodos</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="yape">Yape / Plin</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="cheque">Cheque</option>
                </select>
              </View>
            </View>
          </View>
        </View>

        {/* 3. Tarjetas KPI / Resumen Financiero */}
        <View style={styles.kpiContainer}>
          {/* Total Ingresos */}
          <View style={[styles.kpiCard, styles.kpiCardIngresos]}>
            <View style={styles.kpiTopRow}>
              <Text style={styles.kpiTitle}>TOTAL INGRESOS (+)</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#ECFDF5' }]}>
                <TrendingUp size={20} color="#059669" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { color: '#059669' }]}>
              {formatCurrency(totalIngresos)}
            </Text>
            <View style={styles.kpiSubRow}>
              <Text style={styles.kpiSubText}>
                {ingresosFiltrados.length} movimientos | Efectivo: {formatCurrency(totalIngresosEfectivo)}
              </Text>
            </View>
          </View>

          {/* Total Egresos */}
          <View style={[styles.kpiCard, styles.kpiCardEgresos]}>
            <View style={styles.kpiTopRow}>
              <Text style={styles.kpiTitle}>TOTAL EGRESOS (-)</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#FEF2F2' }]}>
                <TrendingDown size={20} color="#DC2626" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { color: '#DC2626' }]}>
              {formatCurrency(totalEgresos)}
            </Text>
            <View style={styles.kpiSubRow}>
              <Text style={styles.kpiSubText}>
                {egresosFiltrados.length} movimientos | Efectivo: {formatCurrency(totalEgresosEfectivo)}
              </Text>
            </View>
          </View>

          {/* Saldo Neto */}
          <View style={[styles.kpiCard, styles.kpiCardSaldo]}>
            <View style={styles.kpiTopRow}>
              <Text style={styles.kpiTitle}>SALDO DE ARQUEO (=)</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#EAF6EF' }]}>
                <Scale size={20} color={Colors.primary600} />
              </View>
            </View>
            <Text
              style={[
                styles.kpiValue,
                { color: saldoNeto >= 0 ? Colors.primary600 : '#DC2626' },
              ]}
            >
              {formatCurrency(saldoNeto)}
            </Text>
            <View style={styles.kpiSubRow}>
              <Text style={styles.kpiSubText}>
                Saldo Teórico Efectivo: <b>{formatCurrency(saldoEfectivo)}</b>
              </Text>
            </View>
          </View>
        </View>

        {/* 4. Barra de Modos de Vista y Filtro Tipo */}
        <View style={styles.viewModeBar}>
          <View style={styles.viewModeTabs}>
            <TouchableOpacity
              style={[styles.viewModeBtn, vistaModo === 'tabla' && styles.viewModeBtnActive]}
              onPress={() => setVistaModo('tabla')}
            >
              <TableIcon size={16} color={vistaModo === 'tabla' ? Colors.primary600 : '#64748B'} />
              <Text style={[styles.viewModeBtnText, vistaModo === 'tabla' && styles.viewModeBtnTextActive]}>
                Una Sola Tabla (Arqueo)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.viewModeBtn, vistaModo === 'columnas' && styles.viewModeBtnActive]}
              onPress={() => setVistaModo('columnas')}
            >
              <ColumnsIcon size={16} color={vistaModo === 'columnas' ? Colors.primary600 : '#64748B'} />
              <Text style={[styles.viewModeBtnText, vistaModo === 'columnas' && styles.viewModeBtnTextActive]}>
                Dos Columnas Separadas
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.viewModeRight}>
            <TouchableOpacity
              style={styles.orderBtn}
              onPress={() => setOrdenAsc(!ordenAsc)}
            >
              <ArrowUpDown size={14} color="#475569" />
              <Text style={styles.orderBtnText}>
                {ordenAsc ? 'Cronológico (Antiguo a Reciente)' : 'Más Recientes Primero'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 5. Contenido Principal */}
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary600} />
            <Text style={styles.loadingText}>Cargando movimientos de caja...</Text>
          </View>
        ) : vistaModo === 'tabla' ? (
          /* ============================================================== */
          /* MODO A: UNA SOLA TABLA CON COLUMNA INGRESO Y COLUMNA EGRESO   */
          /* ============================================================== */
          <View style={styles.unifiedTableCard}>
            <View style={styles.unifiedTableHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TableIcon size={18} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.unifiedTableTitle}>
                  TABLA GENERAL DE ARQUEO ({movimientosUnificados.length} MOVIMIENTOS)
                </Text>
              </View>
              <View style={styles.columnBadge}>
                <Text style={styles.columnBadgeText}>
                  Saldo Neto: {formatCurrency(saldoNeto)}
                </Text>
              </View>
            </View>

            {/* Cabecera de Columnas */}
            <View style={styles.unifiedTableThRow}>
              <Text style={[styles.unifiedTh, { width: 40, textAlign: 'center' }]}>#</Text>
              <Text style={[styles.unifiedTh, { width: 150 }]}>Fecha y Hora</Text>
              <Text style={[styles.unifiedTh, { flex: 1.6 }]}>Concepto / Detalle</Text>
              <Text style={[styles.unifiedTh, { width: 130 }]}>Método / Op</Text>
              <Text style={[styles.unifiedTh, { width: 120, textAlign: 'right', color: '#059669' }]}>
                Ingreso (S/)
              </Text>
              <Text style={[styles.unifiedTh, { width: 120, textAlign: 'right', color: '#DC2626' }]}>
                Egreso (S/)
              </Text>
              <Text style={[styles.unifiedTh, { width: 125, textAlign: 'right' }]}>
                Saldo (S/)
              </Text>
            </View>

            {movimientosUnificados.length === 0 ? (
              <View style={styles.emptyState}>
                <AlertCircle size={32} color="#94A3B8" />
                <Text style={styles.emptyStateText}>
                  No se encontraron movimientos para el filtro de fecha y hora seleccionado
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.tableScroll}>
                {movimientosUnificados.map((item, idx) => {
                  const esIngreso = item.tipoMovimiento === 'INGRESO';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.unifiedTableRow,
                        idx % 2 === 1 && styles.tableRowAlt,
                      ]}
                    >
                      {/* Correlativo */}
                      <Text style={[styles.unifiedTdText, { width: 40, textAlign: 'center', color: '#64748B' }]}>
                        {item.correlativo || idx + 1}
                      </Text>

                      {/* Fecha y Hora */}
                      <View style={{ width: 150 }}>
                        <Text style={styles.dateTimeText}>{item.fechaHoraFormateada}</Text>
                        <Text style={[styles.subtipoBadge, !esIngreso && styles.subtipoBadgeEgreso]}>
                          {item.subtipo}
                        </Text>
                      </View>

                      {/* Concepto / Detalle */}
                      <View style={{ flex: 1.6, paddingRight: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View
                            style={[
                              styles.miniTag,
                              { backgroundColor: esIngreso ? '#ECFDF5' : '#FEF2F2' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniTagText,
                                { color: esIngreso ? '#059669' : '#DC2626' },
                              ]}
                            >
                              {item.tipoMovimiento}
                            </Text>
                          </View>
                          <Text style={styles.rowConcepto} numberOfLines={2}>
                            {item.concepto}
                          </Text>
                        </View>
                        {item.descripcionDetallada && (
                          <Text style={styles.rowSubDetalle} numberOfLines={1}>
                            {item.descripcionDetallada}
                          </Text>
                        )}
                      </View>

                      {/* Método de Pago y N° Op */}
                      <View style={{ width: 130 }}>
                        <Text style={styles.rowMetodo}>{item.metodoPago}</Text>
                        <Text style={styles.rowOp} numberOfLines={1}>
                          {item.nroOperacion}
                        </Text>
                      </View>

                      {/* COLUMNA INGRESO */}
                      <View style={[styles.montoCell, { width: 120, backgroundColor: esIngreso ? '#F0FDF4' : 'transparent' }]}>
                        <Text style={[styles.montoText, { color: esIngreso ? '#059669' : '#CBD5E1' }]}>
                          {esIngreso ? `+${formatCurrency(item.monto)}` : '−'}
                        </Text>
                      </View>

                      {/* COLUMNA EGRESO */}
                      <View style={[styles.montoCell, { width: 120, backgroundColor: !esIngreso ? '#FEF2F2' : 'transparent' }]}>
                        <Text style={[styles.montoText, { color: !esIngreso ? '#DC2626' : '#CBD5E1' }]}>
                          {!esIngreso ? `−${formatCurrency(item.monto)}` : '−'}
                        </Text>
                      </View>

                      {/* COLUMNA SALDO ACUMULADO */}
                      <View style={[styles.montoCell, { width: 125 }]}>
                        <Text style={[styles.montoText, { color: '#0F172A', fontWeight: '800' }]}>
                          {formatCurrency(item.saldoAcumulado)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}

            {/* Footer de la Tabla Unificada */}
            <View style={styles.unifiedTableFooter}>
              <View style={{ flex: 1, paddingLeft: 12 }}>
                <Text style={styles.footerLabel}>TOTALES GENERALES ({movimientosUnificados.length} movs):</Text>
              </View>
              <View style={[styles.footerMontoBox, { width: 120 }]}>
                <Text style={[styles.footerAmount, { color: '#059669' }]}>
                  +{formatCurrency(totalIngresos)}
                </Text>
              </View>
              <View style={[styles.footerMontoBox, { width: 120 }]}>
                <Text style={[styles.footerAmount, { color: '#DC2626' }]}>
                  −{formatCurrency(totalEgresos)}
                </Text>
              </View>
              <View style={[styles.footerMontoBox, { width: 125, borderRightWidth: 0 }]}>
                <Text style={[styles.footerAmount, { color: Colors.primary600 }]}>
                  {formatCurrency(saldoNeto)}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          /* ============================================================== */
          /* MODO B: DOS COLUMNAS SEPARADAS (INGRESOS | EGRESOS)           */
          /* ============================================================== */
          <View style={[styles.columnsWrapper, isMobile && styles.columnsWrapperMobile]}>
            {/* COLUMNA 1: INGRESOS */}
            <View style={styles.columnContainer}>
              <View style={[styles.columnHeader, { backgroundColor: '#059669' }]}>
                <View style={styles.columnHeaderLeft}>
                  <TrendingUp size={18} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.columnHeaderTitle}>INGRESOS DE CAJA</Text>
                </View>
                <View style={styles.columnBadge}>
                  <Text style={styles.columnBadgeText}>
                    {ingresosFiltrados.length} oper. | {formatCurrency(totalIngresos)}
                  </Text>
                </View>
              </View>

              <View style={styles.tableCard}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.tableTh, { width: 140 }]}>Fecha y Hora</Text>
                  <Text style={[styles.tableTh, { flex: 1 }]}>Concepto / Detalle</Text>
                  <Text style={[styles.tableTh, { width: 110 }]}>Método / Op</Text>
                  <Text style={[styles.tableTh, { width: 100, textAlign: 'right' }]}>Monto</Text>
                </View>

                {ingresosFiltrados.length === 0 ? (
                  <View style={styles.emptyState}>
                    <AlertCircle size={28} color="#94A3B8" />
                    <Text style={styles.emptyStateText}>No hay ingresos para el periodo seleccionado</Text>
                  </View>
                ) : (
                  <ScrollView style={styles.tableScroll}>
                    {ingresosFiltrados.map((item, idx) => (
                      <View
                        key={item.id}
                        style={[
                          styles.tableRow,
                          idx % 2 === 1 && styles.tableRowAlt,
                        ]}
                      >
                        <View style={{ width: 140 }}>
                          <Text style={styles.dateTimeText}>{item.fechaHoraFormateada}</Text>
                          <Text style={styles.subtipoBadge}>{item.subtipo}</Text>
                        </View>

                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.rowConcepto} numberOfLines={2}>
                            {item.concepto}
                          </Text>
                          {item.descripcionDetallada && (
                            <Text style={styles.rowSubDetalle} numberOfLines={1}>
                              {item.descripcionDetallada}
                            </Text>
                          )}
                        </View>

                        <View style={{ width: 110 }}>
                          <Text style={styles.rowMetodo}>{item.metodoPago}</Text>
                          <Text style={styles.rowOp} numberOfLines={1}>
                            {item.nroOperacion}
                          </Text>
                        </View>

                        <View style={{ width: 100, alignItems: 'flex-end' }}>
                          <Text style={[styles.rowMonto, { color: '#059669' }]}>
                            +{formatCurrency(item.monto)}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                )}

                <View style={[styles.columnFooter, { borderTopColor: '#A7F3D0' }]}>
                  <Text style={styles.footerLabel}>TOTAL INGRESOS:</Text>
                  <Text style={[styles.footerAmount, { color: '#059669' }]}>
                    {formatCurrency(totalIngresos)}
                  </Text>
                </View>
              </View>
            </View>

            {/* COLUMNA 2: EGRESOS */}
            <View style={styles.columnContainer}>
              <View style={[styles.columnHeader, { backgroundColor: '#DC2626' }]}>
                <View style={styles.columnHeaderLeft}>
                  <TrendingDown size={18} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.columnHeaderTitle}>EGRESOS DE CAJA</Text>
                </View>
                <View style={styles.columnBadge}>
                  <Text style={styles.columnBadgeText}>
                    {egresosFiltrados.length} oper. | {formatCurrency(totalEgresos)}
                  </Text>
                </View>
              </View>

              <View style={styles.tableCard}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.tableTh, { width: 140 }]}>Fecha y Hora</Text>
                  <Text style={[styles.tableTh, { flex: 1 }]}>Concepto / Receptor</Text>
                  <Text style={[styles.tableTh, { width: 110 }]}>Método / Op</Text>
                  <Text style={[styles.tableTh, { width: 100, textAlign: 'right' }]}>Monto</Text>
                </View>

                {egresosFiltrados.length === 0 ? (
                  <View style={styles.emptyState}>
                    <AlertCircle size={28} color="#94A3B8" />
                    <Text style={styles.emptyStateText}>No hay egresos para el periodo seleccionado</Text>
                  </View>
                ) : (
                  <ScrollView style={styles.tableScroll}>
                    {egresosFiltrados.map((item, idx) => (
                      <View
                        key={item.id}
                        style={[
                          styles.tableRow,
                          idx % 2 === 1 && styles.tableRowAlt,
                        ]}
                      >
                        <View style={{ width: 140 }}>
                          <Text style={styles.dateTimeText}>{item.fechaHoraFormateada}</Text>
                          <Text style={[styles.subtipoBadge, styles.subtipoBadgeEgreso]}>
                            {item.subtipo}
                          </Text>
                        </View>

                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.rowConcepto} numberOfLines={2}>
                            {item.concepto}
                          </Text>
                          {item.descripcionDetallada && (
                            <Text style={styles.rowSubDetalle} numberOfLines={1}>
                              {item.descripcionDetallada}
                            </Text>
                          )}
                        </View>

                        <View style={{ width: 110 }}>
                          <Text style={styles.rowMetodo}>{item.metodoPago}</Text>
                          <Text style={styles.rowOp} numberOfLines={1}>
                            {item.nroOperacion}
                          </Text>
                        </View>

                        <View style={{ width: 100, alignItems: 'flex-end' }}>
                          <Text style={[styles.rowMonto, { color: '#DC2626' }]}>
                            −{formatCurrency(item.monto)}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                )}

                <View style={[styles.columnFooter, { borderTopColor: '#FECACA' }]}>
                  <Text style={styles.footerLabel}>TOTAL EGRESOS:</Text>
                  <Text style={[styles.footerAmount, { color: '#DC2626' }]}>
                    {formatCurrency(totalEgresos)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* 6. Barra Resumen Global al Pie */}
        <View style={styles.balanceSummaryBar}>
          <View style={styles.balanceSummaryItem}>
            <Text style={styles.balanceSummarySub}>TOTAL INGRESOS (+)</Text>
            <Text style={[styles.balanceSummaryVal, { color: '#059669' }]}>
              +{formatCurrency(totalIngresos)}
            </Text>
          </View>
          <Text style={styles.balanceSymbol}>−</Text>
          <View style={styles.balanceSummaryItem}>
            <Text style={styles.balanceSummarySub}>TOTAL EGRESOS (−)</Text>
            <Text style={[styles.balanceSummaryVal, { color: '#DC2626' }]}>
              −{formatCurrency(totalEgresos)}
            </Text>
          </View>
          <Text style={styles.balanceSymbol}>=</Text>
          <View style={styles.balanceSummaryItem}>
            <Text style={styles.balanceSummarySub}>DIFERENCIA / SALDO NETO</Text>
            <Text
              style={[
                styles.balanceSummaryVal,
                { color: saldoNeto >= 0 ? Colors.primary600 : '#DC2626' },
              ]}
            >
              {formatCurrency(saldoNeto)}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAE7',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    gap: 4,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textDark,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  refreshBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textDark,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: Colors.primary600,
    shadowColor: Colors.primary600,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  printBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  filterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5EAE7',
    gap: 14,
  },
  filterCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  presetBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetBtnActive: {
    backgroundColor: '#EAF6EF',
    borderColor: Colors.primary600,
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  presetBtnTextActive: {
    color: Colors.primary600,
    fontWeight: '700',
  },
  filterInputsRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  filterInputCol: {
    flex: 1,
    minWidth: 180,
    gap: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  inputField: {
    height: 38,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    fontSize: 12,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  selectWrapper: {
    height: 38,
  },
  kpiContainer: {
    flexDirection: 'row',
    gap: 14,
    flexWrap: 'wrap',
  },
  kpiCard: {
    flex: 1,
    minWidth: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5EAE7',
  },
  kpiCardIngresos: {
    borderLeftWidth: 4,
    borderLeftColor: '#059669',
  },
  kpiCardEgresos: {
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
  },
  kpiCardSaldo: {
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary600,
  },
  kpiTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  kpiIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 8,
  },
  kpiSubRow: {
    marginTop: 6,
  },
  kpiSubText: {
    fontSize: 11,
    color: '#64748B',
  },
  viewModeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  viewModeTabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 4,
  },
  viewModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  viewModeBtnActive: {
    backgroundColor: '#EAF6EF',
  },
  viewModeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  viewModeBtnTextActive: {
    color: Colors.primary600,
    fontWeight: '700',
  },
  viewModeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  orderBtnText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  /* ESTILOS TABLA UNIFICADA */
  unifiedTableCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  unifiedTableHeader: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unifiedTableTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  unifiedTableThRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  unifiedTh: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  unifiedTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  unifiedTdText: {
    fontSize: 12,
  },
  montoCell: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  montoText: {
    fontSize: 12,
    fontWeight: '700',
  },
  miniTag: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  miniTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  unifiedTableFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderTopWidth: 2,
    borderTopColor: '#CBD5E1',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  footerMontoBox: {
    alignItems: 'flex-end',
    paddingHorizontal: 8,
  },
  /* ESTILOS DOS COLUMNAS */
  columnsWrapper: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
  },
  columnsWrapperMobile: {
    flexDirection: 'column',
  },
  columnContainer: {
    flex: 1,
    minWidth: 0,
    width: '100%',
  },
  columnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  columnHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  columnHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  columnBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  columnBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tableCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 0,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tableTh: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  tableScroll: {
    maxHeight: 520,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tableRowAlt: {
    backgroundColor: '#FAFAFA',
  },
  dateTimeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1E293B',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  subtipoBadge: {
    fontSize: 9,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  subtipoBadgeEgreso: {
    backgroundColor: '#FEF2F2',
    color: '#DC2626',
  },
  rowConcepto: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
    flexShrink: 1,
  },
  rowSubDetalle: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  rowMetodo: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
  },
  rowOp: {
    fontSize: 10,
    color: '#94A3B8',
  },
  rowMonto: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyState: {
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  emptyStateText: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },
  columnFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 2,
  },
  footerLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  footerAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  balanceSummaryBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
    flexWrap: 'wrap',
    marginTop: 8,
  },
  balanceSummaryItem: {
    alignItems: 'center',
  },
  balanceSummarySub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  balanceSummaryVal: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  balanceSymbol: {
    fontSize: 20,
    fontWeight: '800',
    color: '#94A3B8',
  },
  loadingBox: {
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
});
