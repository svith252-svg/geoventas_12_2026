import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { CheckCircle2, AlertCircle, Info, Database } from 'lucide-react-native';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { Fonts } from '../constants/Typography';
import { AppModal } from './ui/AppModal';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../services/themeService';

export interface ModalDetailItem {
  label: string;
  value: string;
}

export interface CustomModalProps {
  visible: boolean;
  title: string;
  message?: string;
  details?: ModalDetailItem[];
  question?: string;
  type?: 'success' | 'error' | 'info';
  onClose: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
}

export default function CustomModal({
  visible,
  title,
  message,
  details,
  question,
  type = 'info',
  onClose,
  onConfirm,
  confirmText,
  cancelText,
  showCancel = false,
}: CustomModalProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const effectiveConfirmText = confirmText || t('common.newRecord', 'NUEVO REGISTRO');
  const effectiveCancelText = cancelText || t('common.exit', 'SALIR');
  const singleButtonText = confirmText || t('common.accept', 'Aceptar');
  const isSuccess = type === 'success';
  const isError = type === 'error';

  const iconComponent = isSuccess ? (
    <CheckCircle2 size={20} color={Colors.colorBadgeLibresTexto} />
  ) : isError ? (
    <AlertCircle size={20} color={Colors.colorBotonDestructivo} />
  ) : (
    <Info size={20} color={tokens.primario || Colors.primary} />
  );

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      size="sm"
      closeOnOverlayPress={!showCancel}
    >
      <AppModal.Header
        title={title}
        icon={iconComponent}
        onClose={onClose}
        showCloseButton={true}
        titleStyle={[
          styles.headerTitle,
          isSuccess
            ? styles.titleSuccess
            : isError
            ? styles.titleError
            : { color: tokens.texto },
        ]}
      />

      <AppModal.Body scrollable={true}>
        {/* Mensaje descriptivo */}
        {message ? (
          <Text style={[styles.alertMessageText, { color: tokens.textoSuave }]}>
            {message}
          </Text>
        ) : null}

        {/* Recuadro de datos registrados */}
        {details && details.length > 0 ? (
          <View
            style={[
              styles.detailsBox,
              {
                backgroundColor: tokens.superficieSuave,
                borderColor: tokens.borde,
              },
            ]}
          >
            <View
              style={[
                styles.detailsBoxHeader,
                {
                  backgroundColor: tokens.esOscuro
                    ? 'rgba(59, 130, 246, 0.14)'
                    : Colors.primary100,
                  borderBottomColor: tokens.borde,
                },
              ]}
            >
              <Database size={14} color={tokens.primario || Colors.primary} />
              <Text
                style={[
                  styles.detailsBoxTitle,
                  { color: tokens.esOscuro ? tokens.texto : Colors.primary900 },
                ]}
              >
                {t('common.registeredData', 'DATOS REGISTRADOS')}
              </Text>
            </View>

            {details.map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.detailRow,
                  { borderBottomColor: tokens.borde },
                  idx % 2 === 0 && { backgroundColor: tokens.superficieElevada },
                ]}
              >
                <Text style={[styles.detailLabel, { color: tokens.textoSuave }]}>
                  {item.label}
                </Text>
                <Text style={[styles.detailValue, { color: tokens.texto }]}>
                  {item.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Pregunta para nuevo registro / confirmación */}
        {question ? (
          <View
            style={[
              styles.questionBox,
              {
                backgroundColor: tokens.esOscuro
                  ? 'rgba(59, 130, 246, 0.12)'
                  : Colors.primary100,
                borderColor: tokens.borde,
              },
            ]}
          >
            <Text
              style={[
                styles.questionText,
                { color: tokens.esOscuro ? tokens.texto : Colors.primary900 },
              ]}
            >
              {question}
            </Text>
          </View>
        ) : null}
      </AppModal.Body>

      <AppModal.Footer>
        {showCancel ? (
          <>
            <TouchableOpacity
              style={[
                styles.btnAction,
                isSuccess
                  ? styles.btnSuccess
                  : isError
                  ? styles.btnError
                  : styles.btnInfo,
              ]}
              onPress={onConfirm || onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.btnActionText}>{effectiveConfirmText}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.btnAction,
                styles.btnCancel,
                { borderColor: tokens.borde },
              ]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={[styles.btnCancelText, { color: tokens.texto }]}>
                {effectiveCancelText}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[
              styles.btnAction,
              styles.btnFull,
              isSuccess
                ? styles.btnSuccess
                : isError
                ? styles.btnError
                : styles.btnInfo,
            ]}
            onPress={onConfirm || onClose}
            activeOpacity={0.8}
          >
            <Text style={styles.btnActionText}>{singleButtonText}</Text>
          </TouchableOpacity>
        )}
      </AppModal.Footer>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 17,
  },
  titleSuccess: {
    color: Colors.colorBadgeLibresTexto,
  },
  titleError: {
    color: Colors.colorBotonDestructivo,
  },
  titleInfo: {
    color: Colors.colorTextoPrincipal,
  },
  alertMessageText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.colorTextoSecundario,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  detailsBox: {
    width: '100%',
    backgroundColor: Colors.colorFondoGeneral,
    borderRadius: Layout.radius.card,
    borderWidth: 1,
    borderColor: Colors.colorBordeFino,
    overflow: 'hidden',
    marginBottom: 14,
  },
  detailsBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary100,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  detailsBoxTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.primary900,
    marginLeft: 8,
    letterSpacing: 0.8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.colorBordeFino,
  },
  detailRowEven: {
    backgroundColor: Colors.colorSuperficie,
  },
  detailLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.colorTextoSecundario,
    flex: 1,
  },
  detailValue: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.colorTextoPrincipal,
    textAlign: 'right',
    flex: 1,
  },
  questionBox: {
    width: '100%',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Colors.primary100,
    borderRadius: Layout.radius.input,
    borderWidth: 1,
    borderColor: Colors.colorVerdeMentaClaro,
    alignItems: 'center',
    marginTop: 4,
  },
  questionText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary900,
    textAlign: 'center',
  },
  btnAction: {
    height: Layout.heights.button,
    borderRadius: Layout.radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    minWidth: 110,
  },
  btnFull: {
    width: '100%',
  },
  btnCancel: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.colorBordeFino,
  },
  btnCancelText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.colorTextoPrincipal,
  },
  btnSuccess: {
    backgroundColor: Colors.primary,
  },
  btnError: {
    backgroundColor: Colors.colorBotonDestructivo,
  },
  btnInfo: {
    backgroundColor: Colors.primary,
  },
  btnActionText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});
