import { CURRENCY_SYMBOL, UTC_OFFSET_HOURS } from '../constants/Locale';

/**
 * Formatea un número de manera manual y determinista con comas y puntos.
 * Ejemplo: formatNumber(24200, 2) -> "24,200.00"
 */
export function formatNumber(value: number | string | null | undefined, decimals: number = 2): string {
  if (value === null || value === undefined || value === '') return '0.00';
  const num = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(num)) return '0.00';

  const sign = num < 0 ? '-' : '';
  const absNum = Math.abs(num);
  const fixed = absNum.toFixed(decimals);
  const parts = fixed.split('.');
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decPart = parts.length > 1 ? `.${parts[1]}` : '';

  return `${sign}${intPart}${decPart}`;
}

/**
 * Formatea un monto a moneda peruana (Soles) usando Intl con fallback garantizado.
 * Estilo oficial: "S/ 1,500.00"
 */
export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'S/ 0.00';
  const cleanStr = typeof value === 'string' ? value.replace(/[^0-9.-]/g, '') : value;
  const num = typeof cleanStr === 'number' ? cleanStr : parseFloat(String(cleanStr));
  if (isNaN(num)) return 'S/ 0.00';

  try {
    const formatted = new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);

    // Normalizar si la plataforma devuelve "PEN" en vez del símbolo tradicional "S/"
    return formatted.replace(/^PEN\s?/, 'S/ ');
  } catch {
    return `S/ ${formatNumber(num, 2)}`;
  }
}

/**
 * Alias retrocompatible con formatMoney
 */
export const formatMoney = formatCurrency;

/**
 * Parsea una fecha a componentes en hora de Lima (America/Lima UTC - 5).
 */
function getLimaDateComponents(value: string | Date | null | undefined): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
} | null {
  if (!value) return null;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;

    // 1. Coincidir con formato ISO o SQL: YYYY-MM-DD[T or space]HH:mm:ss (con o sin ms, con o sin offset)
    const isoOrSqlMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(trimmed);
    if (isoOrSqlMatch) {
      // Si NO termina en 'Z' ni tiene offset explícito (+HH:mm o -HH:mm al final),
      // ya representa la hora local exacta registrada (hora de Lima).
      if (!trimmed.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(trimmed)) {
        return {
          year: parseInt(isoOrSqlMatch[1], 10),
          month: parseInt(isoOrSqlMatch[2], 10),
          day: parseInt(isoOrSqlMatch[3], 10),
          hours: isoOrSqlMatch[4] ? parseInt(isoOrSqlMatch[4], 10) : 0,
          minutes: isoOrSqlMatch[5] ? parseInt(isoOrSqlMatch[5], 10) : 0,
          seconds: isoOrSqlMatch[6] ? parseInt(isoOrSqlMatch[6], 10) : 0,
        };
      }
    }

    // 2. Coincidir con formato peruano previo: dd/mm/yyyy o dd/mm/yy con o sin hora
    const peMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(trimmed);
    if (peMatch) {
      let yr = parseInt(peMatch[3], 10);
      if (yr < 100) yr += 2000;
      return {
        year: yr,
        month: parseInt(peMatch[2], 10),
        day: parseInt(peMatch[1], 10),
        hours: peMatch[4] ? parseInt(peMatch[4], 10) : 0,
        minutes: peMatch[5] ? parseInt(peMatch[5], 10) : 0,
        seconds: peMatch[6] ? parseInt(peMatch[6], 10) : 0,
      };
    }
  }

  const dateObj = typeof value === 'string' ? new Date(value) : value;
  if (isNaN(dateObj.getTime())) return null;

  const utcMs = dateObj.getTime();
  const limaMs = utcMs + (UTC_OFFSET_HOURS * 3600 * 1000);
  const limaDate = new Date(limaMs);

  return {
    year: limaDate.getUTCFullYear(),
    month: limaDate.getUTCMonth() + 1,
    day: limaDate.getUTCDate(),
    hours: limaDate.getUTCHours(),
    minutes: limaDate.getUTCMinutes(),
    seconds: limaDate.getUTCSeconds(),
  };
}

/**
 * Formatea una fecha a formato peruano completo dd/mm/yyyy.
 * Ejemplo: formatDate('2026-10-12') -> "12/10/2026"
 */
export function formatDate(value: string | Date | null | undefined): string {
  const comp = getLimaDateComponents(value);
  if (!comp) return '-';

  const dayStr = String(comp.day).padStart(2, '0');
  const monthStr = String(comp.month).padStart(2, '0');
  return `${dayStr}/${monthStr}/${comp.year}`;
}

/**
 * Formatea una fecha a formato peruano dd/mm/yyyy
 */
export function formatDateShort(value: string | Date | null | undefined): string {
  const comp = getLimaDateComponents(value);
  if (!comp) return '-';

  const dayStr = String(comp.day).padStart(2, '0');
  const monthStr = String(comp.month).padStart(2, '0');
  return `${dayStr}/${monthStr}/${comp.year}`;
}

/**
 * Formatea la hora en formato 24 horas de Lima (HH:mm:ss o HH:mm).
 */
export function formatTime(value: string | Date | null | undefined, includeSeconds: boolean = true): string {
  const comp = getLimaDateComponents(value);
  if (!comp) return '-';

  const hStr = String(comp.hours).padStart(2, '0');
  const mStr = String(comp.minutes).padStart(2, '0');
  const sStr = String(comp.seconds).padStart(2, '0');
  return includeSeconds ? `${hStr}:${mStr}:${sStr}` : `${hStr}:${mStr}`;
}

/**
 * Formatea fecha y hora en formato estándar dd/mm/yyyy HH:mm:ss (hora de Lima).
 * Ejemplo: "2026-11-01T06:31:00" -> "01/11/2026 06:31:00"
 */
export function formatDateTime(value: string | Date | null | undefined, includeSeconds: boolean = true): string {
  const comp = getLimaDateComponents(value);
  if (!comp) return '-';

  const dayStr = String(comp.day).padStart(2, '0');
  const monthStr = String(comp.month).padStart(2, '0');
  const hStr = String(comp.hours).padStart(2, '0');
  const mStr = String(comp.minutes).padStart(2, '0');
  const sStr = String(comp.seconds).padStart(2, '0');

  if (includeSeconds) {
    return `${dayStr}/${monthStr}/${comp.year} ${hStr}:${mStr}:${sStr}`;
  }
  return `${dayStr}/${monthStr}/${comp.year} ${hStr}:${mStr}`;
}

/**
 * Retorna la fecha y hora actual de Lima en formato dd/mm/yyyy HH:mm:ss.
 */
export function nowLima(): string {
  return formatDateTime(new Date(), true);
}

/**
 * Retorna la fecha actual de Lima en formato dd/mm/yyyy.
 */
export function todayLimaShort(): string {
  return formatDate(new Date());
}

/**
 * Retorna la fecha actual de Lima en formato dd/mm/yyyy.
 */
export function todayLima(): string {
  return formatDate(new Date());
}


/**
 * Validador de DNI peruano (8 dígitos numéricos).
 */
export function validateDni(dni: string): boolean {
  return /^[0-9]{8}$/.test((dni || '').trim());
}

/**
 * Validador de RUC peruano (11 dígitos numéricos, usualmente comenzando en 10, 15, 17, 20).
 */
export function validateRuc(ruc: string): boolean {
  return /^(10|15|17|20)[0-9]{9}$/.test((ruc || '').trim());
}

/**
 * Validador flexible de documento peruano (DNI o RUC).
 */
export function validateDocumentoPeru(doc: string): boolean {
  const clean = (doc || '').trim();
  return validateDni(clean) || validateRuc(clean);
}

/**
 * Validador de teléfono celular peruano (9 dígitos comenzando en 9).
 */
export function validateCelularPeru(phone: string): boolean {
  return /^9[0-9]{8}$/.test((phone || '').trim().replace(/\s+/g, ''));
}

/**
 * Formatea el título legible de una manzana para interfaz y reportes.
 * Ejemplo: "A" -> "Mz. A", "Manzana 01" -> "Manzana 01", "Mz. B" -> "Mz. B"
 */
export function formatManzanaTitle(nombre: string | null | undefined): string {
  if (!nombre) return '';
  const clean = String(nombre).trim();
  if (/^manzana\b/i.test(clean) || /^mz\.?\b/i.test(clean)) return clean;
  return `Mz. ${clean}`;
}

/**
 * Convierte un monto numérico a su expresión literal en letras en castellano con centavos
 * Ejemplo: 4100 -> "CUATRO MIL CIEN CON 00/100 SOLES"
 */
export function numeroALetras(monto: number): string {
  const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const especiales = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const decenas = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  const entero = Math.floor(Math.abs(monto));
  const centavos = Math.round((Math.abs(monto) - entero) * 100);

  const convertirGrupo = (n: number): string => {
    if (n === 0) return '';
    if (n === 100) return 'CIEN';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;
    let res = '';
    if (c > 0) res += centenas[c] + ' ';
    const du = n % 100;
    if (du >= 10 && du <= 19) {
      res += especiales[du - 10] + ' ';
    } else if (du >= 21 && du <= 29) {
      res += 'VEINTI' + unidades[u] + ' ';
    } else {
      if (d > 0) res += decenas[d] + (u > 0 ? ' Y ' : ' ');
      if (u > 0) res += unidades[u] + ' ';
    }
    return res.trim();
  };

  if (entero === 0) return `CERO CON ${centavos.toString().padStart(2, '0')}/100 SOLES`;

  let str = '';
  const millones = Math.floor(entero / 1000000);
  const miles = Math.floor((entero % 1000000) / 1000);
  const resto = entero % 1000;

  if (millones > 0) {
    str += millones === 1 ? 'UN MILLÓN ' : `${convertirGrupo(millones)} MILLONES `;
  }
  if (miles > 0) {
    str += miles === 1 ? 'MIL ' : `${convertirGrupo(miles)} MIL `;
  }
  if (resto > 0) {
    str += convertirGrupo(resto) + ' ';
  }

  return `${str.trim()} CON ${centavos.toString().padStart(2, '0')}/100 SOLES`;
}

export default {
  formatNumber,
  formatCurrency,
  formatMoney,
  formatDate,
  formatDateShort,
  formatTime,
  formatDateTime,
  todayLima,
  todayLimaShort,
  validateDni,
  validateRuc,
  validateDocumentoPeru,
  validateCelularPeru,
  formatManzanaTitle,
  numeroALetras,
};

