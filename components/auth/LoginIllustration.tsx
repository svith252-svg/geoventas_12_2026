import { View, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';

export interface LoginIllustrationProps {
  style?: any;
}

export function LoginIllustration({ style }: LoginIllustrationProps) {
  // Trazo principal azul petróleo oscuro
  const stroke = Colors.loginIllustrationStroke; // #2F4F5A
  const yellow = Colors.loginIllustrationYellow; // #FDE08B
  const salmon = Colors.loginIllustrationSalmon; // #F8A99B
  const blue = Colors.loginIllustrationBlue;     // #A9C4CB
  const green = Colors.loginIllustrationGreen;   // #8BC39E
  const strokeWidth = 2.4;

  return (
    <View style={[styles.container, style]}>
      {/* SVG Vectorial escalable que se ancla en la parte inferior */}
      <svg
        viewBox="0 0 680 580"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMax slice"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          {/* Patrón de rayas diagonales decorativas (estilo Hotelook) */}
          <pattern
            id="diagHatch"
            width="8"
            height="8"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke={stroke} strokeWidth="1.5" />
          </pattern>
          {/* Patrón de rayas diagonales densas para tejados y detalles */}
          <pattern
            id="diagHatchDense"
            width="5"
            height="5"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="5" stroke={stroke} strokeWidth="1.2" />
          </pattern>
        </defs>

        {/* ========================================================
            1. SOL Y ELEMENTOS DEL CIELO
            ======================================================== */}
        {/* Sol pastel amarillo */}
        <circle
          cx="460"
          cy="110"
          r="48"
          fill={yellow}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Rayos lineales sutiles */}
        <line x1="460" y1="42" x2="460" y2="28" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />
        <line x1="518" y1="62" x2="528" y2="52" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />
        <line x1="538" y1="110" x2="552" y2="110" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />
        <line x1="518" y1="158" x2="528" y2="168" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />
        <line x1="402" y1="62" x2="392" y2="52" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />
        <line x1="382" y1="110" x2="368" y2="110" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" />

        {/* Nube izquierda con rayas diagonales */}
        <path
          d="M 120 140 Q 140 115 175 125 Q 210 110 235 135 Q 255 140 260 160 Q 240 180 120 180 Z"
          fill="url(#diagHatch)"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />

        {/* Nube derecha lineal flotante */}
        <path
          d="M 520 170 Q 545 150 580 160 Q 610 150 630 175 Q 645 185 640 200 L 510 200 Z"
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />

        {/* Pájaro lineal en vuelo */}
        <path
          d="M 320 120 Q 330 110 340 120 Q 350 110 360 120"
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        <path
          d="M 280 145 Q 288 137 296 145 Q 304 137 312 145"
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* ========================================================
            2. COLINAS DE TERRENO Y PARCELAS (FONDO)
            ======================================================== */}
        {/* Colina lejana izquierda (azul pastel) */}
        <path
          d="M -20 380 Q 140 260 340 330 L 340 580 L -20 580 Z"
          fill={blue}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Colina media derecha (verde menta pastel) */}
        <path
          d="M 280 340 Q 480 230 700 310 L 700 580 L 280 580 Z"
          fill={green}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Rayas decorativas en colina derecha */}
        <path
          d="M 440 290 Q 560 270 660 330 L 660 370 Q 550 310 440 320 Z"
          fill="url(#diagHatch)"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Línea divisoria de parcelamiento / curva de nivel */}
        <path
          d="M 50 360 Q 220 310 380 370"
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeDasharray="6 6"
        />

        {/* Casa pequeña en colina lejana */}
        <polygon points="120,290 145,260 170,290" fill={salmon} stroke={stroke} strokeWidth={strokeWidth} />
        <rect x="126" y="290" width="38" height="28" fill="#FFFFFF" stroke={stroke} strokeWidth={strokeWidth} />
        <rect x="138" y="298" width="14" height="20" fill={blue} stroke={stroke} strokeWidth={strokeWidth} />

        {/* Árboles lejanos estilo ciprés */}
        <polygon points="90,320 98,280 106,320" fill={yellow} stroke={stroke} strokeWidth={strokeWidth} />
        <polygon points="190,330 198,290 206,330" fill={green} stroke={stroke} strokeWidth={strokeWidth} />
        <polygon points="215,340 223,305 231,340" fill={salmon} stroke={stroke} strokeWidth={strokeWidth} />

        {/* ========================================================
            3. VILLA / CLUBHOUSE INMOBILIARIO PRINCIPAL (PRIMER PLANO)
            ======================================================== */}
        {/* Módulo izquierdo (2 pisos, salmon/blanco) */}
        <rect
          x="140"
          y="310"
          width="130"
          height="190"
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Fachada superior salmón */}
        <rect
          x="140"
          y="310"
          width="130"
          height="85"
          fill={salmon}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Techo a dos aguas con patrón diagonal denso */}
        <polygon
          points="130,310 205,240 280,310"
          fill="url(#diagHatchDense)"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Chimenea con trazo */}
        <rect x="235" y="225" width="22" height="40" fill={yellow} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="230" y1="225" x2="262" y2="225" stroke={stroke} strokeWidth={strokeWidth} />

        {/* Ventanal superior grande con marco y balcón */}
        <rect x="165" y="325" width="80" height="50" fill={blue} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="205" y1="325" x2="205" y2="375" stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="165" y1="350" x2="245" y2="350" stroke={stroke} strokeWidth={strokeWidth} />
        {/* Baranda de balcón lineal */}
        <line x1="155" y1="380" x2="255" y2="380" stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="165" y1="375" x2="165" y2="385" stroke={stroke} strokeWidth={1.8} />
        <line x1="185" y1="375" x2="185" y2="385" stroke={stroke} strokeWidth={1.8} />
        <line x1="205" y1="375" x2="205" y2="385" stroke={stroke} strokeWidth={1.8} />
        <line x1="225" y1="375" x2="225" y2="385" stroke={stroke} strokeWidth={1.8} />
        <line x1="245" y1="375" x2="245" y2="385" stroke={stroke} strokeWidth={1.8} />

        {/* Puerta principal de madera estilizada */}
        <rect x="180" y="425" width="40" height="75" fill={yellow} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="190" y1="425" x2="190" y2="500" stroke={stroke} strokeWidth={1.5} />
        <line x1="200" y1="425" x2="200" y2="500" stroke={stroke} strokeWidth={1.5} />
        <line x1="210" y1="425" x2="210" y2="500" stroke={stroke} strokeWidth={1.5} />
        <circle cx="213" cy="465" r="2.5" fill={stroke} />

        {/* Ventana inferior derecha */}
        <rect x="230" y="425" width="30" height="45" fill={blue} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="245" y1="425" x2="245" y2="470" stroke={stroke} strokeWidth={1.8} />

        {/* Módulo central cúbico contemporáneo */}
        <rect
          x="270"
          y="355"
          width="150"
          height="145"
          fill={yellow}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Parapeto superior con rayas */}
        <rect
          x="270"
          y="340"
          width="150"
          height="18"
          fill="url(#diagHatch)"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Ventanales panorámicos rectangulares */}
        <rect x="290" y="380" width="110" height="55" fill={blue} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="325" y1="380" x2="325" y2="435" stroke={stroke} strokeWidth={1.8} />
        <line x1="365" y1="380" x2="365" y2="435" stroke={stroke} strokeWidth={1.8} />

        {/* Pérgola moderna de jardín lateral */}
        <rect x="420" y="380" width="85" height="120" fill="#FFFFFF" stroke={stroke} strokeWidth={strokeWidth} />
        {/* Vigas superiores de la pérgola */}
        <line x1="410" y1="375" x2="515" y2="375" stroke={stroke} strokeWidth={3.5} strokeLinecap="round" />
        <line x1="425" y1="375" x2="425" y2="500" stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="495" y1="375" x2="495" y2="500" stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="440" y1="368" x2="440" y2="375" stroke={stroke} strokeWidth={2} />
        <line x1="460" y1="368" x2="460" y2="375" stroke={stroke} strokeWidth={2} />
        <line x1="480" y1="368" x2="480" y2="375" stroke={stroke} strokeWidth={2} />
        <line x1="500" y1="368" x2="500" y2="375" stroke={stroke} strokeWidth={2} />

        {/* Lote / jardín delimitado bajo la pérgola */}
        <rect x="435" y="440" width="45" height="60" fill={green} stroke={stroke} strokeWidth={strokeWidth} />
        <circle cx="458" cy="425" r="14" fill={yellow} stroke={stroke} strokeWidth={strokeWidth} />

        {/* ========================================================
            4. VEGETACIÓN ESTILIZADA Y ÁRBOLES (ESTILO HOTELOOK)
            ======================================================== */}
        {/* Gran árbol redondo a la izquierda (corona amarilla con trazo) */}
        <line x1="75" y1="460" x2="75" y2="540" stroke={stroke} strokeWidth={4} strokeLinecap="round" />
        <circle cx="75" cy="420" r="46" fill={yellow} stroke={stroke} strokeWidth={strokeWidth} />
        <circle cx="75" cy="420" r="28" fill="none" stroke={stroke} strokeWidth={1.8} strokeDasharray="4 4" />

        {/* Árbol medio salmón con ramas lineales */}
        <line x1="110" y1="480" x2="110" y2="550" stroke={stroke} strokeWidth={3} strokeLinecap="round" />
        <circle cx="110" cy="455" r="26" fill={salmon} stroke={stroke} strokeWidth={strokeWidth} />

        {/* Árbol verde exuberante junto al clubhouse */}
        <line x1="535" y1="440" x2="535" y2="550" stroke={stroke} strokeWidth={4} strokeLinecap="round" />
        <circle cx="535" cy="410" r="42" fill={green} stroke={stroke} strokeWidth={strokeWidth} />
        {/* Rayas decorativas en mitad del árbol */}
        <path
          d="M 535 368 A 42 42 0 0 1 577 410 L 535 410 Z"
          fill="url(#diagHatchDense)"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Árbol esbelto azul grisáceo */}
        <line x1="590" y1="460" x2="590" y2="560" stroke={stroke} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx="590" cy="435" r="32" fill={blue} stroke={stroke} strokeWidth={strokeWidth} />

        {/* Pinos geométricos de parcelamiento */}
        <polygon points="635,530 650,470 665,530" fill={green} stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="650" y1="530" x2="650" y2="560" stroke={stroke} strokeWidth={3} strokeLinecap="round" />

        {/* ========================================================
            5. HITOS TOPOGRÁFICOS DE LOTEO Y SUELO
            ======================================================== */}
        {/* Hito / Mojón de Loteo "LOTE 01" */}
        <rect x="335" y="475" width="28" height="35" rx="3" fill="#FFFFFF" stroke={stroke} strokeWidth={strokeWidth} />
        <line x1="340" y1="485" x2="358" y2="485" stroke={stroke} strokeWidth={2} />
        <line x1="340" y1="492" x2="352" y2="492" stroke={stroke} strokeWidth={2} />
        <line x1="340" y1="499" x2="355" y2="499" stroke={stroke} strokeWidth={2} />

        {/* Terreno base frontal (corta en y=580) */}
        <path
          d="M -10 500 Q 180 520 370 505 Q 520 495 700 520 L 700 580 L -10 580 Z"
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
        {/* Franja de suelo con rayas diagonales decorativas */}
        <path
          d="M -10 535 Q 220 545 420 530 Q 560 520 700 545 L 700 580 L -10 580 Z"
          fill="url(#diagHatch)"
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Arbusto frontal en primer plano */}
        <path
          d="M 28 540 Q 40 515 60 525 Q 80 510 95 530 Q 110 540 105 560 L 20 560 Z"
          fill={green}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />

        {/* Poste delimitador de cerca */}
        <line x1="300" y1="500" x2="300" y2="535" stroke={stroke} strokeWidth={3} strokeLinecap="round" />
        <line x1="318" y1="503" x2="318" y2="538" stroke={stroke} strokeWidth={3} strokeLinecap="round" />
        <line x1="295" y1="512" x2="323" y2="515" stroke={stroke} strokeWidth={1.8} />
      </svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
  },
});

export default LoginIllustration;
