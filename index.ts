// Proteccion global ante mutaciones externas del DOM (Google Translate, extensiones de traduccion)
// Evita caidas de React al reconciliar nodos cuando el navegador modifica el arbol de elementos
if (typeof window !== 'undefined' && typeof Node !== 'undefined' && Node.prototype) {
  try {
    const originalInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function <T extends Node>(nuevoNodo: T, nodoReferencia: Node | null): T {
      if (nodoReferencia && nodoReferencia.parentNode !== this) {
        if (nodoReferencia.parentNode) {
          return nodoReferencia.parentNode.insertBefore(nuevoNodo, nodoReferencia);
        }
        return this.appendChild(nuevoNodo);
      }
      return originalInsertBefore.call(this, nuevoNodo, nodoReferencia) as T;
    };

    const originalRemoveChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function <T extends Node>(nodoHijo: T): T {
      if (nodoHijo && nodoHijo.parentNode !== this) {
        if (nodoHijo.parentNode) {
          return nodoHijo.parentNode.removeChild(nodoHijo);
        }
        return nodoHijo;
      }
      return originalRemoveChild.call(this, nodoHijo) as T;
    };
  } catch (_errorCapturado) {
    // Entornos sin soporte de prototipo DOM se mantienen sin cambios
  }
}

import { registerRootComponent } from 'expo';
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// Asegura la inicializacion correcta tanto en web como en movil
registerRootComponent(App);

