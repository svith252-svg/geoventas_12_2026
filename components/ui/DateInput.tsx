import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  X,
  Check,
} from 'lucide-react-native';
import { useTheme } from '../../services/themeService';
import { Layout } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';

const DIAS_SEMANA = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MESES_CORTOS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic',
];

export interface DateInputProps extends Omit<TextInputProps, 'onChangeText'> {
  label?: string;
  value?: string;
  onChangeText: (formattedDate: string) => void;
  error?: string;
  helperText?: string;
  required?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  compact?: boolean;
  dateFormat?: 'dd/mm/yyyy' | 'dd/mm/yy';
  allowClear?: boolean;
  defaultToday?: boolean;
}

/**
 * Retorna la fecha de hoy formateada como dd/mm/yyyy (o dd/mm/yy)
 */
export function obtenerFechaHoyDDMMYYYY(fourDigits: boolean = true): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = fourDigits ? String(now.getFullYear()) : String(now.getFullYear()).slice(-2);
  return `${d}/${m}/${y}`;
}

/**
 * Control Fecha Reutilizable para todo el sistema (dd/mm/yyyy).
 * - Entrada de texto con formato automático dd/mm/yyyy.
 * - Por defecto en toda la aplicación inicializa con la fecha de hoy.
 * - Botón de calendario ubicado en el lado derecho.
 * - Selector modal interactivo que permite cambiar fácilmente de Mes y de Año.
 * - 100% adaptado al sistema de temas profesional de GEOVENTAS.
 */
export function DateInput({
  label,
  value,
  onChangeText,
  error,
  helperText,
  required = false,
  containerStyle,
  inputStyle,
  compact = true,
  editable = true,
  placeholder,
  dateFormat = 'dd/mm/yyyy',
  allowClear = true,
  defaultToday = true,
  onFocus,
  onBlur,
  ...rest
}: DateInputProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const [isFocused, setIsFocused] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerView, setPickerView] = useState<'days' | 'months' | 'years'>('days');

  const isFourDigitYear = dateFormat === 'dd/mm/yyyy';
  const resolvedPlaceholder = placeholder || (isFourDigitYear ? 'dd/mm/aaaa' : 'dd/mm/aa');

  // Si value está vacío y defaultToday está activo, asignar la fecha de hoy por defecto
  const isInitialMount = React.useRef(true);
  React.useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (defaultToday && (!value || value.trim() === '')) {
        const hoy = obtenerFechaHoyDDMMYYYY(isFourDigitYear);
        onChangeText(hoy);
      }
    }
  }, [value, defaultToday, isFourDigitYear, onChangeText]);

  // Parsear fecha flexible (soporta dd/mm/yyyy, dd/mm/yy, yyyy-mm-dd ISO)
  const parseCurrentValue = () => {
    const raw = (value || '').trim();
    if (!raw) {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
    }

    // Formato ISO: yyyy-mm-dd
    if (raw.includes('-')) {
      const parts = raw.split('T')[0].split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d) && m >= 0 && m <= 11) {
          return { year: y, month: m, day: d };
        }
      }
    }

    // Formato con barra o punto: dd/mm/yyyy o dd/mm/yy
    const parts = raw.split(/[/.]/);
    if (parts.length === 3) {
      let y = parseInt(parts[2], 10);
      if (y < 100) y = y < 50 ? 2000 + y : 1900 + y;
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[0], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d) && m >= 0 && m <= 11) {
        return { year: y, month: m, day: d };
      }
    }

    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  };

  const [pickerState, setPickerState] = useState(() => {
    const init = parseCurrentValue();
    return { year: init.year, month: init.month };
  });

  const [yearGridBase, setYearGridBase] = useState(() => {
    const init = parseCurrentValue();
    return Math.floor(init.year / 12) * 12;
  });

  const handleOpenPicker = () => {
    if (!editable) return;
    const parsed = parseCurrentValue();
    setPickerState({ year: parsed.year, month: parsed.month });
    setYearGridBase(Math.floor(parsed.year / 12) * 12);
    setPickerView('days');
    setShowPicker(true);
  };

  const handleSelectDay = (day: number) => {
    const d = String(day).padStart(2, '0');
    const m = String(pickerState.month + 1).padStart(2, '0');
    const y = isFourDigitYear ? String(pickerState.year) : String(pickerState.year).slice(-2);
    onChangeText(`${d}/${m}/${y}`);
    setShowPicker(false);
  };

  const handleSelectMonth = (monthIdx: number) => {
    setPickerState((prev) => ({ ...prev, month: monthIdx }));
    setPickerView('days');
  };

  const handleSelectYear = (yearNum: number) => {
    setPickerState((prev) => ({ ...prev, year: yearNum }));
    setPickerView('days');
  };

  const handlePrevMonth = () => {
    setPickerState((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    setPickerState((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const handleAddYear = (delta: number) => {
    setPickerState((prev) => ({ ...prev, year: prev.year + delta }));
  };

  const handleSetToday = () => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = isFourDigitYear ? String(now.getFullYear()) : String(now.getFullYear()).slice(-2);
    onChangeText(`${d}/${m}/${y}`);
    setShowPicker(false);
  };

  // Formateo automático de texto mientras se escribe (dd/mm/yyyy)
  const handleTextChange = (text: string) => {
    // Si se pega fecha ISO: yyyy-mm-dd
    if (text.includes('-')) {
      const parts = text.split('T')[0].split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        const y = parts[0];
        const m = parts[1].padStart(2, '0');
        const d = parts[2].padStart(2, '0');
        onChangeText(`${d}/${m}/${y}`);
        return;
      }
    }

    const clean = text.replace(/[^0-9]/g, '');
    if (text.length < (value || '').length) {
      // Usuario está borrando
      onChangeText(text);
      return;
    }

    if (isFourDigitYear) {
      if (clean.length <= 2) {
        onChangeText(clean);
      } else if (clean.length <= 4) {
        onChangeText(`${clean.slice(0, 2)}/${clean.slice(2)}`);
      } else {
        onChangeText(`${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 8)}`);
      }
    } else {
      if (clean.length <= 2) {
        onChangeText(clean);
      } else if (clean.length <= 4) {
        onChangeText(`${clean.slice(0, 2)}/${clean.slice(2)}`);
      } else {
        onChangeText(`${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 6)}`);
      }
    }
  };

  // Cálculo de días del mes
  const daysInMonth = new Date(pickerState.year, pickerState.month + 1, 0).getDate();
  const firstDayIndex = new Date(pickerState.year, pickerState.month, 1).getDay();

  // Años a mostrar en el selector de años (12 años por vista)
  const yearsList = useMemo(() => {
    const list: number[] = [];
    for (let i = 0; i < 12; i++) {
      list.push(yearGridBase + i);
    }
    return list;
  }, [yearGridBase]);

  // Determinar si una fecha del calendario coincide con el valor seleccionado
  const isDateSelected = (dayNum: number) => {
    const parsed = parseCurrentValue();
    return (
      parsed.day === dayNum &&
      parsed.month === pickerState.month &&
      parsed.year === pickerState.year &&
      !!(value || '').trim()
    );
  };

  const isToday = (dayNum: number) => {
    const now = new Date();
    return (
      now.getDate() === dayNum &&
      now.getMonth() === pickerState.month &&
      now.getFullYear() === pickerState.year
    );
  };

  const inputHeight = compact ? Layout.heights.inputCompact : Layout.heights.input;

  const ringShadow = Platform.OS === 'web' && isFocused
    ? ({ boxShadow: `0 0 0 3px ${tokens.anilloFoco}40` } as any)
    : {};

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: tokens.texto }]} numberOfLines={1}>
            {label}
            {required && <Text style={[styles.requiredMark, { color: tokens.error }]}> *</Text>}
          </Text>
        </View>
      )}

      {/* Contenedor del Input con Botón de Calendario a la Derecha */}
      <View
        style={[
          styles.inputWrapper,
          {
            height: inputHeight,
            backgroundColor: editable ? tokens.campoFondo : tokens.campoDeshabilitado,
            borderColor: error
              ? tokens.error
              : isFocused
              ? tokens.campoBordeFoco
              : tokens.campoBorde,
            borderWidth: isFocused ? 1.5 : 1,
            ...ringShadow,
          },
        ]}
      >
        <TextInput
          style={[
            styles.input,
            styles.tabularNums,
            { color: editable ? tokens.texto : tokens.textoDeshabilitado },
            inputStyle,
          ]}
          value={value !== undefined && value !== null && value !== '' ? value : (defaultToday && isInitialMount.current ? obtenerFechaHoyDDMMYYYY(isFourDigitYear) : (value || ''))}
          onChangeText={handleTextChange}
          placeholder={resolvedPlaceholder}
          placeholderTextColor={tokens.campoPlaceholder}
          editable={editable}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel={label || `Fecha (${resolvedPlaceholder})`}
          accessibilityRole="text"
          onFocus={(e) => {
            setIsFocused(true);
            if (onFocus) onFocus(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            if (onBlur) onBlur(e);
          }}
          {...rest}
        />

        {allowClear && !!(value || '').trim() && editable && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => onChangeText('')}
            activeOpacity={0.7}
            accessibilityLabel="Limpiar fecha"
          >
            <X size={14} color={tokens.textoSuave} />
          </TouchableOpacity>
        )}

        {/* Botón de Calendario al lado Derecho */}
        <TouchableOpacity
          style={[
            styles.calendarButton,
            Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
          ]}
          onPress={handleOpenPicker}
          disabled={!editable}
          activeOpacity={0.75}
          accessibilityLabel="Abrir selector de calendario"
          accessibilityRole="button"
        >
          <Calendar size={18} color={tokens.primario || '#3B82F6'} strokeWidth={2.2} />
        </TouchableOpacity>
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: tokens.error }]} numberOfLines={1}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: tokens.textoSuave }]} numberOfLines={1}>
          {helperText}
        </Text>
      ) : null}

      {/* MODAL DE CALENDARIO CON SELECTOR DE MES Y AÑO */}
      <Modal
        visible={showPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPicker(false)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            {
              backgroundColor: tokens.esOscuro
                ? 'rgba(0, 0, 0, 0.30)'
                : 'rgba(15, 27, 45, 0.18)',
            },
            Platform.OS === 'web' && ({ backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' } as any),
          ]}
          activeOpacity={1}
          onPress={() => setShowPicker(false)}
        >
          <View
            style={[
              styles.calendarModalBox,
              {
                backgroundColor: tokens.superficieElevada,
                borderColor: tokens.borde,
                ...(Platform.OS === 'web' && tokens.sombraMedia
                  ? ({ boxShadow: tokens.sombraMedia } as any)
                  : {}),
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            {/* Header del Calendario con navegación de Mes y Año */}
            <View style={[styles.pickerHeader, { backgroundColor: tokens.primario }]}>
              <View style={styles.pickerHeaderNavGroup}>
                <TouchableOpacity
                  onPress={() => {
                    if (pickerView === 'years') setYearGridBase((prev) => prev - 12);
                    else handleAddYear(-1);
                  }}
                  style={styles.pickerNavBtn}
                  accessibilityLabel="Año anterior"
                >
                  <ChevronsLeft size={16} color={tokens.textoSobrePrimario} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePrevMonth}
                  style={styles.pickerNavBtn}
                  accessibilityLabel="Mes anterior"
                >
                  <ChevronLeft size={16} color={tokens.textoSobrePrimario} />
                </TouchableOpacity>
              </View>

              {/* Botones Interactivos para cambiar Mes y Año directamente */}
              <View style={styles.pickerTitleGroup}>
                <TouchableOpacity
                  style={[
                    styles.pickerTitleBtn,
                    pickerView === 'months' && { backgroundColor: tokens.superficieElevada },
                  ]}
                  onPress={() => setPickerView(pickerView === 'months' ? 'days' : 'months')}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.pickerTitleText,
                      {
                        color: pickerView === 'months' ? tokens.primario : tokens.textoSobrePrimario,
                      },
                    ]}
                  >
                    {NOMBRES_MESES[pickerState.month]}
                  </Text>
                  <ChevronDown
                    size={13}
                    color={pickerView === 'months' ? tokens.primario : tokens.textoSobrePrimario}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.pickerTitleBtn,
                    pickerView === 'years' && { backgroundColor: tokens.superficieElevada },
                  ]}
                  onPress={() => {
                    setYearGridBase(Math.floor(pickerState.year / 12) * 12);
                    setPickerView(pickerView === 'years' ? 'days' : 'years');
                  }}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.pickerTitleText,
                      {
                        color: pickerView === 'years' ? tokens.primario : tokens.textoSobrePrimario,
                      },
                    ]}
                  >
                    {pickerState.year}
                  </Text>
                  <ChevronDown
                    size={13}
                    color={pickerView === 'years' ? tokens.primario : tokens.textoSobrePrimario}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.pickerHeaderNavGroup}>
                <TouchableOpacity
                  onPress={handleNextMonth}
                  style={styles.pickerNavBtn}
                  accessibilityLabel="Mes siguiente"
                >
                  <ChevronRight size={16} color={tokens.textoSobrePrimario} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    if (pickerView === 'years') setYearGridBase((prev) => prev + 12);
                    else handleAddYear(1);
                  }}
                  style={styles.pickerNavBtn}
                  accessibilityLabel="Año siguiente"
                >
                  <ChevronsRight size={16} color={tokens.textoSobrePrimario} />
                </TouchableOpacity>
              </View>
            </View>

            {/* VISTA 1: DÍAS DEL MES */}
            {pickerView === 'days' && (
              <>
                <View
                  style={[
                    styles.pickerWeekdaysRow,
                    {
                      backgroundColor: tokens.superficieSuave,
                      borderBottomColor: tokens.borde,
                    },
                  ]}
                >
                  {DIAS_SEMANA.map((dia, idx) => (
                    <Text
                      key={idx}
                      style={[styles.pickerWeekdayText, { color: tokens.textoSuave }]}
                    >
                      {dia}
                    </Text>
                  ))}
                </View>

                <View style={styles.pickerGrid}>
                  {Array.from({ length: firstDayIndex }).map((_, idx) => (
                    <View key={`empty-${idx}`} style={styles.pickerDayCell} />
                  ))}

                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const selected = isDateSelected(dayNum);
                    const today = isToday(dayNum);

                    return (
                      <TouchableOpacity
                        key={dayNum}
                        style={[
                          styles.pickerDayCell,
                          styles.pickerDayBtn,
                          selected && { backgroundColor: tokens.primario },
                          today && !selected && {
                            borderColor: tokens.acento,
                            borderWidth: 1.5,
                            backgroundColor: tokens.primarioSuave,
                          },
                        ]}
                        onPress={() => handleSelectDay(dayNum)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.pickerDayText,
                            { color: tokens.texto },
                            selected && { color: tokens.textoSobrePrimario, fontWeight: '800' },
                            today && !selected && { color: tokens.primario, fontWeight: '800' },
                          ]}
                        >
                          {dayNum}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* VISTA 2: SELECCIÓN DE MESES */}
            {pickerView === 'months' && (
              <View style={styles.selectionGrid}>
                <Text style={[styles.selectionGridTitle, { color: tokens.primario }]}>
                  Seleccione el Mes
                </Text>
                <View style={styles.monthGridBox}>
                  {MESES_CORTOS.map((mes, idx) => {
                    const isSelectedMonth = pickerState.month === idx;
                    return (
                      <TouchableOpacity
                        key={mes}
                        style={[
                          styles.monthCell,
                          {
                            backgroundColor: isSelectedMonth ? tokens.primario : tokens.superficieSuave,
                            borderColor: isSelectedMonth ? tokens.primario : tokens.borde,
                          },
                        ]}
                        onPress={() => handleSelectMonth(idx)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.monthCellText,
                            {
                              color: isSelectedMonth ? tokens.textoSobrePrimario : tokens.texto,
                            },
                          ]}
                        >
                          {mes}
                        </Text>
                        {isSelectedMonth && <Check size={14} color={tokens.textoSobrePrimario} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* VISTA 3: SELECCIÓN DE AÑOS */}
            {pickerView === 'years' && (
              <View style={styles.selectionGrid}>
                <View style={styles.yearsHeaderNav}>
                  <TouchableOpacity
                    style={[styles.yearNavStepBtn, { backgroundColor: tokens.primarioSuave }]}
                    onPress={() => setYearGridBase((prev) => prev - 12)}
                  >
                    <ChevronLeft size={16} color={tokens.primario} />
                  </TouchableOpacity>
                  <Text style={[styles.selectionGridTitle, { color: tokens.primario, marginBottom: 0 }]}>
                    {yearGridBase} - {yearGridBase + 11}
                  </Text>
                  <TouchableOpacity
                    style={[styles.yearNavStepBtn, { backgroundColor: tokens.primarioSuave }]}
                    onPress={() => setYearGridBase((prev) => prev + 12)}
                  >
                    <ChevronRight size={16} color={tokens.primario} />
                  </TouchableOpacity>
                </View>

                <View style={styles.yearGridBox}>
                  {yearsList.map((yearNum) => {
                    const isSelectedYear = pickerState.year === yearNum;
                    return (
                      <TouchableOpacity
                        key={yearNum}
                        style={[
                          styles.yearCell,
                          {
                            backgroundColor: isSelectedYear ? tokens.primario : tokens.superficieSuave,
                            borderColor: isSelectedYear ? tokens.primario : tokens.borde,
                          },
                        ]}
                        onPress={() => handleSelectYear(yearNum)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.yearCellText,
                            {
                              color: isSelectedYear ? tokens.textoSobrePrimario : tokens.texto,
                            },
                          ]}
                        >
                          {yearNum}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Pie del Calendario con Accesos Rápidos */}
            <View
              style={[
                styles.pickerFooter,
                {
                  borderTopColor: tokens.borde,
                  backgroundColor: tokens.superficieSuave,
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.btnPickerToday,
                  {
                    backgroundColor: tokens.primarioSuave,
                    borderColor: tokens.borde,
                  },
                ]}
                onPress={handleSetToday}
                activeOpacity={0.75}
              >
                <Text style={[styles.btnPickerTodayText, { color: tokens.primario }]}>
                  Hoy
                </Text>
              </TouchableOpacity>

              {allowClear && (
                <TouchableOpacity
                  style={[
                    styles.btnPickerClear,
                    {
                      backgroundColor: tokens.errorSuave,
                    },
                  ]}
                  onPress={() => {
                    onChangeText('');
                    setShowPicker(false);
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.btnPickerClearText, { color: tokens.error }]}>
                    Limpiar
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.btnPickerCancel}
                onPress={() => setShowPicker(false)}
                activeOpacity={0.75}
              >
                <Text style={[styles.btnPickerCancelText, { color: tokens.textoSuave }]}>
                  Cerrar
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export const ControlFecha = DateInput;
export default DateInput;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: 4,
  },
  labelRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    fontWeight: '600',
  },
  requiredMark: {
    fontWeight: '700',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    minWidth: 0,
    width: 0,
    height: '100%',
    fontFamily: Fonts.regular,
    fontSize: 13,
    backgroundColor: 'transparent',
    borderWidth: 0,
    outlineStyle: 'none' as any,
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  clearButton: {
    padding: 5,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarButton: {
    paddingHorizontal: 8,
    minWidth: 38,
    flexShrink: 0,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(59, 130, 246, 0.2)',
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    marginTop: 3,
    marginLeft: 2,
  },
  helperText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    marginTop: 3,
    marginLeft: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  calendarModalBox: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  pickerHeaderNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pickerNavBtn: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  pickerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickerTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  pickerTitleText: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: Fonts.semiBold,
  },
  pickerWeekdaysRow: {
    flexDirection: 'row',
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  pickerWeekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
  },
  pickerDayCell: {
    width: '14.28%',
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerDayBtn: {
    borderRadius: 7,
  },
  pickerDayText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  selectionGrid: {
    padding: 14,
    minHeight: 220,
    justifyContent: 'center',
  },
  selectionGridTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  monthGridBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  monthCell: {
    width: '30%',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
  },
  monthCellText: {
    fontSize: 12,
    fontWeight: '700',
  },
  yearsHeaderNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  yearNavStepBtn: {
    padding: 6,
    borderRadius: 6,
  },
  yearGridBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  yearCell: {
    width: '30%',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
  },
  yearCellText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  pickerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  btnPickerToday: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  btnPickerTodayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  btnPickerClear: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  btnPickerClearText: {
    fontSize: 12,
    fontWeight: '700',
  },
  btnPickerCancel: {
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  btnPickerCancelText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
