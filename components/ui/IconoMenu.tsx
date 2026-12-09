import React from 'react';
import Svg, { Path } from 'react-native-svg';

export interface IconoMenuProps {
  nombre: string;
  tamano?: number;
  color: string;
  activo?: boolean;
}

interface DefinicionIcono {
  relleno: string | null;
  trazo: string;
}

/**
 * Diccionario central de trazados SVG (viewBox 0 0 24 24)
 * Estilo dúo-tono: trazo strokeWidth 1.7 con extremos redondeados,
 * y capa de relleno con opacidad reducida.
 */
export const DICCIONARIO_ICONOS: Record<string, DefinicionIcono> = {
  prf: {
    relleno: 'M12 2 4 5v6.5C4 17.5 7.4 21 12 22c4.6-1 8-4.5 8-10.5V5l-8-3z',
    trazo: 'M12 2 4 5v6.5C4 17.5 7.4 21 12 22c4.6-1 8-4.5 8-10.5V5l-8-3zM9 12l2 2 4-4',
  },
  hom: {
    relleno: 'M4 10.5 12 4l8 6.5V20H4z',
    trazo: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5',
  },
  wal: {
    relleno: 'M4 9h16v10H4z',
    trazo: 'M4 9h16v10H4zM7 9V6.5A1.5 1.5 0 0 1 8.5 5h7A1.5 1.5 0 0 1 17 6.5V9M8 14h3',
  },
  car: {
    relleno: 'M6 7h14l-2 8H8z',
    trazo: 'M3 4h2.2l2.1 11h9.9l2-8H6.5M9.5 19.5h.01M16.5 19.5h.01',
  },
  sal: {
    relleno: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    trazo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 15l6-6M10 9h5v5',
  },
  tre: {
    relleno: 'M3 17l6-6 4 4 8-8v13H3z',
    trazo: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  },
  pla: {
    relleno: 'M6 3h9l4 4v14H6z',
    trazo: 'M6 3h9l4 4v14H6zM15 3v4h4M9.5 17l5-5M10 12.5h.01M14 16.5h.01',
  },
  cal: {
    relleno: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
    trazo:
      'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 7h6M9.5 12h.01M12 12h.01M14.5 12h.01M9.5 16h.01M12 16h.01M14.5 16h.01',
  },
  map: {
    relleno: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    trazo: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  },
  cli: {
    relleno: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    trazo:
      'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6',
  },
  ase: {
    relleno: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
    trazo: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14.2 7 21l5-3 5 3-1.5-6.8',
  },
  com: {
    relleno: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    trazo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01',
  },
  ban: {
    relleno: 'M3 7h18v10H3z',
    trazo: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10.5h.01M17.5 13.5h.01',
  },
  rec: {
    relleno: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    trazo: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  },
  prn: {
    relleno: 'M6 9V3h12v6H6zM6 14h12v7H6z',
    trazo:
      'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z',
  },
  rut: {
    relleno: 'M6 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    trazo:
      'M6 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8.5 16.5H13a3 3 0 0 0 3-3v-4',
  },
  emp: {
    relleno: 'M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17z',
    trazo: 'M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M15 9h3a1 1 0 0 1 1 1v11M3 21h18M8.5 7h3M8.5 11h3M8.5 15h3',
  },
  gus: {
    relleno: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z',
    trazo: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 16a3.5 3.5 0 0 1 7 0',
  },
  pin: {
    relleno: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z',
    trazo: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  },
  lay: {
    relleno: 'M12 3 3 8l9 5 9-5z',
    trazo: 'M12 3 3 8l9 5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5',
  },
  cit: {
    relleno: 'M10 21V4l7 3v14z',
    trazo: 'M3 21h18M5 21V10l5-2.5M10 21V4l7 3v14M13.5 11h.01M13.5 15h.01M7.5 13h.01M7.5 17h.01',
  },
  inm: {
    relleno: 'M5 4h14v7H5z',
    trazo: 'M5 4h14v7H5zM12 11v10M8 21h8M8.5 7.5h7',
  },
  fol: {
    relleno: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    trazo: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  },
  grd: {
    relleno: 'M4 4h7v7H4z',
    trazo: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  },
  lot: {
    relleno: 'M4.5 8.5 12 4l7.5 3.5-1 9L11 20 4 15.5z',
    trazo: 'M4.5 8.5 12 4l7.5 3.5-1 9L11 20 4 15.5z',
  },
  usp: {
    relleno: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    trazo: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 14 0M19 8v6M16 11h6',
  },
  usc: {
    relleno: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    trazo: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 14 0M16.5 11.5l2 2 3.5-4',
  },
  tra: {
    relleno: 'M4 15h4v5H4zM10 11h4v9h-4z',
    trazo: 'M4 15h4v5H4zM10 11h4v9h-4zM16 5h4v15h-4z',
  },
  sld: {
    relleno: 'M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    trazo:
      'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  },
  pal: {
    relleno:
      'M12 3a9 9 0 1 0 0 18c1.4 0 2.2-1 1.7-2.2-.5-1.2.2-2.3 1.5-2.3H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z',
    trazo:
      'M12 3a9 9 0 1 0 0 18c1.4 0 2.2-1 1.7-2.2-.5-1.2.2-2.3 1.5-2.3H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3zM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01',
  },
  trs: {
    relleno: 'M6 7h12l-1 13H7z',
    trazo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  },
  idc: {
    relleno: 'M4 5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    trazo:
      'M4 5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 17a3.5 3.5 0 0 1 7 0M15 10h3.5M15 14h3.5',
  },
  arc: {
    relleno: 'M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z',
    trazo: 'M3 4h18v4H3zM4 8v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8M10 12.5h4',
  },
  usr: {
    relleno: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    trazo: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  },
  chv: {
    relleno: null,
    trazo: 'M6 9l6 6 6-6',
  },
  rt: {
    relleno: null,
    trazo: 'M9 6l6 6-6 6',
  },
};

/**
 * Componente único y reutilizable para dibujar los iconos del menú
 */
export const IconoMenu: React.FC<IconoMenuProps> = ({
  nombre,
  tamano = 21,
  color,
  activo = false,
}) => {
  const definicion = DICCIONARIO_ICONOS[nombre] || DICCIONARIO_ICONOS.map;
  const opacidadRelleno = activo ? 0.4 : 0.22;

  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      {definicion.relleno && (
        <Path
          d={definicion.relleno}
          fill={color}
          opacity={opacidadRelleno}
          stroke="none"
        />
      )}
      <Path
        d={definicion.trazo}
        fill="none"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default React.memo(IconoMenu);
