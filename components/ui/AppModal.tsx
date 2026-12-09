import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Animated,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  StyleProp,
  ViewStyle,
  TextStyle,
  ModalProps,
} from 'react-native';
import { X } from 'lucide-react-native';
import { Layout, useResponsive } from '../../constants/Layout';
import { Fonts } from '../../constants/Typography';
import { useTheme } from '../../services/themeService';

export type AppModalSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AppModalProps
  extends Omit<ModalProps, 'children' | 'visible' | 'onRequestClose'> {
  visible: boolean;
  onClose?: () => void;
  onRequestClose?: () => void;
  size?: AppModalSize;
  maxWidth?: number | string;
  fullWidth?: boolean;
  hideHeader?: boolean;
  scrollable?: boolean;
  legacyContent?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
  closeOnOverlayPress?: boolean;
  children: React.ReactNode;
  animationType?: ModalProps['animationType'];
  accessibilityLabel?: string;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  showCloseButton?: boolean;
}

interface AppModalHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose?: () => void;
  showCloseButton?: boolean;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

interface AppModalBodyProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

interface AppModalFooterProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AppModal({
  visible,
  onClose,
  onRequestClose,
  size = 'md',
  maxWidth,
  fullWidth = false,
  hideHeader = false,
  scrollable = false,
  legacyContent = false,
  cardStyle,
  closeOnOverlayPress = true,
  children,
  accessibilityLabel = 'Ventana modal',
  title,
  subtitle,
  icon,
  footer,
  showCloseButton = true,
  transparent,
  animationType,
  ...nativeModalProps
}: AppModalProps) {
  const { isMobile } = useResponsive();
  const handleClose = onClose || onRequestClose || (() => {});
  const theme = useTheme();
  const tokens = theme.tokens;

  const cardBg = tokens.superficieElevada;
  const borderColor = tokens.borde;

  const animFade = useRef(new Animated.Value(0)).current;
  const animScale = useRef(new Animated.Value(0.96)).current;
  const animSlide = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(animFade, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(animScale, {
          toValue: 1,
          friction: 8,
          tension: 80,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(animSlide, {
          toValue: 0,
          duration: 200,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    } else {
      animFade.setValue(0);
      animScale.setValue(0.96);
      animSlide.setValue(40);
    }
  }, [visible]);

  // Listener para cerrar con tecla Escape en plataforma Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;

    const handleKeyDown = (e: any) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, handleClose]);

  if (!visible) return null;

  if (legacyContent) {
    return (
      <Modal
        {...nativeModalProps}
        visible={visible}
        transparent={transparent}
        animationType={animationType}
        onRequestClose={handleClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          <View style={styles.legacyContent}>{children}</View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  const resolvedMaxWidth =
    fullWidth
      ? '100%'
      : maxWidth !== undefined
      ? maxWidth
      : isMobile
        ? '100%'
        : size === 'lg'
          ? 640
          : Layout.modalSizes[size];

  return (
    <Modal
      {...nativeModalProps}
      visible={visible}
      transparent={transparent ?? true}
      animationType={animationType ?? 'none'}
      onRequestClose={handleClose}
      accessibilityViewIsModal
      accessibilityLabel={accessibilityLabel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <Animated.View
          style={[
            styles.overlay,
            isMobile ? styles.overlayMobile : styles.overlayDesktop,
            {
              opacity: animFade,
              backgroundColor: tokens.esOscuro
                ? 'rgba(0, 0, 0, 0.30)'
                : 'rgba(15, 27, 45, 0.18)',
            },
            Platform.OS === 'web' && ({
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            } as any),
          ]}
        >
          {/* Cierre al presionar fondo si está habilitado */}
          <TouchableWithoutFeedback onPress={closeOnOverlayPress ? handleClose : undefined}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>

          {/* Tarjeta del modal / Pantalla completa en móvil */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: cardBg },
              isMobile
                ? [
                    styles.cardMobile,
                    {
                      transform: [{ translateY: animSlide }],
                    },
                  ]
                : [
                    styles.cardDesktop,
                    {
                      borderColor,
                      maxWidth: resolvedMaxWidth as any,
                      ...(fullWidth ? { width: '100%' } : {}),
                      transform: [{ scale: animScale }],
                      ...(Platform.OS === 'web' ? { boxShadow: tokens.sombraMedia } : {}),
                    },
                  ],
              cardStyle,
            ]}
          >
            {title && !hideHeader ? (
              <Header
                title={title}
                subtitle={subtitle}
                icon={icon}
                onClose={handleClose}
                showCloseButton={showCloseButton}
              />
            ) : null}
            {scrollable ? (
              <ScrollView
                style={styles.bodyScroll}
                contentContainerStyle={styles.bodyScrollContent}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
            {footer ? <Footer>{footer}</Footer> : null}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function HeaderCloseButton({
  onClose,
  color,
  hoverBg,
}: {
  onClose: () => void;
  color: string;
  hoverBg: string;
}) {
  const { width, isMobile } = useResponsive();
  const [hovered, setHovered] = useState(false);

  return (
    <TouchableOpacity
      style={[
        styles.closeButton,
        isMobile && { minWidth: 44, minHeight: 44 },
        hovered && { backgroundColor: hoverBg },
      ]}
      onPress={onClose}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityLabel="Cerrar modal"
      accessibilityRole="button"
      {...({
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
      } as any)}
    >
      <X size={18} color={color} strokeWidth={2} />
    </TouchableOpacity>
  );
}

function Header({
  title,
  subtitle,
  icon,
  onClose,
  showCloseButton = true,
  style,
  titleStyle,
}: AppModalHeaderProps) {
  const theme = useTheme();
  const tokens = theme.tokens;
  const textColor = tokens.texto;
  const textSecondary = tokens.textoSuave;
  const borderColor = tokens.borde;
  const cardBg = tokens.superficieElevada;
  const hoverBg = tokens.superficieSuave;

  return (
    <View
      style={[
        styles.headerContainer,
        { borderBottomColor: borderColor, backgroundColor: cardBg },
        style,
      ]}
    >
      <View style={styles.headerLeft}>
        {icon && <View style={styles.headerIconCircle}>{icon}</View>}
        <View style={styles.headerTexts}>
          <Text style={[styles.headerTitle, { color: textColor }, titleStyle]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.headerSubtitle, { color: textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {showCloseButton && onClose && (
        <HeaderCloseButton onClose={onClose} color={textSecondary} hoverBg={hoverBg} />
      )}
    </View>
  );
}

function Body({
  children,
  scrollable = true,
  style,
  contentContainerStyle,
}: AppModalBodyProps) {
  return (
    <ScrollView
      style={[styles.bodyScroll, style]}
      contentContainerStyle={[styles.bodyScrollContent, contentContainerStyle]}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

function Footer({ children, style }: AppModalFooterProps) {
  const { width, isMobile } = useResponsive();
  const theme = useTheme();
  const tokens = theme.tokens;
  const borderColor = tokens.borde;
  const footerBg = tokens.superficieSuave;

  return (
    <View
      style={[
        styles.footerContainer,
        { borderTopColor: borderColor, backgroundColor: footerBg },
        isMobile ? styles.footerMobile : styles.footerDesktop,
        style,
      ]}
    >
      {children}
    </View>
  );
}

AppModal.Header = Header;
AppModal.Body = Body;
AppModal.Footer = Footer;

export default AppModal;

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  overlay: {
    flex: 1,
  },
  legacyContent: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
  },
  overlayDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  overlayMobile: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 0,
  },
  card: {
    width: '100%',
    overflow: 'hidden',
  },
  cardDesktop: {
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: '94%',
  },
  cardMobile: {
    flex: 1,
    borderRadius: 0,
    borderWidth: 0,
    maxHeight: '100%',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexts: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: Fonts.semiBold,
    fontWeight: '600',
    lineHeight: 22,
  },
  headerSubtitle: {
    fontSize: 12.5,
    fontFamily: Fonts.regular,
    marginTop: 2,
    lineHeight: 16,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    ...(Platform.OS === 'web' ? { cursor: 'pointer', transition: 'background-color 150ms ease' } : {}),
  },
  bodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyScrollContent: {
    padding: 20,
  },
  footerContainer: {
    borderTopWidth: 1,
  },
  footerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  footerMobile: {
    flexDirection: 'column-reverse',
    gap: 10,
    padding: 16,
  },
});
