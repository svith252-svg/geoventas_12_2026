import type { ResultadoProcesamientoPlano, ManzanaDetectada, LoteDetectado } from '../types/index.ts';

export function combinarPlanos(resultados: ResultadoProcesamientoPlano[]): ResultadoProcesamientoPlano {
  if (!resultados.length) throw new Error('No hay planos procesados.');
  const primero = resultados[0];
  if (resultados.length > 1) {
    if (resultados.some(r => r.requiereConfirmacionEscala)) throw new Error('Confirme la escala de los CAD sin unidades en importaciones separadas.');
    if (resultados.some(r => r.requiereSeleccionCapas)) throw new Error('Confirme las capas de los CAD en importaciones separadas.');
    if (resultados.some(r => r.sistemaCoordenadas !== primero.sistemaCoordenadas))
      throw new Error('Los planos usan sistemas de coordenadas distintos. Importe cada sistema por separado.');
    if (resultados.some(r => r.unidadDibujo.includes('Referencia') || r.sistemaCoordenadas.includes('sin definir')))
      throw new Error('Los planos de referencia y los CAD sin zona definida deben importarse por separado.');
  }

  const lotesBrutos = resultados.flatMap(r => {
    const listado = ((r.lotes || (r as any).Lotes || []) as LoteDetectado[]);
    const archId = r.archivoId || (r as any).ArchivoId;
    return listado.map(l => ({
      ...l,
      numero: ((l.numero || (l as any).Numero || '') as string).trim(),
      manzanaNombre: (((l.manzanaNombre || (l as any).ManzanaNombre || '') as string).trim()) || 'Sin manzana',
      areaM2: Number(l.areaM2 ?? (l as any).AreaM2 ?? 0),
      archivoId: l.archivoId || (l as any).ArchivoId || archId
    }));
  });

  const lotes: LoteDetectado[] = [];
  const advertenciasNuevas: string[] = [];
  const clavesOcupadas = new Set<string>();
  const archivoPorClave = new Map<string, string>();

  for (const loteOriginal of lotesBrutos) {
    const lote = { ...loteOriginal };
    const mzNombre = (lote.manzanaNombre || '').trim() || 'Sin manzana';
    const mzNormalizada = mzNombre.toUpperCase();
    const esSinManzana = mzNormalizada === 'SIN MANZANA' || mzNormalizada === '' || mzNormalizada === 'SIN_MANZANA';
    const numeroInicial = lote.numero || '1';
    lote.numero = numeroInicial;
    const claveInicial = JSON.stringify([mzNormalizada, numeroInicial.toUpperCase()]);

    if (clavesOcupadas.has(claveInicial)) {
      // Si son archivos distintos y es una manzana real, es una colisión de lote entre archivos que no se deben mezclar
      if (resultados.length > 1 && !esSinManzana) {
        const archivoPrevio = archivoPorClave.get(claveInicial);
        if (archivoPrevio && lote.archivoId && archivoPrevio !== lote.archivoId) {
          throw new Error(`Lote duplicado: ${lote.manzanaNombre}, ${lote.numero}. Revise sus identificadores o importe los archivos por separado.`);
        }
      }

      // Si es dentro del mismo archivo o en lotes sin manzana asignada, desambiguar con sufijo para permitir la revisión
      let indiceSufijo = 2;
      let numeroCandidato = `${numeroInicial}-${indiceSufijo}`;
      let claveCandidata = JSON.stringify([mzNormalizada, numeroCandidato.toUpperCase()]);
      while (clavesOcupadas.has(claveCandidata)) {
        indiceSufijo++;
        numeroCandidato = `${numeroInicial}-${indiceSufijo}`;
        claveCandidata = JSON.stringify([mzNormalizada, numeroCandidato.toUpperCase()]);
      }

      advertenciasNuevas.push(
        `Lote repetido '${numeroInicial}' en '${mzNombre}'. Se renombró temporalmente como '${numeroCandidato}' para que pueda revisarlo.`
      );
      lote.numero = numeroCandidato;
      clavesOcupadas.add(claveCandidata);
      if (lote.archivoId) archivoPorClave.set(claveCandidata, lote.archivoId);
    } else {
      clavesOcupadas.add(claveInicial);
      if (lote.archivoId) archivoPorClave.set(claveInicial, lote.archivoId);
    }

    lotes.push(lote);
  }

  const manzanas = new Map<string, ManzanaDetectada>();
  for (const resultado of resultados) {
    const listaManzanas = ((resultado.manzanas || (resultado as any).Manzanas || []) as ManzanaDetectada[]);
    for (const mz of listaManzanas) {
      const nombreLimpio = ((mz.nombre || (mz as any).Nombre || '') as string).trim();
      if (!nombreLimpio) continue;
      const key = nombreLimpio.toUpperCase();
      const previa = manzanas.get(key);
      const vertices = mz.vertices || (mz as any).Vertices || [];
      if (previa?.vertices?.length && vertices.length && JSON.stringify(previa.vertices) !== JSON.stringify(vertices))
        throw new Error(`Los archivos contienen límites diferentes para ${nombreLimpio}. Importe cada plano por separado.`);
      if (!previa || (!previa.vertices?.length && vertices.length)) {
        manzanas.set(key, { ...mz, nombre: nombreLimpio, vertices });
      }
    }
  }

  if (lotes.some(l => (l.manzanaNombre || '').trim().toUpperCase() === 'SIN MANZANA') && !manzanas.has('SIN MANZANA')) {
    manzanas.set('SIN MANZANA', {
      nombre: 'Sin manzana',
      totalLotes: 0,
      areaM2: 0,
      perimetroM: 0,
      centroideX: 0,
      centroideY: 0,
      vertices: []
    });
  }

  const bloques = [...manzanas.values()].map(m => {
    const parcelas = lotes.filter(l => l.manzanaNombre.trim().toUpperCase() === m.nombre.trim().toUpperCase());
    return { ...m, totalLotes: parcelas.length, areaM2: m.vertices?.length ? m.areaM2 : parcelas.reduce((s, l) => s + l.areaM2, 0) };
  });

  return {
    ...primero,
    lotes,
    manzanas: bloques,
    capasDisponibles: [...new Set(resultados.flatMap(r => r.capasDisponibles || (r as any).CapasDisponibles || []))],
    vias: resultados.flatMap(r => r.vias || (r as any).Vias || []),
    totalManzanas: bloques.length,
    totalLotes: lotes.length,
    totalTextos: resultados.reduce((s, r) => s + (r.totalTextos ?? (r as any).TotalTextos ?? 0), 0),
    elementosDescartados: resultados.reduce((s, r) => s + (r.elementosDescartados ?? (r as any).ElementosDescartados ?? 0), 0),
    areaTotalM2: lotes.reduce((s, l) => s + l.areaM2, 0),
    advertencias: [...new Set([...resultados.flatMap(r => r.advertencias || (r as any).Advertencias || []), ...advertenciasNuevas])]
  };
}

