import React, { useEffect, useState } from 'react';
import CustomModal, { ModalDetailItem } from '../CustomModal';

export type TipoVentanaModal = 'success' | 'error' | 'info';

export interface BotonAlertaModal {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface VentanaModalOpciones {
  tipo?: TipoVentanaModal;
  detalles?: ModalDetailItem[];
  pregunta?: string;
  mostrarCancelar?: boolean;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar?: () => void;
  alCerrar?: () => void;
}

export interface EstadoVentanaModal {
  visible: boolean;
  titulo: string;
  mensaje?: string;
  tipo: TipoVentanaModal;
  detalles?: ModalDetailItem[];
  pregunta?: string;
  mostrarCancelar: boolean;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar?: () => void;
  alCerrar?: () => void;
}

type ListenerVentanaModal = (estado: EstadoVentanaModal) => void;

function inferirTipoPorTitulo(titulo: string, esDestructivo?: boolean): TipoVentanaModal {
  if (esDestructivo) return 'error';
  const t = (titulo || '').toLowerCase();
  if (
    t.includes('error') ||
    t.includes('denegado') ||
    t.includes('inválid') ||
    t.includes('invalid') ||
    t.includes('fallo') ||
    t.includes('eliminar') ||
    t.includes('incomplet') ||
    t.includes('requerid') ||
    t.includes('cuidado') ||
    t.includes('bloquead') ||
    t.includes('no se confirmó') ||
    t.includes('sin ')
  ) {
    return 'error';
  }
  if (
    t.includes('éxito') ||
    t.includes('exito') ||
    t.includes('completad') ||
    t.includes('registrad') ||
    t.includes('actualizad') ||
    t.includes('guardad') ||
    t.includes('eliminad') ||
    t.includes('exportación') ||
    t.includes('correct')
  ) {
    return 'success';
  }
  return 'info';
}

/**
 * Clase reutilizable VentanaModal con título, mensaje, detalles y acciones.
 * Reemplaza todos los comandos nativos Alert.alert / window.alert / window.confirm en la aplicación.
 */
export class VentanaModal {
  public titulo: string;
  public mensaje?: string;
  public opciones: VentanaModalOpciones;

  private static listeners: Set<ListenerVentanaModal> = new Set();
  private static estadoActual: EstadoVentanaModal = {
    visible: false,
    titulo: '',
    mensaje: '',
    tipo: 'info',
    mostrarCancelar: false,
  };

  constructor(titulo: string, mensaje?: string, opciones: VentanaModalOpciones = {}) {
    this.titulo = titulo || 'Aviso del Sistema';
    this.mensaje = mensaje;
    this.opciones = opciones;
  }

  public mostrar(): void {
    const tipoEfectivo = this.opciones.tipo || inferirTipoPorTitulo(this.titulo);
    VentanaModal.emitir({
      visible: true,
      titulo: this.titulo,
      mensaje: this.mensaje,
      tipo: tipoEfectivo,
      detalles: this.opciones.detalles,
      pregunta: this.opciones.pregunta,
      mostrarCancelar: Boolean(this.opciones.mostrarCancelar),
      textoConfirmar: this.opciones.textoConfirmar,
      textoCancelar: this.opciones.textoCancelar,
      alConfirmar: this.opciones.alConfirmar,
      alCerrar: this.opciones.alCerrar,
    });
  }

  public static suscribir(listener: ListenerVentanaModal): () => void {
    VentanaModal.listeners.add(listener);
    listener(VentanaModal.estadoActual);
    return () => {
      VentanaModal.listeners.delete(listener);
    };
  }

  private static emitir(nuevoEstado: EstadoVentanaModal): void {
    VentanaModal.estadoActual = nuevoEstado;
    VentanaModal.listeners.forEach((listener) => listener(nuevoEstado));
  }

  public static cerrar(): void {
    VentanaModal.emitir({
      ...VentanaModal.estadoActual,
      visible: false,
    });
  }

  /**
   * Método compatible con la firma de Alert.alert(titulo, mensaje?, botones?)
   * y también con opciones personalizadas de VentanaModal.
   */
  public static alerta(
    titulo: string,
    mensaje?: string,
    botonesOOpciones?: BotonAlertaModal[] | VentanaModalOpciones
  ): void {
    const tituloLimpio = (titulo || 'Aviso del Sistema').trim();

    if (Array.isArray(botonesOOpciones)) {
      const botones = botonesOOpciones;
      if (botones.length === 0) {
        new VentanaModal(tituloLimpio, mensaje).mostrar();
        return;
      }

      if (botones.length === 1) {
        const unico = botones[0];
        new VentanaModal(tituloLimpio, mensaje, {
          tipo: inferirTipoPorTitulo(tituloLimpio, unico.style === 'destructive'),
          mostrarCancelar: false,
          textoConfirmar: unico.text || 'Aceptar',
          alConfirmar: unico.onPress,
          alCerrar: unico.onPress,
        }).mostrar();
        return;
      }

      const btnCancelar =
        botones.find(
          (b) =>
            b.style === 'cancel' ||
            /^(cancelar|no|salir|cerrar|volver)$/i.test((b.text || '').trim())
        ) || botones[0];

      const btnConfirmar =
        botones.find((b) => b !== btnCancelar) || botones[botones.length - 1];

      const esDestructivo = btnConfirmar?.style === 'destructive';

      new VentanaModal(tituloLimpio, mensaje, {
        tipo: inferirTipoPorTitulo(tituloLimpio, esDestructivo),
        mostrarCancelar: true,
        textoConfirmar: btnConfirmar?.text || 'Aceptar',
        textoCancelar: btnCancelar?.text || 'Cancelar',
        alConfirmar: btnConfirmar?.onPress,
        alCerrar: btnCancelar?.onPress,
      }).mostrar();
      return;
    }

    new VentanaModal(tituloLimpio, mensaje, botonesOOpciones || {}).mostrar();
  }

  public static confirmar(
    titulo: string,
    mensaje: string,
    alConfirmar: () => void,
    textoConfirmar = 'Confirmar',
    textoCancelar = 'Cancelar',
    tipo: TipoVentanaModal = 'error'
  ): void {
    new VentanaModal(titulo, mensaje, {
      tipo,
      mostrarCancelar: true,
      textoConfirmar,
      textoCancelar,
      alConfirmar,
    }).mostrar();
  }
}

export function ContenedorVentanaModal() {
  const [estado, setEstado] = useState<EstadoVentanaModal>({
    visible: false,
    titulo: '',
    mensaje: '',
    tipo: 'info',
    mostrarCancelar: false,
  });

  useEffect(() => {
    return VentanaModal.suscribir(setEstado);
  }, []);

  const manejarCerrar = () => {
    const callbackCerrar = estado.alCerrar;
    VentanaModal.cerrar();
    if (!estado.mostrarCancelar && estado.alConfirmar) {
      estado.alConfirmar();
    } else if (callbackCerrar) {
      callbackCerrar();
    }
  };

  const manejarConfirmar = () => {
    const callbackConfirmar = estado.alConfirmar;
    VentanaModal.cerrar();
    callbackConfirmar?.();
  };

  return (
    <CustomModal
      visible={estado.visible}
      title={estado.titulo}
      message={estado.mensaje}
      details={estado.detalles}
      question={estado.pregunta}
      type={estado.tipo}
      showCancel={estado.mostrarCancelar}
      confirmText={estado.textoConfirmar}
      cancelText={estado.textoCancelar}
      onConfirm={manejarConfirmar}
      onClose={manejarCerrar}
    />
  );
}

