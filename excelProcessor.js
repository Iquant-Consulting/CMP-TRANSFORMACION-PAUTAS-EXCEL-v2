const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

// 🆕 Función para extraer el valor real de una celda
function obtenerValorCelda(celda) {
  const valor = celda.value;
  
  // Si es null o undefined
  if (valor === null || valor === undefined) {
    return '';
  }
  
  // Si es un número, string simple o booleano
  if (typeof valor === 'number' || typeof valor === 'string' || typeof valor === 'boolean') {
    return valor.toString();
  }
  
  // Si es una fecha
  if (valor instanceof Date) {
    // Formatear fecha como DD/MM/YYYY
    const dia = String(valor.getDate()).padStart(2, '0');
    const mes = String(valor.getMonth() + 1).padStart(2, '0');
    const anio = valor.getFullYear();
    return `${dia}/${mes}/${anio}`;
  }
  
  // Si es un objeto (fórmula, rich text, hyperlink, etc.)
  if (typeof valor === 'object') {
    // 🔥 PRIORIDAD 1: Si la celda tiene un resultado calculado directamente
    if (celda.result !== undefined && celda.result !== null) {
      return String(celda.result);
    }
    
    // 🔥 PRIORIDAD 2: Si tiene la propiedad 'result' en el valor (fórmula)
    if (valor.result !== undefined && valor.result !== null) {
      return String(valor.result);
    }
    
    // 🔥 PRIORIDAD 3: Si tiene 'richText' (texto enriquecido)
    if (valor.richText && Array.isArray(valor.richText)) {
      return valor.richText.map(t => t.text || '').join('');
    }
    
    // 🔥 PRIORIDAD 4: Si tiene 'text' (hipervínculo o texto plano)
    if (valor.text !== undefined && valor.text !== null) {
      return String(valor.text);
    }
    
    // 🔥 PRIORIDAD 5: Si tiene 'hyperlink'
    if (valor.hyperlink) {
      return valor.text || valor.hyperlink || '';
    }
    
    // 🔥 PRIORIDAD 6: Si es fórmula compartida
    if (valor.sharedFormula !== undefined) {
      return celda.result?.toString() || '';
    }
    
    // 🔥 PRIORIDAD 7: Si es una fórmula con formula property
    if (valor.formula !== undefined) {
      return celda.result?.toString() || '';
    }
    
    // 🔥 PRIORIDAD 8: Para errores de Excel
    if (valor.error) {
      return `ERROR: ${valor.error}`;
    }
  }
  
  // 🔥 ÚLTIMO RECURSO: Si llegamos aquí y sigue siendo objeto, debuguear
  if (typeof valor === 'object') {
    console.warn('⚠️ Valor de celda no manejado:', JSON.stringify(valor, null, 2));
    // Intentar extraer cualquier propiedad que parezca un valor
    if (valor.v !== undefined) return String(valor.v);
    if (valor.w !== undefined) return String(valor.w);
    return '';
  }
  
  // Por defecto, intentar convertir a string
  return String(valor);
}

//🆕 Función para limpiar valor CSV (reemplaza ; por , y quita saltos de línea)
function limpiarValorParaCSV(valor) {
  return valor
    .replace(/\r?\n|\r/g, ' ')  // Quitar saltos de línea
    .replace(/;/g, ',');          // Reemplazar ; por ,
}

// 🆕 Función para resumir errores agrupando filas por mensaje (sin importar el orden en el array)
function resumirErrores(errores) {
  if (errores.length === 0) return [];

  const reFila = /^Fila (\d+): (.+)$/;
  const sinFila = [];        // errores sin número de fila (ej: B2)
  const porMensaje = {};     // { mensaje: [fila1, fila2, ...] }
  const ordenMensajes = [];  // para mantener el orden de aparición

  for (const error of errores) {
    const match = error.match(reFila);
    if (!match) {
      sinFila.push(error);
      continue;
    }
    const fila = parseInt(match[1]);
    const mensaje = match[2];

    if (!porMensaje[mensaje]) {
      porMensaje[mensaje] = [];
      ordenMensajes.push(mensaje);
    }
    porMensaje[mensaje].push(fila);
  }

  // Para cada mensaje, calcular rangos de filas consecutivas
  const resultado = [...sinFila];

  for (const mensaje of ordenMensajes) {
    const filas = [...new Set(porMensaje[mensaje])].sort((a, b) => a - b);
    const rangos = [];
    let inicio = filas[0], fin = filas[0];

    for (let i = 1; i < filas.length; i++) {
      if (filas[i] === fin + 1) {
        fin = filas[i];
      } else {
        rangos.push(inicio === fin ? `Fila ${inicio}` : `Filas ${inicio}-${fin}`);
        inicio = filas[i];
        fin = filas[i];
      }
    }
    rangos.push(inicio === fin ? `Fila ${inicio}` : `Filas ${inicio}-${fin}`);

    resultado.push(`${rangos.join(', ')}: ${mensaje}`);
  }

  return resultado;
}



async function procesarArchivoExcel(nombreArchivo, origenCarpeta, destinoCarpeta) {
  const nombreBase = nombreArchivo.replace('.xlsx', '');
  const origen = path.join(origenCarpeta, nombreArchivo);
  const resultado = { archivo: nombreArchivo, exito: false, error: null };

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(origen);
    const hoja = workbook.worksheets[0];

    // Validar que B24 = 1
    const valorB24 = hoja.getCell('B24').value;
    if (valorB24 !== 1) {
      resultado.error = `B24 no es igual a 1. Valor encontrado: ${valorB24}`;
      return resultado;
    }

    // Obtener B2 (sin espacios) usando la función mejorada
    const B2 = obtenerValorCelda(hoja.getCell('B2')).replace(/\s+/g, '');

    const errores = [];

    // Validar que B2 no esté vacío
    if (B2 === '') {
      errores.push(`B2 (Título Formulario) está vacío.`);
    }

    const csvContent = [];
    
    // Leer desde fila 24 hasta que B deje de ser numérico
    let filaActual = 24;

    while (true) {
      const celdaB = hoja.getCell(`B${filaActual}`);
      const valorB = celdaB.value;
      
      // Si es null, undefined o no es numérico, salir del bucle
      if (valorB === null || valorB === undefined) {
        break;
      }
      
      // Obtener valor real de B (puede ser fórmula)
      const valorBReal = obtenerValorCelda(celdaB);
      if (valorBReal === '' || isNaN(Number(valorBReal))) {
        break;
      }

      // 🆕 Extraer valores y limpiarlos para CSV
      const B = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`B${filaActual}`)));
      const C = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`C${filaActual}`)));
      const D = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`D${filaActual}`)));
      const E = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`E${filaActual}`)));
      const H = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`H${filaActual}`)));
      const I = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`I${filaActual}`)));

      // Acumular errores de campos vacíos por fila
      if (C === '') errores.push(`Fila ${filaActual}: columna C (Objeto Técnico) está vacía.`);
      if (D === '') errores.push(`Fila ${filaActual}: columna D (Componente) está vacía.`);
      if (E === '') errores.push(`Fila ${filaActual}: columna E (Actividad Mtto) está vacía.`);
      if (H === '') errores.push(`Fila ${filaActual}: columna H (Límite Aceptable) está vacío.`);

      // Agregar línea al CSV: B2;B(fila);C(fila);D(fila);E(fila);H(fila);I(fila)
      csvContent.push(`${B2};${B};${C};${D};${E};${H};${I}`);

      filaActual++;
    }

    // Si hay errores acumulados, reportarlos todos juntos (agrupando filas consecutivas)
    if (errores.length > 0) {
      resultado.error = resumirErrores(errores).join(' | ');
      return resultado;
    }

    // Generar nombre archivo CSV con fecha y hora
    const ahora = new Date();
    const timestamp = `${ahora.getFullYear()}${String(ahora.getMonth() + 1).padStart(2, '0')}${String(ahora.getDate()).padStart(2, '0')}_${String(ahora.getHours()).padStart(2, '0')}${String(ahora.getMinutes()).padStart(2, '0')}${String(ahora.getSeconds()).padStart(2, '0')}`;
    const nombreCSV = `${timestamp}.csv`;

    // Guardar CSV
    fs.writeFileSync(path.join(destinoCarpeta, nombreCSV), csvContent.join('\n'));

    resultado.exito = true;
    return resultado;
  } catch (err) {
    resultado.error = err.message || 'Error desconocido al procesar el archivo';
    return resultado;
  }
}


// Función original modificada - SOLO retorna datos, no guarda CSV
// async function procesarArchivoExcelParaCSV(nombreArchivo, origenCarpeta) {
//   const origen = path.join(origenCarpeta, nombreArchivo);

//   const workbook = new ExcelJS.Workbook();
//   await workbook.xlsx.readFile(origen);
//   const hoja = workbook.worksheets[0];

//   // Validar que B24 = 1
//   const valorB24 = hoja.getCell('B24').value;
//   if (valorB24 != 1) {
//     throw new Error(`B24 no es igual a 1. Valor encontrado: ${valorB24}`);
//   }

//   // Obtener B2 (sin espacios) usando la función mejorada
//   const B2 = obtenerValorCelda(hoja.getCell('B2')).replace(/\s+/g, '');

//   const datosCSV = [];
  
//   // Leer desde fila 24 hasta que B deje de ser numérico
//   let filaActual = 24;
//   while (true) {
//     const celdaB = hoja.getCell(`B${filaActual}`);
//     const valorB = celdaB.value;
    
//     // Si es null, undefined o no es numérico, salir del bucle
//     if (valorB === null || valorB === undefined) {
//       break;
//     }
    
//     // Obtener valor real de B (puede ser fórmula)
//     const valorBReal = obtenerValorCelda(celdaB);
//     if (valorBReal === '' || isNaN(Number(valorBReal))) {
//       break;
//     }

//     // 🆕 Extraer valores y limpiarlos para CSV
//     const B = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`B${filaActual}`)));
//     const C = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`C${filaActual}`)));
//     const D = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`D${filaActual}`)));
//     const E = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`E${filaActual}`)));
//     const H = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`H${filaActual}`)));
//     const I = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`I${filaActual}`)));

//     // Agregar línea: B2;B(fila);C(fila);D(fila);E(fila);H(fila);I(fila)
//     datosCSV.push(`${B2};${B};${C};${D};${E};${H};${I}`);

//     filaActual++;
//   }

//   return datosCSV; // Retorna array de líneas, NO guarda archivo
// }


async function procesarArchivoExcelParaCSV(nombreArchivo, origenCarpeta) {
  const origen = path.join(origenCarpeta, nombreArchivo);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(origen);
  const hoja = workbook.worksheets[0];

  // Validar que B24 = 1
  const valorB24 = hoja.getCell('B24').value;
  if (valorB24 != 1) {
    throw new Error(`B24 no es igual a 1. Valor encontrado: ${valorB24}`);
  }

  // Obtener B2 (sin espacios) usando la función mejorada
  const B2 = obtenerValorCelda(hoja.getCell('B2')).replace(/\s+/g, '');

  const errores = [];

  // Validar que B2 no esté vacío
  if (B2 === '') {
    errores.push(`B2 (Título Formulario) está vacío.`);
  }

  const datosCSV = [];
  
  // Leer desde fila 24 hasta que B deje de ser numérico
  let filaActual = 24;
  while (true) {
    const celdaB = hoja.getCell(`B${filaActual}`);
    const valorB = celdaB.value;
    
    // Si es null, undefined o no es numérico, salir del bucle
    if (valorB === null || valorB === undefined) {
      break;
    }
    
    // Obtener valor real de B (puede ser fórmula)
    const valorBReal = obtenerValorCelda(celdaB);
    if (valorBReal === '' || isNaN(Number(valorBReal))) {
      break;
    }

    // 🆕 Extraer valores y limpiarlos para CSV
    const B = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`B${filaActual}`)));
    const C = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`C${filaActual}`)));
    const D = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`D${filaActual}`)));
    const E = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`E${filaActual}`)));
    const H = limpiarValorParaCSV(obtenerValorCelda(hoja.getCell(`H${filaActual}`)));

    // Acumular errores de campos vacíos por fila
    if (C === '') errores.push(`Fila ${filaActual}: columna C (Objeto Técnico) está vacía.`);
    if (D === '') errores.push(`Fila ${filaActual}: columna D (Componente) está vacía.`);
    if (E === '') errores.push(`Fila ${filaActual}: columna E (Actividad Mtto) está vacía.`);
    if (H === '') errores.push(`Fila ${filaActual}: columna H (Límite Aceptable) está vacío.`);

    // Validar columna I: no puede tener fórmula, debe ser numérico
    const celdaI = hoja.getCell(`I${filaActual}`);
    const valorRawI = celdaI.value;

    const tieneFormula = (
      valorRawI !== null &&
      typeof valorRawI === 'object' &&
      (valorRawI.formula !== undefined || valorRawI.sharedFormula !== undefined)
    );

    if (tieneFormula) {
      errores.push(
        `Fila ${filaActual}: columna I (Tiempo min) contiene fórmula ` +
        `"${valorRawI.formula || valorRawI.sharedFormula}". Debe ser un número ingresado directamente en la celda.`
      );
    } else {
      const I = limpiarValorParaCSV(obtenerValorCelda(celdaI));
      const valorNumI = Number(I);

      if (I === '' || isNaN(valorNumI)) {
        errores.push(
          `Fila ${filaActual}: columna I (Tiempo min) debe ser número. ` +
          `Valor encontrado: "${I}"`
        );
      } else {
        // Redondear a 2 decimales
        const valorIRedondeado = valorNumI.toFixed(2);
        // Agregar línea: B2;B(fila);C(fila);D(fila);E(fila);H(fila);I(fila)
        datosCSV.push(`${B2};${B};${C};${D};${E};${H};${valorIRedondeado}`);
      }
    }

    filaActual++;
  }

  // Si hay errores acumulados, reportarlos todos juntos (agrupando filas consecutivas)
  if (errores.length > 0) {
    throw new Error(resumirErrores(errores).join(' | '));
  }

  return datosCSV; // Retorna array de líneas, NO guarda archivo
}



module.exports = { procesarArchivoExcel, procesarArchivoExcelParaCSV };