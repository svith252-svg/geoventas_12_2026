import React from 'react';
import { ModalSeleccionConBuscador, OpcionModalSeleccion } from './ModalSeleccionConBuscador';

export interface ManzanaItemData {
  id: string | number;
  nombre: string;
  totalLotes?: number;
  [key: string]: any;
}

export interface SeleccionarManzanaModalProps {
  visible: boolean;
  onClose: () => void;
  proyectoNombre?: string;
  manzanas: ManzanaItemData[];
  selectedManzanaId?: string | number | null;
  selectedManzanaNombre?: string | null;
  onSelectManzana: (manzana: ManzanaItemData) => void;
  onItemMouseOver?: (manzana: ManzanaItemData, index: number) => void;
  onItemMouseEnter?: (manzana: ManzanaItemData, index: number) => void;
  onItemMouseLeave?: (manzana: ManzanaItemData, index: number) => void;
  activeColor?: string;
  title?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
}

/**
 * Control de usuario: SeleccionarManzanaModal
 * Ventana emergente unificada para selección de manzanas con buscador en tiempo real,
 * conteo dinámico, diseño accesible adaptado al tema activo sin líneas divisorias ni bordes fijos.
 */
export function SeleccionarManzanaModal({
  visible,
  onClose,
  manzanas = [],
  selectedManzanaId,
  selectedManzanaNombre,
  onSelectManzana,
  title = 'Seleccionar Manzana',
}: SeleccionarManzanaModalProps) {
  const manzanasOrdenadas = [...manzanas].sort((a, b) => {
    const nomA = (a.nombre || '').trim();
    const nomB = (b.nombre || '').trim();
    return nomA.localeCompare(nomB, 'es', { numeric: true, sensitivity: 'base' });
  });

  const opciones: OpcionModalSeleccion[] = manzanasOrdenadas.map((m) => ({
    label: m.nombre,
    value: String(m.id),
    subtitle: m.totalLotes ? `${m.totalLotes} lotes en esta manzana` : undefined,
    manzanaData: m,
  }));

  const valorActual = selectedManzanaId != null
    ? String(selectedManzanaId)
    : selectedManzanaNombre
    ? String(selectedManzanaNombre)
    : null;

  return (
    <ModalSeleccionConBuscador
      visible={visible}
      onClose={onClose}
      title={title}
      options={opciones}
      value={valorActual}
      placeholderBusqueda="Buscar manzana…"
      onSelect={(_val, opcion) => {
        if (opcion && opcion.manzanaData) {
          onSelectManzana(opcion.manzanaData);
        } else {
          const encontrada = manzanas.find((m) => String(m.id) === _val);
          if (encontrada) onSelectManzana(encontrada);
        }
      }}
    />
  );
}

export default SeleccionarManzanaModal;
