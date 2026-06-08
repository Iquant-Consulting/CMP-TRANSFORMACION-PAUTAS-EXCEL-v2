// const { app, BrowserWindow, ipcMain, dialog } = require('electron');
// const path = require('path');
// const fs = require('fs');
// const AdmZip = require('adm-zip');
// const { procesarArchivoExcel } = require('./excelProcessor');

// let mainWindow;
// let origenCarpeta = '';
// let destinoCarpeta = '';
// let procesoActual = [];

// const carpetaHistorico = path.join(__dirname, 'historico');
// if (!fs.existsSync(carpetaHistorico)) fs.mkdirSync(carpetaHistorico, { recursive: true });

// function createWindow() {
//   mainWindow = new BrowserWindow({
//     width: 1000,
//     height: 700,
//     icon: path.join(__dirname, 'assets', 'icono.ico'),
//     webPreferences: {
//       preload: path.resolve(__dirname, 'preload.js'),
//       contextIsolation: true,
//       nodeIntegration: false
//     },
//   });

//   mainWindow.loadFile('index.html');
// }

// ipcMain.on('seleccionar-carpeta', async (event) => {
//   const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
//   if (!result.canceled && result.filePaths.length > 0) {
//     origenCarpeta = result.filePaths[0];
//     const archivos = fs.readdirSync(origenCarpeta).filter(f => f.endsWith('.xlsx'));
//     event.sender.send('archivos-encontrados', archivos);
//   }
// });

// ipcMain.on('seleccionar-destino', async (event) => {
//   const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
//   if (!result.canceled && result.filePaths.length > 0) {
//     destinoCarpeta = result.filePaths[0];
//     event.sender.send('ruta-destino', destinoCarpeta);
//   }
// });

// ipcMain.on('bajar-archivo', (event, nombreArchivo) => {
//   if (!origenCarpeta || !destinoCarpeta) return;
//   const origen = path.join(origenCarpeta, nombreArchivo);
//   const carpetaExceles = path.join(destinoCarpeta, 'Exceles');
//   const destino = path.join(carpetaExceles, nombreArchivo);
//   if (!fs.existsSync(carpetaExceles)) fs.mkdirSync(carpetaExceles, { recursive: true });
//   fs.copyFileSync(origen, destino);
// });

// ipcMain.on('procesar-archivo', async (event, nombreArchivo) => {
//   try {
//     const resultado = await procesarArchivoExcel(nombreArchivo, origenCarpeta, destinoCarpeta);
//     procesoActual.push(resultado);
    
//     // 🆕 Si hay error, copiar archivo a carpeta errors
//     if (!resultado.exito) {
//       copiarArchivoAErrors(nombreArchivo);
//     }
    
//     // Enviar resultado completo incluyendo el mensaje de error
//     event.sender.send('archivo-procesado', resultado);
//   } catch (err) {
//     console.error('Error al procesar archivo:', nombreArchivo, err);
//     const resultadoError = { 
//       archivo: nombreArchivo, 
//       exito: false, 
//       error: err.message || 'Error desconocido al procesar el archivo'
//     };
//     procesoActual.push(resultadoError);
    
//     // 🆕 Copiar archivo con error a carpeta errors
//     copiarArchivoAErrors(nombreArchivo);
    
//     event.sender.send('archivo-procesado', resultadoError);
//   }
// });

// // 🆕 Función para copiar archivos con error
// function copiarArchivoAErrors(nombreArchivo) {
//   if (!origenCarpeta || !destinoCarpeta) return;
  
//   try {
//     const origen = path.join(origenCarpeta, nombreArchivo);
//     const carpetaErrors = path.join(destinoCarpeta, 'errors');
    
//     // Crear carpeta errors si no existe
//     if (!fs.existsSync(carpetaErrors)) {
//       fs.mkdirSync(carpetaErrors, { recursive: true });
//     }
    
//     const destino = path.join(carpetaErrors, nombreArchivo);
//     fs.copyFileSync(origen, destino);
//     console.log(`Archivo con error copiado a: ${destino}`);
//   } catch (err) {
//     console.error('Error al copiar archivo a carpeta errors:', err);
//   }
// }

// ipcMain.on('eliminar-archivo', (event, nombreArchivo) => {
//   const nombreBase = nombreArchivo.replace('.xlsx', '');
//   const rutaExcel = path.join(destinoCarpeta, 'Exceles', nombreArchivo);
//   const rutaJson = path.join(destinoCarpeta, 'Json', `${nombreBase}.json`);
//   const rutaXml = path.join(destinoCarpeta, 'xml', nombreBase);

//   if (fs.existsSync(rutaExcel)) fs.unlinkSync(rutaExcel);
//   if (fs.existsSync(rutaJson)) fs.unlinkSync(rutaJson);
//   if (fs.existsSync(rutaXml)) fs.rmSync(rutaXml, { recursive: true, force: true });

//   event.sender.send('archivo-eliminado', nombreArchivo);
// });

// ipcMain.on('agrupar-en-zip', (event, cantidad) => {
//   try {
//     const carpetaXml = path.join(destinoCarpeta, 'xml');
//     const carpetaZip = path.join(destinoCarpeta, 'agrupados en zip');
//     if (!fs.existsSync(carpetaZip)) fs.mkdirSync(carpetaZip, { recursive: true });

//     const subcarpetas = fs.readdirSync(carpetaXml).filter(nombre =>
//       fs.statSync(path.join(carpetaXml, nombre)).isDirectory()
//     );

//     let grupo = [], grupoIndex = 1;

//     for (let i = 0; i < subcarpetas.length; i++) {
//       grupo.push(subcarpetas[i]);

//       if (grupo.length === cantidad || i === subcarpetas.length - 1) {
//         const zip = new AdmZip();
//         grupo.forEach(nombre => {
//           const carpetaCompleta = path.join(carpetaXml, nombre);
//           zip.addLocalFolder(carpetaCompleta, nombre);
//         });

//         const nombreZip = `grupo_${grupoIndex}.zip`;
//         zip.writeZip(path.join(carpetaZip, nombreZip));

//         grupo = [];
//         grupoIndex++;
//       }
//     }

//     // Guardar histórico en carpeta del proyecto
//     const now = new Date();
//     const timestamp = now.toISOString().replace(/[:.]/g, '-');
//     const rutaJson = path.join(carpetaHistorico, `${timestamp}.json`);
//     fs.writeFileSync(rutaJson, JSON.stringify({
//       fecha: now.toISOString(),
//       archivos: procesoActual
//     }, null, 2));

//     // Generar Excel
//     const ExcelJS = require('exceljs');
//     const rutaExcel = rutaJson.replace('.json', '.xlsx');
//     const wb = new ExcelJS.Workbook();
//     const ws = wb.addWorksheet('Histórico');

//     ws.addRow(['Archivo', 'Estatus']);
//     procesoActual.forEach(p => {
//       ws.addRow([p.archivo, p.exito ? 'Procesado' : 'Error']);
//     });

//     wb.xlsx.writeFile(rutaExcel);

//     procesoActual = [];
//   } catch (err) {
//     console.error('Error al agrupar en ZIP y generar histórico:', err);
//   }
// });

// ipcMain.on('listar-historicos', (event) => {
//   try {
//     if (!fs.existsSync(carpetaHistorico)) return;

//     const archivos = fs.readdirSync(carpetaHistorico)
//       .filter(f => f.endsWith('.json'))
//       .map(f => ({
//         nombre: f,
//         ruta: path.join(carpetaHistorico, f)
//       }));

//     event.sender.send('historicos-disponibles', archivos);
//   } catch (err) {
//     console.error('Error al listar históricos:', err);
//   }
// });

// ipcMain.on('descargar-historico-excel', (event, nombreArchivo) => {
//   const ruta = path.join(carpetaHistorico, nombreArchivo.replace('.json', '.xlsx'));
//   require('electron').shell.openPath(ruta);
// });

// ipcMain.on('procesar-multiples-archivos', async (event, nombresArchivos) => {
//   try {
//     const todosLosDatos = [];
    
//     for (const nombreArchivo of nombresArchivos) {
//       try {
//         const datosArchivo = await extraerDatosParaCSV(nombreArchivo, origenCarpeta);
//         if (datosArchivo.length > 0) {
//           todosLosDatos.push(...datosArchivo);
//         }
        
//         const resultadoExito = { archivo: nombreArchivo, exito: true };
//         event.sender.send('archivo-procesado', resultadoExito);
//         procesoActual.push(resultadoExito);
        
//       } catch (err) {
//         console.error('Error al procesar archivo:', nombreArchivo, err);
//         const resultadoError = { archivo: nombreArchivo, exito: false, error: err.message };
//         event.sender.send('archivo-procesado', resultadoError);
//         procesoActual.push(resultadoError);
        
//         // 🆕 Copiar archivo con error a carpeta errors
//         copiarArchivoAErrors(nombreArchivo);
//       }
//     }
    
//     // Generar UN solo archivo CSV con todos los datos
//     if (todosLosDatos.length > 0) {
//       const ahora = new Date();
//       const timestamp = `${ahora.getFullYear()}${String(ahora.getMonth() + 1).padStart(2, '0')}${String(ahora.getDate()).padStart(2, '0')}_${String(ahora.getHours()).padStart(2, '0')}${String(ahora.getMinutes()).padStart(2, '0')}${String(ahora.getSeconds()).padStart(2, '0')}`;
//       const nombreCSV = `datos_consolidados_${timestamp}.csv`;
      
//       fs.writeFileSync(path.join(destinoCarpeta, nombreCSV), todosLosDatos.join('\n'));
      
//       event.sender.send('csv-generado', { archivo: nombreCSV, totalFilas: todosLosDatos.length });
//     }
    
//   } catch (err) {
//     console.error('Error al procesar múltiples archivos:', err);
//     event.sender.send('error-procesamiento', err.message);
//   }
// });

// async function extraerDatosParaCSV(nombreArchivo, origenCarpeta) {
//   const { procesarArchivoExcelParaCSV } = require('./excelProcessor');
//   return await procesarArchivoExcelParaCSV(nombreArchivo, origenCarpeta);
// }

// app.whenReady().then(() => createWindow());
// app.on('window-all-closed', () => {
//   if (process.platform !== 'darwin') app.quit();
// });


const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const { procesarArchivoExcel } = require('./excelProcessor');

let mainWindow;
let origenCarpeta = '';
let destinoCarpeta = '';
let procesoActual = [];

/**
 * Devuelve una ruta a recursos (solo lectura) tanto en DEV como empaquetado.
 * - En DEV: __dirname
 * - Empaquetado: process.resourcesPath
 *
 * OJO: Tus assets/historico están declarados en extraResources en package.json,
 * por lo que en empaquetado quedan en process.resourcesPath/<carpeta>.
 */
function getResourcePath(relative) {
  if (app.isPackaged) return path.join(process.resourcesPath, relative);
  return path.join(__dirname, relative);
}

/**
 * Ruta escribible para datos generados por la app.
 * Esto evita escribir dentro de app.asar.
 */
function getWritableDir(relative) {
  const base = app.getPath('userData'); // %AppData%/TuApp en Windows
  const dir = path.join(base, relative);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// ✅ HISTÓRICO: debe ser escribible
const carpetaHistorico = getWritableDir('historico');

function createWindow() {
  const iconPath = app.isPackaged
    ? path.join(getResourcePath('assets'), 'icono.ico')
    : path.join(__dirname, 'assets', 'icono.ico');

  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    icon: iconPath,
    webPreferences: {
      preload: app.isPackaged
        ? path.join(process.resourcesPath, 'app.asar', 'preload.js') // fallback por si cambia empaquetado
        : path.resolve(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
  });

  // ✅ index.html en empaquetado vive dentro del asar normalmente
  // loadFile con ruta absoluta es más robusto
  const indexPath = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'index.html')
    : path.join(__dirname, 'index.html');

  mainWindow.loadFile(indexPath);
}

ipcMain.on('seleccionar-carpeta', async (event) => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (!result.canceled && result.filePaths.length > 0) {
    origenCarpeta = result.filePaths[0];
    const archivos = fs.readdirSync(origenCarpeta).filter(f => f.endsWith('.xlsx'));
    event.sender.send('archivos-encontrados', archivos);
  }
});

ipcMain.on('seleccionar-destino', async (event) => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (!result.canceled && result.filePaths.length > 0) {
    destinoCarpeta = result.filePaths[0];
    event.sender.send('ruta-destino', destinoCarpeta);
  }
});

ipcMain.on('bajar-archivo', (event, nombreArchivo) => {
  if (!origenCarpeta || !destinoCarpeta) return;
  const origen = path.join(origenCarpeta, nombreArchivo);
  const carpetaExceles = path.join(destinoCarpeta, 'Exceles');
  const destino = path.join(carpetaExceles, nombreArchivo);
  if (!fs.existsSync(carpetaExceles)) fs.mkdirSync(carpetaExceles, { recursive: true });
  fs.copyFileSync(origen, destino);
});

ipcMain.on('procesar-archivo', async (event, nombreArchivo) => {
  try {
    const resultado = await procesarArchivoExcel(nombreArchivo, origenCarpeta, destinoCarpeta);
    procesoActual.push(resultado);

    if (!resultado.exito) {
      copiarArchivoAErrors(nombreArchivo);
    }

    event.sender.send('archivo-procesado', resultado);
  } catch (err) {
    console.error('Error al procesar archivo:', nombreArchivo, err);
    const resultadoError = {
      archivo: nombreArchivo,
      exito: false,
      error: err.message || 'Error desconocido al procesar el archivo'
    };
    procesoActual.push(resultadoError);

    copiarArchivoAErrors(nombreArchivo);

    event.sender.send('archivo-procesado', resultadoError);
  }
});

function copiarArchivoAErrors(nombreArchivo) {
  if (!origenCarpeta || !destinoCarpeta) return;

  try {
    const origen = path.join(origenCarpeta, nombreArchivo);
    const carpetaErrors = path.join(destinoCarpeta, 'errors');

    if (!fs.existsSync(carpetaErrors)) {
      fs.mkdirSync(carpetaErrors, { recursive: true });
    }

    const destino = path.join(carpetaErrors, nombreArchivo);
    fs.copyFileSync(origen, destino);
    console.log(`Archivo con error copiado a: ${destino}`);
  } catch (err) {
    console.error('Error al copiar archivo a carpeta errors:', err);
  }
}

ipcMain.on('eliminar-archivo', (event, nombreArchivo) => {
  const nombreBase = nombreArchivo.replace('.xlsx', '');
  const rutaExcel = path.join(destinoCarpeta, 'Exceles', nombreArchivo);
  const rutaJson = path.join(destinoCarpeta, 'Json', `${nombreBase}.json`);
  const rutaXml = path.join(destinoCarpeta, 'xml', nombreBase);

  if (fs.existsSync(rutaExcel)) fs.unlinkSync(rutaExcel);
  if (fs.existsSync(rutaJson)) fs.unlinkSync(rutaJson);
  if (fs.existsSync(rutaXml)) fs.rmSync(rutaXml, { recursive: true, force: true });

  event.sender.send('archivo-eliminado', nombreArchivo);
});

ipcMain.on('agrupar-en-zip', (event, cantidad) => {
  try {
    const carpetaXml = path.join(destinoCarpeta, 'xml');
    const carpetaZip = path.join(destinoCarpeta, 'agrupados en zip');
    if (!fs.existsSync(carpetaZip)) fs.mkdirSync(carpetaZip, { recursive: true });

    const subcarpetas = fs.readdirSync(carpetaXml).filter(nombre =>
      fs.statSync(path.join(carpetaXml, nombre)).isDirectory()
    );

    let grupo = [], grupoIndex = 1;

    for (let i = 0; i < subcarpetas.length; i++) {
      grupo.push(subcarpetas[i]);

      if (grupo.length === cantidad || i === subcarpetas.length - 1) {
        const zip = new AdmZip();
        grupo.forEach(nombre => {
          const carpetaCompleta = path.join(carpetaXml, nombre);
          zip.addLocalFolder(carpetaCompleta, nombre);
        });

        const nombreZip = `grupo_${grupoIndex}.zip`;
        zip.writeZip(path.join(carpetaZip, nombreZip));

        grupo = [];
        grupoIndex++;
      }
    }

    // ✅ Guardar histórico en carpeta escribible (userData)
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-');
    const rutaJson = path.join(carpetaHistorico, `${timestamp}.json`);

    fs.writeFileSync(rutaJson, JSON.stringify({
      fecha: now.toISOString(),
      archivos: procesoActual
    }, null, 2), 'utf8');

    // ✅ Generar Excel en la misma carpeta escribible
    const ExcelJS = require('exceljs');
    const rutaExcel = rutaJson.replace('.json', '.xlsx');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Histórico');

    ws.addRow(['Archivo', 'Estatus']);
    procesoActual.forEach(p => {
      ws.addRow([p.archivo, p.exito ? 'Procesado' : 'Error']);
    });

    wb.xlsx.writeFile(rutaExcel);

    procesoActual = [];
  } catch (err) {
    console.error('Error al agrupar en ZIP y generar histórico:', err);
  }
});

ipcMain.on('listar-historicos', (event) => {
  try {
    if (!fs.existsSync(carpetaHistorico)) return;

    const archivos = fs.readdirSync(carpetaHistorico)
      .filter(f => f.endsWith('.json'))
      .map(f => ({
        nombre: f,
        ruta: path.join(carpetaHistorico, f)
      }));

    event.sender.send('historicos-disponibles', archivos);
  } catch (err) {
    console.error('Error al listar históricos:', err);
  }
});

ipcMain.on('descargar-historico-excel', (event, nombreArchivo) => {
  const ruta = path.join(carpetaHistorico, nombreArchivo.replace('.json', '.xlsx'));
  shell.openPath(ruta);
});

ipcMain.on('procesar-multiples-archivos', async (event, nombresArchivos) => {
  try {
    const todosLosDatos = [];

    for (const nombreArchivo of nombresArchivos) {
      try {
        const datosArchivo = await extraerDatosParaCSV(nombreArchivo, origenCarpeta);
        if (datosArchivo.length > 0) {
          todosLosDatos.push(...datosArchivo);
        }

        const resultadoExito = { archivo: nombreArchivo, exito: true };
        event.sender.send('archivo-procesado', resultadoExito);
        procesoActual.push(resultadoExito);

      } catch (err) {
        console.error('Error al procesar archivo:', nombreArchivo, err);
        const resultadoError = { archivo: nombreArchivo, exito: false, error: err.message };
        event.sender.send('archivo-procesado', resultadoError);
        procesoActual.push(resultadoError);

        copiarArchivoAErrors(nombreArchivo);
      }
    }

    if (todosLosDatos.length > 0) {
      const ahora = new Date();
      const timestamp = `${ahora.getFullYear()}${String(ahora.getMonth() + 1).padStart(2, '0')}${String(ahora.getDate()).padStart(2, '0')}_${String(ahora.getHours()).padStart(2, '0')}${String(ahora.getMinutes()).padStart(2, '0')}${String(ahora.getSeconds()).padStart(2, '0')}`;
      const nombreCSV = `datos_consolidados_${timestamp}.csv`;

      fs.writeFileSync(path.join(destinoCarpeta, nombreCSV), todosLosDatos.join('\n'), 'utf8');

      event.sender.send('csv-generado', { archivo: nombreCSV, totalFilas: todosLosDatos.length });
    }

  } catch (err) {
    console.error('Error al procesar múltiples archivos:', err);
    event.sender.send('error-procesamiento', err.message);
  }
});

async function extraerDatosParaCSV(nombreArchivo, origenCarpeta) {
  const { procesarArchivoExcelParaCSV } = require('./excelProcessor');
  return await procesarArchivoExcelParaCSV(nombreArchivo, origenCarpeta);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
