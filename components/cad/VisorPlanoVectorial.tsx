import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import { Colors } from '../../constants/Colors';
import { Fonts } from '../../constants/Typography';
import {
  ResultadoProcesamientoPlano,
  LoteDetectado,
  Lote,
} from '../../types';
import { calcularAjustePlano, AjustePlanoResult } from '../../utils/ajustePlano';

export interface VisorPlanoVectorialProps {
  resultado: ResultadoProcesamientoPlano;
  lotesDb?: Lote[];
  cumpleFiltros?: (lote: Lote) => boolean;
  mostrarInspector?: boolean;
  loteSeleccionado?: LoteDetectado | null;
  onSeleccionarLote?: (lote: LoteDetectado) => void;
  alto?: number;
}

export default function VisorPlanoVectorial({
  resultado,
  lotesDb = [],
  cumpleFiltros,
  loteSeleccionado,
  onSeleccionarLote,
  alto: altoProp,
}: VisorPlanoVectorialProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const alto = altoProp ?? (
    windowWidth < 720 ? Math.min(360, Math.round(windowHeight * 0.48)) : 520
  );
  const [containerWidth, setContainerWidth] = useState<number>(
    Math.min(800, Math.max(280, windowWidth - 32)),
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width } = e.nativeEvent.layout;
    if (width > 0 && Math.abs(width - containerWidth) > 2) {
      setContainerWidth(width);
    }
  };

  // Cálculo puro del ajuste automático contain al contorno con margen de 10m
  const ajuste: AjustePlanoResult = useMemo(() => {
    return calcularAjustePlano(resultado, containerWidth, alto, {
      margenMetros: 10,
      paddingSeguridadPx: 20,
    });
  }, [resultado, containerWidth, alto]);

  // Mapa rápido de lotes de BD por clave "manzana:numero" o "numero"
  const lotesDbMap = useMemo(() => {
    const map = new Map<string, Lote>();
    (lotesDb || []).forEach((l) => {
      const num = String(l.numero).trim().toLowerCase();
      map.set(num, l);
      if (l.manzanaNombre) {
        map.set(`${l.manzanaNombre.trim().toLowerCase()}:${num}`, l);
      }
      if (l.nombreManzana) {
        map.set(`${l.nombreManzana.trim().toLowerCase()}:${num}`, l);
      }
    });
    return map;
  }, [lotesDb]);

  if (!ajuste.esValido) {
    return (
      <View style={[styles.contenedor, { height: alto }, styles.centrado]}>
        <View style={styles.cajaVacia}>
          <Text style={styles.textoVacioTitulo}>Plano no disponible</Text>
          <Text style={styles.textoVacioDesc}>
            {ajuste.motivoInvalido || 'No se encontraron entidades vectoriales legibles en este archivo.'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.contenedor, { height: alto }]} onLayout={handleLayout}>
      <svg
        viewBox={`0 0 ${containerWidth} ${alto}`}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#0F172A',
          userSelect: 'none',
        } as any}
      >
        {/* Grilla virtual sutil acotada a la extensión del plano */}
        <g opacity="0.35">
          {ajuste.lineasGrilla.map((lg, i) => (
            <line
              key={`grid-${i}`}
              x1={lg.x1}
              y1={lg.y1}
              x2={lg.x2}
              y2={lg.y2}
              stroke="#334155"
              strokeWidth="0.8"
              strokeDasharray="3, 3"
            />
          ))}
        </g>

        {/* Vías / Calles de circulación */}
        {(resultado.vias || []).map((via, vIdx) => {
          if (!via.puntos || via.puntos.length < 2) return null;
          const d = via.puntos
            .map((pt, i) => {
              const p = ajuste.transformarPunto(pt);
              return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            })
            .join(' ');

          return (
            <path
              key={`via-${vIdx}`}
              d={d}
              stroke="#475569"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity="0.8"
            />
          );
        })}

        {/* Manzanas (Polígonos delimitadores principales) */}
        {(resultado.manzanas || []).map((mz, mIdx) => {
          if (!mz.vertices || mz.vertices.length < 3) return null;
          const pts = ajuste.puntosToSvgPolygon(mz.vertices);
          const centro = ajuste.transformarPunto({ x: mz.centroideX, y: mz.centroideY });

          return (
            <g key={`mz-${mIdx}`}>
              <polygon
                points={pts}
                fill="rgba(30, 41, 59, 0.45)"
                stroke="#0EA5E9"
                strokeWidth="1.8"
                strokeDasharray="5, 3"
              />
              {mz.nombre && (
                <text
                  x={centro.x}
                  y={centro.y - 14}
                  textAnchor="middle"
                  fill="#38BDF8"
                  fontSize="13"
                  fontFamily="sans-serif"
                  fontWeight="700"
                  letterSpacing="1"
                >
                  {mz.nombre.toUpperCase().startsWith('MZ') ? mz.nombre : `MZ. ${mz.nombre}`}
                </text>
              )}
            </g>
          );
        })}

        {/* Lotes individuales con color por estado y filtrado */}
        {(resultado.lotes || []).map((lote, lIdx) => {
          if (!lote.vertices || lote.vertices.length < 3) return null;

          const num = String(lote.numero).trim().toLowerCase();
          const mzKey = lote.manzanaNombre ? `${lote.manzanaNombre.trim().toLowerCase()}:${num}` : '';
          const loteDb = (mzKey && lotesDbMap.get(mzKey)) || lotesDbMap.get(num);

          // Verificar si cumple filtros activos
          const cumple = loteDb && cumpleFiltros ? cumpleFiltros(loteDb) : true;
          const opacidadLote = cumple ? 1.0 : 0.25;

          // Estado del lote para colorimetría corporativa
          const estado = (loteDb?.estado || lote.estado || 'Disponible').toLowerCase();

          let fillLote = 'rgba(16, 185, 129, 0.20)'; // Verde disponible
          let strokeLote = '#10B981';

          if (estado.includes('vend')) {
            fillLote = 'rgba(239, 68, 68, 0.28)'; // Rojo vendido
            strokeLote = '#EF4444';
          } else if (estado.includes('reser')) {
            fillLote = 'rgba(245, 158, 11, 0.25)'; // Ámbar reservado
            strokeLote = '#F59E0B';
          }

          // Selección activa
          const esSeleccionado =
            Boolean(loteSeleccionado) &&
            String(loteSeleccionado?.numero).trim() === String(lote.numero).trim() &&
            (!loteSeleccionado?.manzanaNombre ||
              !lote.manzanaNombre ||
              loteSeleccionado.manzanaNombre.toLowerCase() === lote.manzanaNombre.toLowerCase());

          if (esSeleccionado) {
            fillLote = 'rgba(37, 99, 235, 0.40)';
            strokeLote = '#3B82F6';
          }

          const anillos = lote.partes?.length ? lote.partes.flatMap(p => [p.vertices, ...p.huecos]) : [lote.vertices, ...(lote.huecos || [])];
          const path = anillos.map(ring => ring.map((v, i) => {
            const p = ajuste.transformarPunto(v);
            return `${i ? 'L' : 'M'} ${p.x} ${p.y}`;
          }).join(' ') + ' Z').join(' ');
          const centro = ajuste.transformarPunto({ x: lote.centroideX, y: lote.centroideY });

          // Estimar tamaño en pantalla para ocultar texto si el lote es menor a 14px
          const screenPts = anillos.flat().map((v) => ajuste.transformarPunto(v));
          const xs = screenPts.map((p) => p.x);
          const ys = screenPts.map((p) => p.y);
          const lotePixelW = xs.reduce((m, n) => Math.max(m, n), -Infinity) - xs.reduce((m, n) => Math.min(m, n), Infinity);
          const lotePixelH = ys.reduce((m, n) => Math.max(m, n), -Infinity) - ys.reduce((m, n) => Math.min(m, n), Infinity);
          const mostrarTexto = lotePixelW >= 14 && lotePixelH >= 10;

          return (
            <g
              key={`lote-${lIdx}`}
              opacity={opacidadLote}
              onClick={() => onSeleccionarLote && onSeleccionarLote(lote)}
              style={{ cursor: 'pointer' } as any}
            >
              <path
                d={path}
                fillRule="evenodd"
                fill={fillLote}
                stroke={strokeLote}
                strokeWidth={esSeleccionado ? '3.0' : '1.2'}
              />
              {mostrarTexto && (
                <text
                  x={centro.x}
                  y={centro.y + 4}
                  textAnchor="middle"
                  fill={esSeleccionado ? '#FFFFFF' : '#F1F5F9'}
                  fontSize={esSeleccionado ? '11.5' : '10'}
                  fontFamily="sans-serif"
                  fontWeight={esSeleccionado ? '700' : '600'}
                  pointerEvents="none"
                >
                  {lote.numero}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    backgroundColor: '#0F172A',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  centrado: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cajaVacia: {
    padding: 24,
    borderRadius: 6,
    backgroundColor: 'rgba(30, 41, 59, 0.70)',
    alignItems: 'center',
    maxWidth: 380,
  },
  textoVacioTitulo: {
    color: '#F8FAFC',
    fontFamily: Fonts.bold,
    fontSize: 16,
    marginBottom: 6,
  },
  textoVacioDesc: {
    color: '#94A3B8',
    fontFamily: Fonts.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
