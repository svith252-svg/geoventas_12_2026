import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppModal, AppModalProps } from './AppModal';
import { Button } from './Button';
import { AlertTriangle, Trash2 } from 'lucide-react-native';
import { Colors } from '../../constants/Colors';
import { Fonts } from '../../constants/Typography';

export interface ConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  loading?: boolean;
}

export function ConfirmModal({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  isDestructive = true,
  loading = false,
}: ConfirmModalProps) {
  return (
    <AppModal visible={visible} onClose={onClose} size="sm" closeOnOverlayPress={!loading}>
      <AppModal.Header
        title={title}
        onClose={onClose}
        icon={
          isDestructive ? (
            <Trash2 size={20} color={Colors.danger} />
          ) : (
            <AlertTriangle size={20} color={Colors.warning} />
          )
        }
      />
      <AppModal.Body scrollable={false}>
        <Text style={styles.confirmMessage}>{message}</Text>
      </AppModal.Body>
      <AppModal.Footer>
        <Button
          title={confirmText}
          variant={isDestructive ? 'danger' : 'primary'}
          size="sm"
          onPress={onConfirm}
          loading={loading}
          style={{ minWidth: 100 }}
        />
        <Button
          title={cancelText}
          variant="outline"
          size="sm"
          onPress={onClose}
          disabled={loading}
          style={{ minWidth: 90 }}
        />
      </AppModal.Footer>
    </AppModal>
  );
}

export const Modal = Object.assign(AppModal, {
  Confirm: ConfirmModal,
});

export default Modal;

const styles = StyleSheet.create({
  confirmMessage: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.textSecondary,
    fontFamily: Fonts.regular,
  },
});
