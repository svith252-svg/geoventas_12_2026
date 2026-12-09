import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react-native';
import { Colors } from '../constants/Colors';

interface CapturadorErroresProps {
  children: ReactNode;
  alVolverInicio?: () => void;
  nombrePantalla?: string;
}

interface CapturadorErroresEstado {
  tieneError: boolean;
  mensajeError: string;
}

/**
 * Componente barrera de seguridad contra caídas en tiempo de ejecución.
 * Evita pantallas blancas y ofrece opciones para reiniciar o volver al inicio.
 */
export class CapturadorErrores extends Component<CapturadorErroresProps, CapturadorErroresEstado> {
  constructor(props: CapturadorErroresProps) {
    super(props);
    this.state = {
      tieneError: false,
      mensajeError: '',
    };
  }

  static getDerivedStateFromError(error: Error): CapturadorErroresEstado {
    return {
      tieneError: true,
      mensajeError: error?.message || 'Error desconocido en tiempo de ejecución',
    };
  }

  componentDidCatch(error: Error, infoError: ErrorInfo) {
    console.error('CapturadorErrores interceptó una excepción no controlada:', error, infoError);
  }

  reiniciarEstado = () => {
    this.setState({
      tieneError: false,
      mensajeError: '',
    });
  };

  render() {
    if (this.state.tieneError) {
      return (
        <View style={estilos.contenedorError}>
          <View style={estilos.tarjetaError}>
            <View style={estilos.iconoContenedor}>
              <AlertTriangle size={36} color="#DC2626" />
            </View>

            <Text style={estilos.tituloError}>
              Ocurrió un problema al cargar la pantalla
            </Text>

            <Text style={estilos.subtituloError}>
              {this.props.nombrePantalla
                ? `La sección "${this.props.nombrePantalla}" encontró un problema inesperado.`
                : 'La sección seleccionada encontró un problema inesperado.'}
            </Text>

            {this.state.mensajeError ? (
              <View style={estilos.cajaDetalleError}>
                <Text style={estilos.textoDetalleError} numberOfLines={4}>
                  {this.state.mensajeError}
                </Text>
              </View>
            ) : null}

            <View style={estilos.filaBotones}>
              <TouchableOpacity
                style={estilos.botonReintentar}
                onPress={this.reiniciarEstado}
                activeOpacity={0.8}
              >
                <RefreshCw size={16} color="#FFFFFF" />
                <Text style={estilos.textoBotonReintentar}>Reintentar</Text>
              </TouchableOpacity>

              {this.props.alVolverInicio ? (
                <TouchableOpacity
                  style={estilos.botonVolver}
                  onPress={this.props.alVolverInicio}
                  activeOpacity={0.8}
                >
                  <Home size={16} color={Colors.textDark} />
                  <Text style={estilos.textoBotonVolver}>Volver al inicio</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const estilos = StyleSheet.create({
  contenedorError: {
    flex: 1,
    width: '100%',
    minHeight: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 20,
  },
  tarjetaError: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  iconoContenedor: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  tituloError: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtituloError: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  cajaDetalleError: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  textoDetalleError: {
    fontSize: 11.5,
    fontFamily: 'monospace',
    color: '#475569',
  },
  filaBotones: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  botonReintentar: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  textoBotonReintentar: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  botonVolver: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  textoBotonVolver: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textDark,
  },
});

export default CapturadorErrores;
