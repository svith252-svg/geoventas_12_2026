import fs from 'fs';
import path from 'path';

const carpetas = ['screens', 'components', 'constants', 'services'];
const extensiones = ['.tsx', '.ts', '.css'];

const patronColor = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsl\([^)]+\)|['"`](white|black|red|green|blue|gray|grey)['"`])/g;

// Exclusiones permitidas: Colors.ts, themeService.ts, comprobador de contraste y archivos generados
const archivosExcluidos = [
  'Colors.ts',
  'themeService.ts',
  'comprobar-contraste.mjs',
  'auditar-colores.mjs',
];

const resultados = {};
let totalOcurrencias = 0;

function escanearDirectorio(dir) {
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      escanearDirectorio(fullPath);
    } else if (item.isFile()) {
      const ext = path.extname(item.name);
      if (extensiones.includes(ext) && !archivosExcluidos.includes(item.name)) {
        const contenido = fs.readFileSync(fullPath, 'utf8');
        const lineas = contenido.split('\n');
        const matchesArchivo = [];

        lineas.forEach((linea, index) => {
          // Ignorar comentarios puros
          const trim = linea.trim();
          if (trim.startsWith('//') || trim.startsWith('/*') || trim.startsWith('*')) return;
          
          let m;
          while ((m = patronColor.exec(linea)) !== null) {
            matchesArchivo.push({
              linea: index + 1,
              match: m[0],
              contenido: trim,
            });
            totalOcurrencias++;
          }
        });

        if (matchesArchivo.length > 0) {
          resultados[fullPath] = matchesArchivo;
        }
      }
    }
  }
}

for (const carp of carpetas) {
  if (fs.existsSync(carp)) {
    escanearDirectorio(carp);
  }
}

console.log(`TOTAL DE ARCHIVOS CON COLORES SUELTOS: ${Object.keys(resultados).length}`);
console.log(`TOTAL DE OCURRENCIAS DETECTADAS: ${totalOcurrencias}`);

const filtro = process.argv[2];
if (filtro) {
  for (const [archivo, matches] of Object.entries(resultados)) {
    if (archivo.toLowerCase().includes(filtro.toLowerCase())) {
      console.log(`\n=== ${archivo} (${matches.length}) ===`);
      matches.forEach((m) => console.log(`  L${m.linea}: ${m.match}  ->  ${m.contenido}`));
    }
  }
} else {
  for (const [archivo, matches] of Object.entries(resultados)) {
    console.log(`- ${archivo}: ${matches.length} ocurrencias`);
  }
}

fs.writeFileSync('scripts/auditoria-reporte.json', JSON.stringify(resultados, null, 2), 'utf8');
