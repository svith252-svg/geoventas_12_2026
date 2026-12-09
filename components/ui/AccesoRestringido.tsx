import React from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react-native';
import { useTheme } from '../../services/themeService';

export interface AccesoRestringidoProps {
  nombrePantalla?: string;
  perfilUsuario?: string;
  alVolverInicio: () => void;
}

export const AccesoRestringido: React.FC<AccesoRestringidoProps> = ({
  nombrePantalla,
  perfilUsuario,
  alVolverInicio,
}) => {
  const { tokens } = useTheme();

  return (
    <View style={[styles.contenedor, { backgroundColor: tokens.fondo }]}>
      <View
        style={[
          styles.tarjeta,
          {
            backgroundColor: tokens.superficie,
            borderColor: tokens.linea,
          },
        ]}
      >
        <View style={styles.iconoContenedor}>
          <ShieldAlert size={54} color="#EF4444" strokeWidth={2} />
        </View>

        <Text style={[styles.titulo, { color: tokens.texto }]}>Acceso Restringido</Text>

        <Text style={[styles.mensaje, { color: tokens.textoSuave }]}>
          No tiene permisos para acceder a este módulo. Su cuenta no cuenta con autorización en
          el sistema de control de accesos por perfil.
        </Text>

        {(nombrePantalla || perfilUsuario) && (
          <View style={[styles.cajaDetalles, { backgroundColor: tokens.campoFondo, borderColor: tokens.linea }]}>
            {nombrePantalla && (
              <View style={styles.filaDetalle}>
                <Text style={[styles.etiqueta, { color: tokens.textoSuave }]}>Módulo:</Text>
                <Text style={[styles.valor, { color: tokens.texto }]}>{nombrePantalla}</Text>
              </View>
            )}
            {perfilUsuario && (
              <View style={styles.filaDetalle}>
                <Text style={[styles.etiqueta, { color: tokens.textoSuave }]}>Su Perfil:</Text>
                <Text style={[styles.valor, { color: '#EF4444', fontWeight: '700' }]}>{perfilUsuario}</Text>
              </View>
            )}
          </View>
        )}

        <Pressable
          style={({ hovered, pressed }: any) => [
            styles.botonRegresar,
            {
              backgroundColor: pressed ? '#1D4ED8' : hovered ? '#2563EB' : '#3B82F6',
            },
          ]}
          onPress={alVolverInicio}
        >
          <Home size={18} color="#FFFFFF" />
          <Text style={styles.botonRegresarTexto}>Ir a Módulo Autorizado</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 18,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  iconoContenedor: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  titulo: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  mensaje: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  cajaDetalles: {
    width: '100%',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 24,
    gap: 8,
  },
  filaDetalle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  etiqueta: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  valor: {
    fontSize: 13,
    fontWeight: '600',
  },
  botonRegresar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    width: '100%',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer', transition: 'background-color 150ms ease' } as any) : {}),
  },
  botonRegresarTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default AccesoRestringido;

