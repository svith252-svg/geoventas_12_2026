const PRINT_MEDIA_STYLES = `
  @page {
    margin: 12mm;
  }

  @media print {
    *, *::before, *::after {
      color: #000 !important;
      background-color: #fff !important;
      background-image: none !important;
      box-shadow: none !important;
      text-shadow: none !important;
      -webkit-print-color-adjust: economy !important;
      print-color-adjust: economy !important;
    }

    body {
      color: #000 !important;
      background: #fff !important;
    }

    table {
      border-collapse: collapse !important;
    }

    thead {
      display: table-header-group;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    th,
    td {
      color: #000 !important;
      background: #fff !important;
      border-color: #555 !important;
    }

    button,
    .no-print {
      display: none !important;
    }
  }
`;

const ISOLATED_PRINT_STYLES = `
  ${PRINT_MEDIA_STYLES}

  @media print {
    html[data-app-printing="true"] body {
      margin: 0 !important;
      padding: 0 !important;
    }

    html[data-app-printing="true"] body * {
      visibility: hidden !important;
      overflow: visible !important;
      max-height: none !important;
      height: auto !important;
      min-height: 0 !important;
      transform: none !important;
    }

    html[data-app-printing="true"] [data-app-print-target],
    html[data-app-printing="true"] [data-app-print-target] * {
      visibility: visible !important;
    }

    html[data-app-printing="true"] [data-app-print-target] {
      position: fixed !important;
      inset: 0 auto auto 0 !important;
      width: 100% !important;
      max-width: none !important;
      margin: 0 !important;
      overflow: visible !important;
      background: #fff !important;
    }

    html[data-app-printing="true"] [id^="print-hide-"],
    html[data-app-printing="true"] [id^="print-hide-"] * {
      display: none !important;
    }

    html[data-app-printing="true"] [role="button"] {
      display: none !important;
    }
  }
`;

export const PRINT_STYLES = PRINT_MEDIA_STYLES;

export function printElementById(elementId: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('La impresión solo está disponible en un navegador.');
  }

  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('No se encontró el área que se debe imprimir.');
  }

  const style = document.createElement('style');
  style.setAttribute('data-app-print-styles', 'true');
  style.textContent = ISOLATED_PRINT_STYLES;
  document.head.appendChild(style);
  document.documentElement.setAttribute('data-app-printing', 'true');
  element.setAttribute('data-app-print-target', 'true');

  const cleanup = () => {
    document.documentElement.removeAttribute('data-app-printing');
    element.removeAttribute('data-app-print-target');
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);

  try {
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
