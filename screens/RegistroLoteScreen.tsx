import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { useTheme } from '../services/themeService';
import { useMarcoPaginaContext } from '../components/ui/MarcoPagina';
import {
  Save,
  Sparkles,
  CheckCircle2,
  Layers,
  AlertCircle,
  Plus,
  Table,
  Trash2,
  Copy,
  DollarSign,
  Maximize2,
  Building2,
  Check,
  Coins,
  RefreshCw,
} from 'lucide-react-native';
import CustomModal, { ModalDetailItem } from '../components/CustomModal';
import { api } from '../services/api';
import { emitirTresPitidos } from '../services/soundService';
import { SCREENS } from '../constants/Screens';
import { Manzana } from '../types';
import { useTranslation } from 'react-i18next';

export interface RegistroLoteScreenProps {
  onBack?: () => void;
  onNavigate?: (screenName: string, params?: any) => void;
  routeParams?: any;
}

export interface LoteTableRow {
  id: string;
  numero: string;
  manzana: string;
  area: string;
  perimetro: string;
  precio: string;
  estado: string;
}

// Ancho base de la tabla (suma proporcional de columnas)
const ANCHO_BASE_TABLA = 880;

// Formateador estándar de moneda nacional (Soles Peruanos S/)
const formatearSoles = (monto: number): string => {
  return `S/ ${Number(monto || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function RegistroLoteScreen({
  onBack,
  onNavigate,
  routeParams,
}: RegistroLoteScreenProps) {
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { theme } = useTheme();
  const tokens = theme.tokens;
  const { estiloScrollContenido } = useMarcoPaginaContext();
  const styles = useMemo(() => crearEstilos(tokens), [tokens]);
  const [layoutWidth, setLayoutWidth] = useState(0);

  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState<string>(
    routeParams?.projectId || ''
  );

  const [manzanas, setManzanas] = useState<Manzana[]>([]);
  const [selectedManzanaId, setSelectedManzanaId] = useState<string>('');
  const [selectedManzanaNombre, setSelectedManzanaNombre] = useState<string>('');
  const [isLoadingManzanas, setIsLoadingManzanas] = useState<boolean>(false);
  const [customManzana, setCustomManzana] = useState<string>('');

  const [lotesProyecto, setLotesProyecto] = useState<any[]>([]);
  const [isLoadingLotes, setIsLoadingLotes] = useState<boolean>(false);

  const [modo, setModo] = useState<'tabla' | 'individual'>('tabla');

  const [loteDesde, setLoteDesde] = useState<string>('1');
  const [loteHasta, setLoteHasta] = useState<string>('20');
  const [areaBase, setAreaBase] = useState<string>('120');
  const [perimetroBase, setPerimetroBase] = useState<string>('48');
  const [precioBase, setPrecioBase] = useState<string>('36000');

  const [tableRows, setTableRows] = useState<LoteTableRow[]>([]);

  const [lotNumber, setLotNumber] = useState<string>('105');
  const [singleArea, setSingleArea] = useState<string>('120');
  const [singlePerimetro, setSinglePerimetro] = useState<string>('48');
  const [singlePrice, setSinglePrice] = useState<string>('36000');

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveProgress, setSaveProgress] = useState<string>('');

  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>('');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [alertDetails, setAlertDetails] = useState<ModalDetailItem[] | undefined>(undefined);
  const [alertQuestion, setAlertQuestion] = useState<string | undefined>(undefined);
  const [alertType, setAlertType] = useState<'success' | 'error' | 'info'>('error');
  const [showCancel, setShowCancel] = useState<boolean>(false);
  const [confirmText, setConfirmText] = useState<string>('NUEVO REGISTRO');
  const [cancelText, setCancelText] = useState<string>('SALIR');
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => void) | null>(null);
  const [onCloseCallback, setOnCloseCallback] = useState<(() => void) | null>(null);

  const generarFilasTabla = (
    desde: string,
    hasta: string,
    area: string,
    perimetro: string,
    precio: string,
    mzNombre: string
  ) => {
    const start = parseInt(desde, 10);
    const end = parseInt(hasta, 10);

    if (isNaN(start) || isNaN(end) || start <= 0 || end < start) return;

    const count = Math.min(end - start + 1, 150);
    const newRows: LoteTableRow[] = [];

    for (let i = 0; i < count; i++) {
      const num = start + i;

      newRows.push({
        id: `row-${num}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        numero: String(num),
        manzana: mzNombre || 'Manzana A',
        area: area || '120',
        perimetro: perimetro || '48',
        precio: precio || '36000',
        estado: 'Disponible',
      });
    }

    setTableRows(newRows);
  };

  const poblarTablaConLotes = (
    todosLotes: any[],
    targetMzId: string,
    targetMzNombre: string
  ) => {
    const normMz = (targetMzNombre || '').trim().toLowerCase();
    const lotesFiltrados = (todosLotes || []).filter((l: any) => {
      const matchId = targetMzId && String(l.manzanaId || '').trim() === String(targetMzId).trim();
      const lMzName = (l.manzana || l.manzanaNombre || '').trim().toLowerCase();
      const matchName = normMz && (lMzName === normMz || lMzName === `manzana ${normMz}` || `manzana ${lMzName}` === normMz);
      return matchId || matchName;
    });

    if (lotesFiltrados.length > 0) {
      const lotesOrdenados = [...lotesFiltrados].sort((a, b) => {
        const numA = parseInt(a.numero, 10);
        const numB = parseInt(b.numero, 10);
        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
        return String(a.numero).localeCompare(String(b.numero), undefined, { numeric: true });
      });

      const rows: LoteTableRow[] = lotesOrdenados.map((l: any) => ({
        id: String(l.id),
        numero: String(l.numero),
        manzana: targetMzNombre || l.manzana || 'Manzana A',
        area: String(l.area != null ? l.area : '120'),
        perimetro: String(l.perimetro != null ? l.perimetro : '48'),
        precio: String(l.precio != null ? l.precio : '36000'),
        estado: l.estado || 'Disponible',
      }));

      setTableRows(rows);
      if (rows[0]) {
        setLoteDesde(rows[0].numero);
        setLoteHasta(rows[rows.length - 1].numero);
        if (rows[0].precio) setPrecioBase(rows[0].precio);
      }
    } else {
      generarFilasTabla(
        loteDesde || '1',
        loteHasta || '20',
        areaBase || '120',
        perimetroBase || '48',
        precioBase || '36000',
        targetMzNombre || 'Manzana A'
      );
    }
  };

  const cargarLotesPorProyecto = async (projId: string, mzId?: string, mzNombre?: string) => {
    if (!projId) {
      setLotesProyecto([]);
      return;
    }
    try {
      setIsLoadingLotes(true);
      const res = await api.getLotesPorProyecto(projId);
      if (res && res.success && Array.isArray(res.data)) {
        setLotesProyecto(res.data);
        poblarTablaConLotes(
          res.data,
          mzId !== undefined ? mzId : selectedManzanaId,
          mzNombre !== undefined ? mzNombre : selectedManzanaNombre
        );
      } else {
        setLotesProyecto([]);
      }
    } catch (e) {
      console.warn('Error al cargar lotes del proyecto:', e);
      setLotesProyecto([]);
    } finally {
      setIsLoadingLotes(false);
    }
  };

  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await api.getProyectos();

        if (res && res.success) {
          if (res.data && res.data.length > 0) {
            const list = res.data.map((p: any) => ({
              id: String(p.id),
              title: p.titulo || p.title,
              location: p.ubicacion || p.location,
            }));

            setProjects(list);

            const initialProjId = routeParams?.projectId || list[0].id;
            setProjectId(initialProjId);
            cargarManzanasPorProyecto(initialProjId);
          } else {
            setProjects([]);
            setProjectId('');
            setManzanas([]);
            setSelectedManzanaId('');
            setSelectedManzanaNombre('');
            setLotesProyecto([]);
          }
        }
      } catch (e) {
        console.warn('Error cargando proyectos:', e);
        setProjects([]);
        setProjectId('');
        setManzanas([]);
      }
    }

    loadProjects();
  }, [routeParams?.projectId]);

  const cargarManzanasPorProyecto = async (projId: string) => {
    if (!projId) {
      setManzanas([]);
      setSelectedManzanaId('');
      setSelectedManzanaNombre('');
      setLotesProyecto([]);
      return;
    }

    try {
      setIsLoadingManzanas(true);
      const res = await api.getManzanasPorProyecto(projId);

      if (res && res.success && res.data && res.data.length > 0) {
        setManzanas(res.data);

        const firstMz = res.data[0];
        setSelectedManzanaId(firstMz.id);
        setSelectedManzanaNombre(firstMz.nombre);
        setCustomManzana('');

        // Cargar lotes del proyecto y poblar tabla para la primera manzana
        cargarLotesPorProyecto(projId, firstMz.id, firstMz.nombre);
      } else {
        setManzanas([]);
        setSelectedManzanaId('');
        setSelectedManzanaNombre('');
        generarFilasTabla('1', '20', '120', '48', '36000', 'Manzana A');
      }
    } catch (e) {
      console.warn('Error al cargar manzanas por proyecto:', e);
      setManzanas([]);
      setSelectedManzanaId('');
    } finally {
      setIsLoadingManzanas(false);
    }
  };

  const handleSelectProject = (projId: string) => {
    setProjectId(projId);
    cargarManzanasPorProyecto(projId);
  };

  const handleSelectManzana = (mz: Manzana) => {
    setSelectedManzanaId(mz.id);
    setSelectedManzanaNombre(mz.nombre);
    setCustomManzana('');
    poblarTablaConLotes(lotesProyecto, mz.id, mz.nombre);
  };

  const handleLotNumberChange = (val: string) => {
    const cleanNum = val.replace(/[^0-9a-zA-Z-]/g, '');
    setLotNumber(cleanNum);

    if (cleanNum && lotesProyecto.length > 0) {
      const targetMzNom = customManzana || selectedManzanaNombre;
      const match = lotesProyecto.find((l: any) => {
        const matchMz = (selectedManzanaId && String(l.manzanaId).trim() === String(selectedManzanaId).trim()) ||
          (l.manzana && l.manzana.trim().toLowerCase() === targetMzNom.trim().toLowerCase()) ||
          (l.manzanaNombre && l.manzanaNombre.trim().toLowerCase() === targetMzNom.trim().toLowerCase());
        return matchMz && String(l.numero).trim().toLowerCase() === cleanNum.trim().toLowerCase();
      });
      if (match) {
        if (match.precio != null) setSinglePrice(String(match.precio));
        if (match.area != null) setSingleArea(String(match.area));
        if (match.perimetro != null) setSinglePerimetro(String(match.perimetro));
      }
    }
  };

  const currentProject =
    projects.find(p => p.id === projectId) || projects[0];

  const aplicarPreset = (d: string, h: string) => {
    setLoteDesde(d);
    setLoteHasta(h);

    generarFilasTabla(
      d,
      h,
      areaBase,
      perimetroBase,
      precioBase,
      customManzana || selectedManzanaNombre
    );
  };

  const updateTableCell = (
    index: number,
    field: keyof LoteTableRow,
    value: string
  ) => {
    let cleanValue = value;
    if (field === 'numero') {
      cleanValue = value.replace(/[^0-9a-zA-Z-]/g, '');
    } else if (field === 'area' || field === 'perimetro' || field === 'precio') {
      cleanValue = value.replace(/[^0-9.]/g, '');
    }
    setTableRows(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: cleanValue };
      return copy;
    });
  };

  const handleAddRow = () => {
    const nextNumber =
      tableRows.length > 0
        ? (parseInt(tableRows[tableRows.length - 1].numero, 10) ||
          tableRows.length) + 1
        : 1;

    setTableRows(prev => [
      ...prev,
      {
        id: `row-${nextNumber}-${Date.now()}`,
        numero: String(nextNumber),
        manzana: customManzana || selectedManzanaNombre || 'Manzana A',
        area: areaBase || '120',
        perimetro: perimetroBase || '48',
        precio: precioBase || '36000',
        estado: 'Disponible',
      },
    ]);
  };

  const handleDeleteRow = (index: number) => {
    setTableRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleApplyAreaToAll = () => {
    if (!areaBase) return;
    setTableRows(prev => prev.map(r => ({ ...r, area: areaBase })));
  };

  const handleApplyPerimetroToAll = () => {
    if (!perimetroBase) return;
    setTableRows(prev =>
      prev.map(r => ({ ...r, perimetro: perimetroBase }))
    );
  };

  const handleApplyPriceToAll = () => {
    if (!precioBase) return;
    setTableRows(prev => prev.map(r => ({ ...r, precio: precioBase })));
  };

  const totalLotesCount = tableRows.length;

  const totalAreaSum = useMemo(
    () => tableRows.reduce((acc, row) => acc + (parseFloat(row.area) || 0), 0),
    [tableRows]
  );

  const totalPerimetroSum = useMemo(
    () =>
      tableRows.reduce(
        (acc, row) => acc + (parseFloat(row.perimetro) || 0),
        0
      ),
    [tableRows]
  );

  const totalPrecioSum = useMemo(
    () =>
      tableRows.reduce(
        (acc, row) => acc + (parseFloat(row.precio) || 0),
        0
      ),
    [tableRows]
  );

  const triggerAlert = (
    title: string,
    message: string = '',
    type: 'success' | 'error' | 'info' = 'error',
    hasCancel: boolean = false,
    confirmTxt: string = 'NUEVO REGISTRO',
    cancelTxt: string = 'SALIR',
    details?: ModalDetailItem[],
    question?: string,
    onConfirm: (() => void) | null = null,
    onClose: (() => void) | null = null
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setShowCancel(hasCancel);
    setConfirmText(confirmTxt);
    setCancelText(cancelTxt);
    setAlertDetails(details);
    setAlertQuestion(question);
    setOnConfirmCallback(() => onConfirm);
    setOnCloseCallback(() => onClose);
    setAlertVisible(true);
  };

  const handleSave = async () => {
    const manzanaFinal = (
      customManzana.trim() ||
      selectedManzanaNombre ||
      'Manzana A'
    ).trim();

    if (modo === 'individual') {
      const parsedPrice = parseFloat(singlePrice);
      const parsedArea = parseFloat(singleArea) || 120;
      const parsedPerimetro = parseFloat(singlePerimetro) || 48;

      if (!singlePrice.trim() || isNaN(parsedPrice) || parsedPrice <= 0) {
        triggerAlert(
          'Precio Inválido',
          'El precio de venta debe ser un número válido mayor a 0 en Soles (S/).',
          'error'
        );
        return;
      }

      if (!lotNumber.trim()) {
        triggerAlert(
          'Número de Lote Requerido',
          'Debe ingresar el número de lote.',
          'error'
        );
        return;
      }

      setIsSaving(true);

      try {
        const datosLote = {
          proyectoId: projectId,
          manzanaId: selectedManzanaId || manzanaFinal,
          numero: lotNumber.trim(),
          area: parsedArea,
          perimetro: parsedPerimetro,
          precio: parsedPrice,
          estado: 'Disponible',
          coordX: 0,
          coordY: 0,
          agua: true,
          luz: true,
          desague: true,
          internet: true,
          empresaId: (currentProject as any)?.empresaId || (currentProject as any)?.EmpresaId || 1,
          empresa: (currentProject as any)?.empresa || (currentProject as any)?.Empresa || 'Inmobiliaria Geoventas',
        };

        const loteExistente = lotesProyecto.find((l: any) => {
          const targetMzNom = customManzana || selectedManzanaNombre;
          const matchMz = (selectedManzanaId && String(l.manzanaId).trim() === String(selectedManzanaId).trim()) ||
            (l.manzana && l.manzana.trim().toLowerCase() === targetMzNom.trim().toLowerCase()) ||
            (l.manzanaNombre && l.manzanaNombre.trim().toLowerCase() === targetMzNom.trim().toLowerCase());
          return matchMz && String(l.numero).trim().toLowerCase() === lotNumber.trim().toLowerCase();
        });

        let res;
        if (loteExistente && loteExistente.id) {
          res = await api.actualizarLote(loteExistente.id, datosLote);
        } else {
          res = await api.crearLote(datosLote);
        }

        if (res && res.success) {
          await cargarLotesPorProyecto(projectId, selectedManzanaId, manzanaFinal);
          emitirTresPitidos();
          const detallesGrabados: ModalDetailItem[] = [
            { label: 'Proyecto', value: currentProject?.title || 'Proyecto' },
            { label: 'Manzana', value: manzanaFinal },
            { label: 'Número de Lote', value: `Lote ${lotNumber.trim()}` },
            { label: 'Área', value: `${parsedArea} m²` },
            { label: 'Perímetro', value: `${parsedPerimetro} ml` },
            {
              label: 'Precio de Venta',
              value: formatearSoles(parsedPrice),
            },
            { label: 'Estado', value: 'Disponible' },
            {
              label: 'Operación',
              value: loteExistente ? 'Actualización de Precio' : 'Nuevo Registro',
            },
            {
              label: 'Servicios',
              value: 'Agua, Luz, Desagüe, Internet',
            },
          ];

          triggerAlert(
            loteExistente ? '¡Precio de Lote Actualizado!' : '¡Lote Grabado Exitosamente!',
            'El registro ha sido almacenado correctamente en la base de datos SQL.',
            'success',
            true,
            'NUEVO REGISTRO',
            'SALIR',
            detallesGrabados,
            '¿Desea agregar o modificar un nuevo registro?',
            () => {
              setLotNumber(
                String((parseInt(lotNumber, 10) || 0) + 1)
              );
            },
            () => {
              if (onBack) onBack();
            }
          );
        } else {
          triggerAlert(
            'Error al Registrar',
            res?.message || 'No se pudo registrar o actualizar el lote.',
            'error'
          );
        }
      } catch (error: any) {
        console.error('Error guardando lote:', error);
        triggerAlert(
          'Error de Servidor',
          `Error de conexión: ${error?.message || error}`,
          'error'
        );
      } finally {
        setIsSaving(false);
      }
    } else {
      if (tableRows.length === 0) {
        triggerAlert(
          'Tabla Vacía',
          'Genere o agregue filas a la tabla de lotes antes de grabar.',
          'error'
        );
        return;
      }

      for (let i = 0; i < tableRows.length; i++) {
        const r = tableRows[i];

        if (!r.numero.trim()) {
          triggerAlert(
            'Fila Incompleta',
            `La fila #${i + 1} no tiene un número de lote válido.`,
            'error'
          );
          return;
        }

        const p = parseFloat(r.precio);

        if (isNaN(p) || p <= 0) {
          triggerAlert(
            'Precio Inválido',
            `El lote #${r.numero} en la fila #${i + 1} tiene un precio inválido en Soles (S/).`,
            'error'
          );
          return;
        }
      }

      setIsSaving(true);

      try {
        let guardados = 0;
        let actualizados = 0;
        const total = tableRows.length;

        for (let i = 0; i < total; i++) {
          const row = tableRows[i];
          const isExisting = row.id && !row.id.startsWith('row-');

          setSaveProgress(
            `${isExisting ? 'Actualizando' : 'Grabando'} Lote ${row.numero} en ${row.manzana} (${i + 1} de ${total})...`
          );

          const datosLote = {
            id: isExisting ? row.id : undefined,
            proyectoId: projectId,
            manzanaId: selectedManzanaId || row.manzana || manzanaFinal,
            numero: row.numero.trim(),
            area: parseFloat(row.area) || 120,
            perimetro: parseFloat(row.perimetro) || 48,
            precio: parseFloat(row.precio) || 0,
            estado: row.estado || 'Disponible',
            coordX: 0,
            coordY: 0,
            agua: true,
            luz: true,
            desague: true,
            internet: true,
            empresaId: (currentProject as any)?.empresaId || (currentProject as any)?.EmpresaId || 1,
            empresa: (currentProject as any)?.empresa || (currentProject as any)?.Empresa || 'Inmobiliaria Geoventas',
          };

          if (isExisting) {
            await api.actualizarLote(row.id, datosLote);
            actualizados++;
          } else {
            await api.crearLote(datosLote);
            guardados++;
          }
        }

        await cargarLotesPorProyecto(projectId, selectedManzanaId, manzanaFinal);
        emitirTresPitidos();

        const detallesGrabados: ModalDetailItem[] = [
          { label: 'Proyecto', value: currentProject?.title || 'Proyecto' },
          {
            label: 'Total Lotes Procesados',
            value: `${guardados + actualizados} Lotes (${actualizados} actualizados, ${guardados} nuevos)`,
          },
          {
            label: 'Área Total de Lotes',
            value: `${totalAreaSum.toLocaleString('es-PE')} m²`,
          },
          {
            label: 'Perímetro Total',
            value: `${totalPerimetroSum.toLocaleString('es-PE')} ml`,
          },
          {
            label: 'Valor Comercial Total',
            value: formatearSoles(totalPrecioSum),
          },
          { label: 'Primer Lote', value: `Lote ${tableRows[0]?.numero}` },
          {
            label: 'Último Lote',
            value: `Lote ${tableRows[tableRows.length - 1]?.numero}`,
          },
          { label: 'Estado', value: 'Disponible' },
        ];

        triggerAlert(
          `¡${guardados + actualizados} Lotes Procesados en SQL Server!`,
          'Todos los precios y lotes se almacenaron correctamente en la base de datos SQL.',
          'success',
          true,
          'NUEVO REGISTRO',
          'SALIR',
          detallesGrabados,
          '¿Desea registrar más lotes?',
          () => {
            const lastNum = parseInt(
              tableRows[tableRows.length - 1]?.numero || '20',
              10
            );
            const nextStart = lastNum + 1;
            setLoteDesde(String(nextStart));
            setLoteHasta(String(nextStart + 19));

            generarFilasTabla(
              String(nextStart),
              String(nextStart + 19),
              areaBase,
              perimetroBase,
              precioBase,
              customManzana || selectedManzanaNombre
            );
          },
          () => {
            if (onBack) onBack();
          }
        );
      } catch (error: any) {
        console.error('Error guardando tabla de lotes:', error);
        triggerAlert(
          'Error en Grabación de Tabla',
          `Se interrumpió el proceso: ${error?.message || error}`,
          'error'
        );
      } finally {
        setIsSaving(false);
        setSaveProgress('');
      }
    }
  };

  // Adaptación al ancho real disponible dentro del sistema.
  const viewportWidth = layoutWidth || windowWidth;
  const isMobile = viewportWidth < 680;
  const isTablet = viewportWidth < 1020;
  const horizontalPadding = isMobile ? 12 : isTablet ? 18 : 24;

  // Ancho mínimo responsive para la tabla editable tipo Excel
  const tableWidth = Math.max(
    ANCHO_BASE_TABLA,
    Math.min(viewportWidth, 1440) - (isMobile ? 32 : isTablet ? 48 : 64)
  );

  const tableScale = tableWidth / ANCHO_BASE_TABLA;

  const columns = {
    index: { width: Math.round(44 * tableScale) },
    numero: { width: Math.round(100 * tableScale) },
    manzana: { width: Math.round(140 * tableScale) },
    area: { width: Math.round(110 * tableScale) },
    perimetro: { width: Math.round(120 * tableScale) },
    precio: { width: Math.round(160 * tableScale) },
    estado: { width: Math.round(126 * tableScale) },
    accion: { width: Math.round(80 * tableScale) },
  };

  const desdeNumero = parseInt(loteDesde, 10);
  const hastaNumero = parseInt(loteHasta, 10);

  const cantidadAGenerar =
    Number.isFinite(desdeNumero) &&
      Number.isFinite(hastaNumero) &&
      desdeNumero > 0 &&
      hastaNumero >= desdeNumero
      ? Math.min(hastaNumero - desdeNumero + 1, 150)
      : 0;

  return (
    <View
      style={styles.container}
      onLayout={event => {
        setLayoutWidth(event.nativeEvent.layout.width);
      }}
    >
      <CustomModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        details={alertDetails}
        question={alertQuestion}
        type={alertType}
        showCancel={showCancel}
        confirmText={confirmText}
        cancelText={cancelText}
        onConfirm={() => {
          setAlertVisible(false);
          if (onConfirmCallback) onConfirmCallback();
        }}
        onClose={() => {
          setAlertVisible(false);
          if (onCloseCallback) onCloseCallback();
        }}
      />

      {/* ENCABEZADO SUPERIOR ELEGANTE */}
      <View style={styles.header}>
        <View
          style={[
            styles.headerInner,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.headerTitleGroup}>
            <Text
              style={[
                styles.headerTitle,
                isMobile && styles.headerTitleMobile,
              ]}
              numberOfLines={1}
            >
              {t('registroLote.title', 'Alta y Registro de Lotes')}
            </Text>
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>
                {modo === 'tabla' ? 'Lotes Masivos' : 'Lote Individual'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding },
          estiloScrollContenido,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
      >
        <View style={styles.mainContent}>

          {/* SELECCIÓN DE PROYECTO Y MANZANA */}
          <View
            style={[
              styles.selectorGrid,
              isTablet && styles.selectorGridStacked,
            ]}
          >
            {/* CARD 01: PROYECTO */}
            <View
              style={[
                styles.selectorCard,
                !isTablet && styles.selectorHalf,
              ]}
            >
              <View style={styles.cardHeading}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepNumber}>01</Text>
                </View>
                <Text style={styles.cardHeadingText}>
                  {t(
                    'registroLote.selectProject',
                    'Seleccionar Proyecto Activo *'
                  )}
                </Text>
              </View>

              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.optionTrack}
                style={styles.optionScroll}
              >
                {projects.length === 0 ? (
                  <Text style={styles.emptyProjects}>
                    No hay proyectos registrados en la base de datos.
                  </Text>
                ) : (
                  projects.map(project => {
                    const isSelected = projectId === project.id;
                    return (
                      <TouchableOpacity
                        key={project.id}
                        onPress={() => handleSelectProject(project.id)}
                        style={[
                          styles.optionChip,
                          isSelected && styles.optionChipSelected,
                        ]}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Building2
                          size={14}
                          color={isSelected ? Colors.white : Colors.primary}
                        />
                        <Text
                          style={[
                            styles.optionChipText,
                            isSelected && styles.optionChipTextSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {project.title}
                        </Text>
                        {isSelected && (
                          <Check size={13} color={Colors.white} />
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>

            {/* CARD 02: MANZANA */}
            <View
              style={[
                styles.selectorCard,
                !isTablet && styles.selectorHalf,
              ]}
            >
              <View style={styles.cardHeading}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepNumber}>02</Text>
                </View>
                <Text style={styles.cardHeadingText}>
                  {t(
                    'registroLote.selectBlock',
                    'Manzana del Proyecto *'
                  )}
                </Text>

                {isLoadingManzanas && (
                  <ActivityIndicator
                    size="small"
                    color={Colors.primary}
                    style={{ marginLeft: 6 }}
                  />
                )}
              </View>

              {isLoadingManzanas && manzanas.length === 0 ? (
                <Text style={styles.emptyProjects}>
                  {t('common.loading', 'Cargando manzanas del proyecto...')}
                </Text>
              ) : manzanas.length > 0 ? (
                <>
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.optionTrack}
                    style={styles.optionScroll}
                  >
                    {manzanas.map(manzana => {
                      const isSelected = selectedManzanaId === manzana.id;
                      return (
                        <TouchableOpacity
                          key={manzana.id}
                          onPress={() => handleSelectManzana(manzana)}
                          style={[
                            styles.optionChip,
                            styles.manzanaChip,
                            isSelected && styles.optionChipSelected,
                          ]}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                        >
                          <Layers
                            size={14}
                            color={
                              isSelected ? Colors.white : Colors.textSecondary
                            }
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.optionChipText,
                              isSelected && styles.optionChipTextSelected,
                            ]}
                          >
                            {manzana.nombre}
                          </Text>
                          {isSelected && (
                            <Check size={13} color={Colors.white} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text
                    style={styles.selectorHelper}
                    numberOfLines={2}
                  >
                    Manzana asignada: <Text style={styles.selectorHelperStrong}>{selectedManzanaNombre}</Text>
                    {' '}({manzanas.length} manzanas vinculadas en {currentProject?.title})
                  </Text>
                </>
              ) : (
                <View
                  style={[
                    styles.missingBlock,
                    isMobile && styles.missingBlockMobile,
                  ]}
                >
                  <AlertCircle
                    size={16}
                    color={Colors.stateWarning}
                  />

                  <View style={styles.missingBlockBody}>
                    <Text style={styles.missingBlockText}>
                      No se encontraron manzanas registradas para "{currentProject?.title}".
                    </Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Escriba el nombre de la manzana (ej: Manzana A)"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={customManzana}
                      onChangeText={value => {
                        setCustomManzana(value);
                        setTableRows(prev =>
                          prev.map(row => ({
                            ...row,
                            manzana: value,
                          }))
                        );
                      }}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.addBlockButton}
                    onPress={() =>
                      onNavigate?.(
                        SCREENS.REGISTRO_MANZANA,
                        { projectId }
                      )
                    }
                    activeOpacity={0.8}
                    accessibilityRole="button"
                  >
                    <Plus size={14} color={Colors.white} />
                    <Text style={styles.addBlockButtonText}>
                      Alta Mz
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          {/* CONTROL SEGMENTADO DE MODO DE INGRESO */}
          <View style={styles.modeSwitch}>
            <TouchableOpacity
              style={[
                styles.modeButton,
                modo === 'tabla' && styles.modeButtonSelected,
              ]}
              onPress={() => setModo('tabla')}
              activeOpacity={0.85}
              accessibilityRole="tab"
              accessibilityState={{
                selected: modo === 'tabla',
              }}
            >
              <Table
                size={16}
                color={modo === 'tabla' ? Colors.white : Colors.textSecondary}
              />
              <Text
                numberOfLines={isMobile ? 2 : 1}
                style={[
                  styles.modeButtonText,
                  modo === 'tabla' && styles.modeButtonTextSelected,
                ]}
              >
                {isMobile
                  ? 'Tabla Masiva (Excel)'
                  : 'Tabla Masiva de Lotes (Estilo Excel)'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeButton,
                modo === 'individual' && styles.modeButtonSelected,
              ]}
              onPress={() => setModo('individual')}
              activeOpacity={0.85}
              accessibilityRole="tab"
              accessibilityState={{
                selected: modo === 'individual',
              }}
            >
              <Plus
                size={16}
                color={modo === 'individual' ? Colors.white : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.modeButtonText,
                  modo === 'individual' && styles.modeButtonTextSelected,
                ]}
              >
                Registro Individual de Lote
              </Text>
            </TouchableOpacity>
          </View>

          {modo === 'individual' ? (
            /* REGISTRO INDIVIDUAL */
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  Datos Principales del Lote
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Ingrese las especificaciones del lote individual a registrar.
                </Text>
              </View>

              <View style={styles.fieldGrid}>
                <View
                  style={[
                    styles.field,
                    isMobile ? styles.fieldFull : styles.fieldQuarter,
                  ]}
                >
                  <Text style={styles.fieldLabel}>
                    Número de Lote *
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: 105"
                    placeholderTextColor={Colors.textPlaceholder}
                    value={lotNumber}
                    onChangeText={handleLotNumberChange}
                    keyboardType="numeric"
                    inputMode="numeric"
                  />
                </View>

                <View
                  style={[
                    styles.field,
                    isMobile ? styles.fieldFull : styles.fieldQuarter,
                  ]}
                >
                  <Text style={styles.fieldLabel}>
                    Área (m²) *
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: 120"
                    placeholderTextColor={Colors.textPlaceholder}
                    value={singleArea}
                    onChangeText={(val) => setSingleArea(val.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    inputMode="numeric"
                  />
                </View>

                <View
                  style={[
                    styles.field,
                    isMobile ? styles.fieldFull : styles.fieldQuarter,
                  ]}
                >
                  <Text style={styles.fieldLabel}>
                    Perímetro (ml)
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: 48"
                    placeholderTextColor={Colors.textPlaceholder}
                    value={singlePerimetro}
                    onChangeText={(val) => setSinglePerimetro(val.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    inputMode="numeric"
                  />
                </View>

                <View
                  style={[
                    styles.field,
                    isMobile ? styles.fieldFull : styles.fieldQuarter,
                  ]}
                >
                  <Text style={styles.fieldLabel}>
                    Precio de Venta (S/) *
                  </Text>
                  <View style={styles.inputMoneyContainer}>
                    <Text style={styles.moneyPrefix}>S/</Text>
                    <TextInput
                      style={[styles.input, styles.inputMoney]}
                      placeholder="36000"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={singlePrice}
                      onChangeText={(val) => setSinglePrice(val.replace(/[^0-9.]/g, ''))}
                      keyboardType="numeric"
                      inputMode="numeric"
                    />
                  </View>
                </View>
              </View>
            </View>
          ) : (
            /* REGISTRO MASIVO CON GENERADOR */
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  Parámetros de Generación Masiva
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Configure la numeración correlativa y valores base para proyectar la tabla.
                </Text>
              </View>

              {/* PRESETS RÁPIDOS */}
              <View style={styles.presetRow}>
                <Text style={styles.presetLabel}>
                  Presets Rápidos:
                </Text>

                <TouchableOpacity
                  style={styles.presetButton}
                  onPress={() => aplicarPreset('1', '20')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.presetText}>
                    Lotes 1 al 20
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.presetButton}
                  onPress={() => aplicarPreset('1', '40')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.presetText}>
                    Lotes 1 al 40
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.presetButton}
                  onPress={() => aplicarPreset('21', '40')}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.presetText}>
                    Lotes 21 al 40
                  </Text>
                </TouchableOpacity>
              </View>

              {/* PARÁMETROS BASE */}
              <View style={styles.fieldsPanel}>
                <View style={styles.fieldGrid}>
                  <View
                    style={[
                      styles.field,
                      isMobile ? styles.fieldHalf : styles.fieldFifth,
                    ]}
                  >
                    <Text style={styles.fieldLabel}>
                      Desde *
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="1"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={loteDesde}
                      onChangeText={(val) => setLoteDesde(val.replace(/\D/g, ''))}
                      keyboardType="numeric"
                      inputMode="numeric"
                    />
                  </View>

                  <View
                    style={[
                      styles.field,
                      isMobile ? styles.fieldHalf : styles.fieldFifth,
                    ]}
                  >
                    <Text style={styles.fieldLabel}>
                      Hasta *
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="20"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={loteHasta}
                      onChangeText={(val) => setLoteHasta(val.replace(/\D/g, ''))}
                      keyboardType="numeric"
                      inputMode="numeric"
                    />
                  </View>

                  <View
                    style={[
                      styles.field,
                      isMobile ? styles.fieldFull : styles.fieldFifth,
                    ]}
                  >
                    <Text style={styles.fieldLabel}>
                      Área Base (m²)
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="120"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={areaBase}
                      onChangeText={(val) => setAreaBase(val.replace(/[^0-9.]/g, ''))}
                      keyboardType="numeric"
                      inputMode="numeric"
                    />
                  </View>

                  <View
                    style={[
                      styles.field,
                      isMobile ? styles.fieldFull : styles.fieldFifth,
                    ]}
                  >
                    <Text style={styles.fieldLabel}>
                      Perímetro Base (ml)
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="48"
                      placeholderTextColor={Colors.textPlaceholder}
                      value={perimetroBase}
                      onChangeText={(val) => setPerimetroBase(val.replace(/[^0-9.]/g, ''))}
                      keyboardType="numeric"
                      inputMode="numeric"
                    />
                  </View>

                  <View
                    style={[
                      styles.field,
                      isMobile ? styles.fieldFull : styles.fieldFifth,
                    ]}
                  >
                    <Text style={styles.fieldLabel}>
                      Precio Base (S/) *
                    </Text>
                    <View style={styles.inputMoneyContainer}>
                      <Text style={styles.moneyPrefix}>S/</Text>
                      <TextInput
                        style={[styles.input, styles.inputMoney]}
                        placeholder="36000"
                        placeholderTextColor={Colors.textPlaceholder}
                        value={precioBase}
                        onChangeText={(val) => setPrecioBase(val.replace(/[^0-9.]/g, ''))}
                        keyboardType="numeric"
                        inputMode="numeric"
                      />
                    </View>
                  </View>
                </View>
              </View>

              {/* BOTÓN GENERAR TABLA */}
              <TouchableOpacity
                style={[
                  styles.generateButton,
                  isMobile && styles.generateButtonMobile,
                ]}
                onPress={() =>
                  generarFilasTabla(
                    loteDesde,
                    loteHasta,
                    areaBase,
                    perimetroBase,
                    precioBase,
                    customManzana || selectedManzanaNombre
                  )
                }
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Sparkles size={16} color={Colors.white} />
                <Text
                  style={styles.generateText}
                  numberOfLines={2}
                >
                  Generar Tabla de Lotes ({cantidadAGenerar} filas calculadas)
                </Text>
              </TouchableOpacity>

              {/* HOJA DE CÁLCULO / TABLA EDITABLE */}
              <View style={styles.tableCard}>
                <View style={styles.tableToolbar}>
                  <View style={styles.tableToolbarHeading}>
                    <Table
                      size={16}
                      color={Colors.primary}
                    />
                    <Text style={styles.tableToolbarTitle}>
                      Hoja de Lotes
                    </Text>
                    <View style={styles.tableCountBadge}>
                      <Text style={styles.tableCountBadgeText}>
                        {totalLotesCount} filas
                      </Text>
                    </View>
                    {isLoadingLotes && (
                      <ActivityIndicator
                        size="small"
                        color={Colors.primary}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </View>

                  {/* ACCIONES RÁPIDAS DE TABLA */}
                  <View style={styles.tableActions}>
                    <TouchableOpacity
                      style={styles.tableAction}
                      onPress={() => cargarLotesPorProyecto(projectId, selectedManzanaId, selectedManzanaNombre)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Recargar lotes de la base de datos"
                    >
                      <RefreshCw size={13} color={Colors.primary} />
                      <Text style={styles.tableActionText}>
                        Recargar
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.tableAction}
                      onPress={handleAddRow}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Agregar nueva fila"
                    >
                      <Plus size={14} color={Colors.primary} />
                      <Text style={styles.tableActionText}>
                        + Fila
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.tableAction}
                      onPress={handleApplyAreaToAll}
                      accessibilityRole="button"
                      accessibilityLabel="Aplicar Área Base a todos los lotes de la tabla"
                      activeOpacity={0.75}
                    >
                      <Copy size={13} color={Colors.primary} />
                      <Text style={styles.tableActionText}>
                        Área a todos
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.tableAction}
                      onPress={handleApplyPerimetroToAll}
                      accessibilityRole="button"
                      accessibilityLabel="Aplicar Perímetro Base a todos los lotes de la tabla"
                      activeOpacity={0.75}
                    >
                      <Maximize2
                        size={13}
                        color={Colors.primary}
                      />
                      <Text style={styles.tableActionText}>
                        Perímetro a todos
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.tableAction}
                      onPress={handleApplyPriceToAll}
                      accessibilityRole="button"
                      accessibilityLabel="Aplicar Precio Base a todos los lotes de la tabla"
                      activeOpacity={0.75}
                    >
                      <Coins
                        size={13}
                        color={Colors.primary}
                      />
                      <Text style={styles.tableActionText}>
                        Precio a todos
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.tableAction,
                        styles.tableActionDanger,
                      ]}
                      onPress={() => setTableRows([])}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Vaciar tabla de lotes"
                    >
                      <Trash2 size={13} color={Colors.danger} />
                      <Text
                        style={[
                          styles.tableActionText,
                          styles.tableActionDangerText,
                        ]}
                      >
                        Limpiar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* SCROLL HORIZONTAL INDEPENDIENTE */}
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator
                  keyboardShouldPersistTaps="handled"
                  style={styles.tableHorizontalScroll}
                >
                  <View style={{ width: tableWidth }}>
                    {/* CABECERA DE TABLA */}
                    <View style={styles.tableHeader}>
                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.index,
                        ]}
                      >
                        <Text style={styles.thCenter}>#</Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.numero,
                        ]}
                      >
                        <Text style={styles.thText}>
                          Nº LOTE *
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.manzana,
                        ]}
                      >
                        <Text style={styles.thText}>
                          MANZANA *
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.area,
                        ]}
                      >
                        <Text style={styles.thRight}>
                          ÁREA (M²)
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.perimetro,
                        ]}
                      >
                        <Text style={styles.thRight}>
                          PERÍMETRO (ML)
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.precio,
                        ]}
                      >
                        <Text style={styles.thRight}>
                          PRECIO (S/) *
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.estado,
                        ]}
                      >
                        <Text style={styles.thCenter}>
                          ESTADO
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableHeaderCell,
                          columns.accion,
                        ]}
                      >
                        <Text style={styles.thCenter}>
                          QUITAR
                        </Text>
                      </View>
                    </View>

                    {/* FILAS EDITABLES Y SCROLL VERTICAL */}
                    {tableRows.length > 0 ? (
                      <ScrollView
                        style={{
                          maxHeight: isMobile ? 320 : 420,
                        }}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator
                        keyboardShouldPersistTaps="handled"
                      >
                        {tableRows.map((row, index) => (
                          <View
                            key={row.id}
                            style={[
                              styles.tableRow,
                              index % 2 === 1 && styles.tableRowAlt,
                            ]}
                          >
                            <View
                              style={[
                                styles.tableCell,
                                columns.index,
                              ]}
                            >
                              <Text style={styles.indexText}>
                                {index + 1}
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.numero,
                              ]}
                            >
                              <TextInput
                                style={styles.cellInput}
                                value={row.numero}
                                onChangeText={value =>
                                  updateTableCell(
                                    index,
                                    'numero',
                                    value
                                  )
                                }
                                placeholder="Lote"
                                placeholderTextColor={Colors.textPlaceholder}
                              />
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.manzana,
                              ]}
                            >
                              <TextInput
                                style={styles.cellInput}
                                value={row.manzana}
                                onChangeText={value =>
                                  updateTableCell(
                                    index,
                                    'manzana',
                                    value
                                  )
                                }
                                placeholder="Manzana"
                                placeholderTextColor={Colors.textPlaceholder}
                              />
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.area,
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.cellInput,
                                  styles.cellInputNumber,
                                ]}
                                value={row.area}
                                onChangeText={value =>
                                  updateTableCell(
                                    index,
                                    'area',
                                    value
                                  )
                                }
                                placeholder="120"
                                placeholderTextColor={Colors.textPlaceholder}
                                keyboardType="numeric"
                                inputMode="numeric"
                              />
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.perimetro,
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.cellInput,
                                  styles.cellInputNumber,
                                ]}
                                value={row.perimetro}
                                onChangeText={value =>
                                  updateTableCell(
                                    index,
                                    'perimetro',
                                    value
                                  )
                                }
                                placeholder="48"
                                placeholderTextColor={Colors.textPlaceholder}
                                keyboardType="numeric"
                                inputMode="numeric"
                              />
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.precio,
                              ]}
                            >
                              <TextInput
                                style={[
                                  styles.cellInput,
                                  styles.cellInputPrice,
                                ]}
                                value={row.precio}
                                onChangeText={value =>
                                  updateTableCell(
                                    index,
                                    'precio',
                                    value
                                  )
                                }
                                placeholder="36000"
                                placeholderTextColor={Colors.textPlaceholder}
                                keyboardType="numeric"
                                inputMode="numeric"
                              />
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.estado,
                              ]}
                            >
                              <View style={styles.statusChip}>
                                <View style={styles.statusDot} />
                                <Text style={styles.statusText}>
                                  {row.estado}
                                </Text>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.tableCell,
                                columns.accion,
                              ]}
                            >
                              <TouchableOpacity
                                style={styles.deleteRowButton}
                                onPress={() => handleDeleteRow(index)}
                                accessibilityRole="button"
                                accessibilityLabel={`Eliminar fila ${index + 1}`}
                                activeOpacity={0.75}
                              >
                                <Trash2
                                  size={15}
                                  color={Colors.danger}
                                />
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}
                      </ScrollView>
                    ) : (
                      <View style={styles.emptyTable}>
                        <Text style={styles.emptyTableText}>
                          La tabla está vacía. Pulse "GENERAR TABLA DE LOTES" o "+ Fila" para comenzar a ingresar.
                        </Text>
                      </View>
                    )}

                    {/* BARRA DE TOTALES GENERALES */}
                    <View style={styles.tableTotals}>
                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.index,
                        ]}
                      >
                        <Text style={styles.totalCenter}>Σ</Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.numero,
                        ]}
                      >
                        <Text
                          style={styles.totalStrong}
                          numberOfLines={1}
                        >
                          Total: {totalLotesCount}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.manzana,
                        ]}
                      >
                        <Text
                          style={styles.totalText}
                          numberOfLines={1}
                        >
                          {currentProject?.title}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.area,
                        ]}
                      >
                        <Text
                          style={styles.totalRight}
                          numberOfLines={1}
                        >
                          {totalAreaSum.toLocaleString('es-PE')} m²
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.perimetro,
                        ]}
                      >
                        <Text
                          style={styles.totalRight}
                          numberOfLines={1}
                        >
                          {totalPerimetroSum.toLocaleString('es-PE')} ml
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.precio,
                        ]}
                      >
                        <Text
                          style={[
                            styles.totalRight,
                            styles.totalPrice,
                          ]}
                          numberOfLines={1}
                        >
                          {formatearSoles(totalPrecioSum)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.estado,
                        ]}
                      >
                        <Text style={styles.totalCenter}>
                          Listo
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.tableTotalCell,
                          columns.accion,
                        ]}
                      />
                    </View>
                  </View>
                </ScrollView>

                <View style={styles.tableCaptionRow}>
                  <CheckCircle2
                    size={14}
                    color={Colors.primary}
                  />
                  <Text style={styles.tableCaption}>
                    Edición tipo Excel: modifique cualquier celda (número, manzana, área, perímetro o precio en Soles) antes de guardar en la base de datos SQL Server.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* ACCIÓN PRINCIPAL DE GUARDAR */}
          <View
            style={[
              styles.footerActions,
              isMobile && styles.footerActionsMobile,
            ]}
          >
            <TouchableOpacity
              style={[
                styles.saveButton,
                isMobile && styles.saveButtonMobile,
                isSaving && styles.buttonDisabled,
              ]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {isSaving ? (
                <>
                  <ActivityIndicator
                    color={Colors.white}
                    size="small"
                  />
                  <Text
                    style={styles.saveButtonText}
                    numberOfLines={2}
                  >
                    {saveProgress || 'Grabando en Base de Datos SQL...'}
                  </Text>
                </>
              ) : (
                <>
                  <Save size={18} color={Colors.white} />
                  <Text style={styles.saveButtonText}>
                    {modo === 'tabla'
                      ? t(
                        'registroLote.btnSave',
                        `Guardar Lotes (${totalLotesCount})`
                      )
                      : t(
                        'registroLote.btnSave',
                        'Guardar Lote Individual'
                      )}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}

const crearEstilos = (tokens: any) =>
  StyleSheet.create({
  container: {
    flex: 1,
    minWidth: 0,
    backgroundColor: tokens.fondo,
  },

  header: {
    backgroundColor: tokens.superficie,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    ...Layout.shadows.card,
  },

  headerInner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    minHeight: Layout.topbarHeight,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: Layout.heights.buttonCompact,
    minWidth: Layout.heights.buttonCompact,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.buttonCompact,
    paddingHorizontal: 10,
    backgroundColor: tokens.superficie,
  },

  backBtnText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: tokens.texto,
  },

  headerDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 12,
    backgroundColor: tokens.borde,
  },

  headerTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  headerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: tokens.texto,
    letterSpacing: -0.2,
  },

  headerTitleMobile: {
    fontSize: 16,
  },

  headerBadge: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.radius.chip,
  },

  headerBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: tokens.primario,
  },

  pageScroll: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingTop: 16,
    paddingBottom: 36,
  },

  mainContent: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
  },

  selectorGrid: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },

  selectorGridStacked: {
    flexDirection: 'column',
    gap: 12,
  },

  selectorHalf: {
    flex: 1,
    minWidth: 0,
  },

  selectorCard: {
    backgroundColor: tokens.superficie,
    borderRadius: Layout.radius.card,
    borderWidth: 1,
    borderColor: tokens.borde,
    padding: 16,
    minWidth: 0,
    ...Layout.shadows.card,
  },

  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    minHeight: 24,
  },

  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.primario200,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stepNumber: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: tokens.primario,
  },

  cardHeadingText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: tokens.texto,
    flexShrink: 1,
  },

  optionScroll: {
    width: '100%',
    flexGrow: 0,
  },

  optionTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingRight: 6,
    minHeight: 40,
  },

  optionChip: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Layout.radius.chip,
    backgroundColor: tokens.fondo,
    borderWidth: 1,
    borderColor: tokens.borde,
    maxWidth: 260,
  },

  optionChipSelected: {
    backgroundColor: tokens.primario,
    borderColor: tokens.primario,
    ...Layout.shadows.sm,
  },

  optionChipText: {
    fontFamily: Fonts.medium,
    color: tokens.texto,
    fontSize: 13,
    flexShrink: 1,
  },

  optionChipTextSelected: {
    color: Colors.white,
    fontFamily: Fonts.semiBold,
  },

  manzanaChip: {
    paddingHorizontal: 12,
  },

  emptyProjects: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: tokens.textoSuave,
    paddingVertical: 6,
  },

  selectorHelper: {
    marginTop: 10,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: tokens.textoSuave,
  },

  selectorHelperStrong: {
    fontFamily: Fonts.semiBold,
    color: tokens.primario,
  },

  missingBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.stateWarningBg,
    borderRadius: Layout.radius.md,
    borderWidth: 1,
    borderColor: Colors.stateWarningBorder,
    padding: 12,
  },

  missingBlockMobile: {
    flexWrap: 'wrap',
  },

  missingBlockBody: {
    flex: 1,
    minWidth: 180,
    gap: 8,
  },

  missingBlockText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.stateWarningText,
  },

  addBlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Layout.radius.buttonCompact,
    backgroundColor: tokens.primario,
    alignSelf: 'flex-start',
  },

  addBlockButtonText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.white,
  },

  modeSwitch: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 4,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.lg,
    gap: 4,
    marginBottom: 16,
  },

  modeButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 42,
    borderRadius: Layout.radius.buttonCompact,
    gap: 8,
  },

  modeButtonSelected: {
    backgroundColor: tokens.primario,
    ...Layout.shadows.sm,
  },

  modeButtonText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: tokens.textoSuave,
    textAlign: 'center',
    flexShrink: 1,
  },

  modeButtonTextSelected: {
    color: Colors.white,
    fontFamily: Fonts.semiBold,
  },

  sectionCard: {
    backgroundColor: tokens.superficie,
    borderRadius: Layout.radius.card,
    borderWidth: 1,
    borderColor: tokens.borde,
    padding: 18,
    ...Layout.shadows.card,
  },

  sectionHeader: {
    marginBottom: 16,
  },

  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
    color: tokens.texto,
  },

  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: tokens.textoSuave,
    marginTop: 2,
  },

  fieldGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    columnGap: 12,
    rowGap: 12,
  },

  field: {
    minWidth: 0,
  },

  fieldQuarter: {
    flexGrow: 1,
    flexBasis: 190,
  },

  fieldFifth: {
    flexGrow: 1,
    flexBasis: 145,
  },

  fieldFull: {
    flexBasis: '100%',
    flexGrow: 1,
  },

  fieldHalf: {
    flexBasis: '47%',
    flexGrow: 1,
  },

  fieldLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    color: tokens.textoSuave,
    marginBottom: 6,
  },

  input: {
    width: '100%',
    minWidth: 0,
    height: Layout.heights.input,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.input,
    backgroundColor: tokens.superficie,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 13,
    color: tokens.texto,
    fontFamily: Fonts.regular,
  },

  inputMoneyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    width: '100%',
  },

  moneyPrefix: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: tokens.primario,
  },

  inputMoney: {
    paddingLeft: 34,
    fontFamily: Fonts.medium,
    fontVariant: ['tabular-nums'],
  },

  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },

  presetLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.textoSuave,
    marginRight: 4,
  },

  presetButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: Layout.radius.chip,
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.primario200,
  },

  presetText: {
    fontFamily: Fonts.semiBold,
    color: tokens.primario,
    fontSize: 12,
  },

  fieldsPanel: {
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },

  generateButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: Layout.heights.button,
    maxWidth: '100%',
    paddingHorizontal: 18,
    gap: 8,
    borderRadius: Layout.radius.button,
    marginTop: 16,
    marginBottom: 16,
    backgroundColor: tokens.primario,
    ...Layout.shadows.sm,
  },

  generateButtonMobile: {
    alignSelf: 'stretch',
  },

  generateText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.white,
    textAlign: 'center',
  },

  tableCard: {
    backgroundColor: tokens.superficie,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.card,
    overflow: 'hidden',
    ...Layout.shadows.card,
  },

  tableToolbar: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: (tokens.tablaCabeceraFondo || tokens.superficieSuave),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },

  tableToolbarHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  tableToolbarTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: tokens.texto,
  },

  tableCountBadge: {
    backgroundColor: tokens.superficieSuave,
    borderWidth: 1,
    borderColor: tokens.primario200,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.radius.chip,
  },

  tableCountBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: tokens.primario,
  },

  tableActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },

  tableAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.buttonCompact,
    backgroundColor: tokens.superficie,
  },

  tableActionText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: tokens.texto,
  },

  tableActionDanger: {
    borderColor: Colors.stateErrorBorder,
    backgroundColor: Colors.stateErrorBg,
  },

  tableActionDangerText: {
    color: Colors.danger,
    fontFamily: Fonts.semiBold,
  },

  tableHorizontalScroll: {
    width: '100%',
  },

  tableHeader: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: (tokens.tablaCabeceraFondo || tokens.superficieSuave),
    borderBottomWidth: 1,
    borderBottomColor: tokens.borde,
  },

  tableHeaderCell: {
    minHeight: 38,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },

  thText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: tokens.textoSuave,
    textTransform: 'uppercase',
  },

  thCenter: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: tokens.textoSuave,
    textAlign: 'center',
    textTransform: 'uppercase',
  },

  thRight: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: tokens.textoSuave,
    textAlign: 'right',
    textTransform: 'uppercase',
  },

  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 44,
    backgroundColor: tokens.superficie,
    borderBottomWidth: 1,
    borderBottomColor: tokens.bordeLight,
  },

  tableRowAlt: {
    backgroundColor: '#FAFCFE',
  },

  tableCell: {
    paddingHorizontal: 6,
    paddingVertical: 5,
    justifyContent: 'center',
  },

  indexText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.textoSuave,
    textAlign: 'center',
  },

  cellInput: {
    width: '100%',
    minWidth: 0,
    height: 33,
    borderWidth: 1,
    borderColor: tokens.borde,
    borderRadius: Layout.radius.sm,
    backgroundColor: Colors.white,
    paddingHorizontal: 8,
    paddingVertical: 0,
    fontSize: 12,
    color: tokens.texto,
    fontFamily: Fonts.regular,
  },

  cellInputNumber: {
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },

  cellInputPrice: {
    textAlign: 'right',
    fontFamily: Fonts.semiBold,
    fontVariant: ['tabular-nums'],
    color: tokens.primario,
  },

  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: Layout.radius.chip,
    backgroundColor: tokens.exitoSuave,
    borderWidth: 1,
    borderColor: Colors.tagDisponibleBorder,
    maxWidth: '100%',
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: tokens.exito,
  },

  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: tokens.exito,
    textAlign: 'center',
  },

  deleteRowButton: {
    width: 32,
    height: 32,
    borderRadius: Layout.radius.sm,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.errorSuave,
  },

  emptyTable: {
    minHeight: 100,
    paddingHorizontal: 20,
    paddingVertical: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTableText: {
    maxWidth: 620,
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    color: tokens.textoSuave,
  },

  tableTotals: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 42,
    backgroundColor: (tokens.tablaCabeceraFondo || tokens.superficieSuave),
    borderTopWidth: 1.5,
    borderTopColor: tokens.borde,
  },

  tableTotalCell: {
    paddingHorizontal: 8,
    justifyContent: 'center',
  },

  totalText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: tokens.textoSuave,
  },

  totalStrong: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: tokens.texto,
  },

  totalRight: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    textAlign: 'right',
    color: tokens.texto,
    fontVariant: ['tabular-nums'],
  },

  totalCenter: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    textAlign: 'center',
    color: tokens.textoSuave,
  },

  totalPrice: {
    color: tokens.primario,
  },

  tableCaptionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: tokens.superficieSuave,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: tokens.borde,
  },

  tableCaption: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: tokens.texto,
  },

  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingTop: 18,
  },

  footerActionsMobile: {
    justifyContent: 'center',
    width: '100%',
  },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 200,
    maxWidth: '100%',
    minHeight: Layout.heights.touchTargetMinMobile,
    borderRadius: Layout.radius.button,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: tokens.primario,
    ...Layout.shadows.card,
  },

  saveButtonMobile: {
    flex: 1,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  saveButtonText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.white,
    textAlign: 'center',
    flexShrink: 1,
  },
});