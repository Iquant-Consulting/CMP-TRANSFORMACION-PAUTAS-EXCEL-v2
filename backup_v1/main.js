const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const { js2xml } = require('xml-js');
const AdmZip = require('adm-zip');

let mainWindow;
let origenCarpeta = '';
let destinoCarpeta = '';
let procesoActual = [];

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  mainWindow.loadFile('index.html');
}

// Selección de carpeta origen
ipcMain.on('seleccionar-carpeta', async (event) => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (!result.canceled && result.filePaths.length > 0) {
    origenCarpeta = result.filePaths[0];
    const archivos = fs.readdirSync(origenCarpeta).filter(f => f.endsWith('.xlsx'));
    event.sender.send('archivos-encontrados', archivos);
  }
});

// Selección de carpeta destino
ipcMain.on('seleccionar-destino', async (event) => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (!result.canceled && result.filePaths.length > 0) {
    destinoCarpeta = result.filePaths[0];
    event.sender.send('ruta-destino', destinoCarpeta);
  }
});

// Copiar archivo Excel a /Exceles
ipcMain.on('bajar-archivo', (event, nombreArchivo) => {
  if (!origenCarpeta || !destinoCarpeta) return;
  const origen = path.join(origenCarpeta, nombreArchivo);
  const carpetaExceles = path.join(destinoCarpeta, 'Exceles');
  const destino = path.join(carpetaExceles, nombreArchivo);
  if (!fs.existsSync(carpetaExceles)) fs.mkdirSync(carpetaExceles, { recursive: true });
  fs.copyFileSync(origen, destino);
});

// Procesar Excel a JSON + XML
ipcMain.on('procesar-archivo', async (event, nombreArchivo) => {
  try {
    const nombreBase = nombreArchivo.replace('.xlsx', '');
    const origen = path.join(origenCarpeta, nombreArchivo);
    const resultado = { archivo: nombreArchivo, exito: false };

    // Copiar Excel
    const carpetaExceles = path.join(destinoCarpeta, 'Exceles');
    if (!fs.existsSync(carpetaExceles)) fs.mkdirSync(carpetaExceles, { recursive: true });
    fs.copyFileSync(origen, path.join(carpetaExceles, nombreArchivo));

    // Leer Excel
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(origen);
    const hoja = workbook.worksheets[0];
    const headers = hoja.getRow(1).values.slice(1);
    const data = [];

    hoja.eachRow((row, index) => {
      if (index === 1) return;
      const valores = row.values.slice(1);
      const obj = {};
      headers.forEach((header, i) => {
        obj[header] = valores[i];
      });
      data.push(obj);
    });

    // Guardar JSON
    const carpetaJson = path.join(destinoCarpeta, 'Json');
    if (!fs.existsSync(carpetaJson)) fs.mkdirSync(carpetaJson, { recursive: true });
    fs.writeFileSync(path.join(carpetaJson, `${nombreBase}.json`), JSON.stringify(data, null, 2));

    // Convertir a XML
    const xmlObject = { root: { item: data } };
    const xml = js2xml(xmlObject, { compact: true, spaces: 2 });
    const carpetaXml = path.join(destinoCarpeta, 'xml', nombreBase, nombreBase, '1', 'form', 'latest');
    if (!fs.existsSync(carpetaXml)) fs.mkdirSync(carpetaXml, { recursive: true });
    fs.writeFileSync(path.join(carpetaXml, 'form.xml'), xml);

    resultado.exito = true;
    procesoActual.push(resultado);
    event.sender.send('archivo-procesado', resultado);
  } catch (err) {
    console.error('Error al procesar archivo:', nombreArchivo, err);
    procesoActual.push({ archivo: nombreArchivo, exito: false });
    event.sender.send('archivo-procesado', { archivo: nombreArchivo, exito: false });
  }
});

// Eliminar Excel, JSON y XML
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

// Agrupar XMLs en ZIP
ipcMain.on('agrupar-en-zip', (event, cantidad) => {
  try {
    const carpetaXml = path.join(destinoCarpeta, 'xml');
    const carpetaZip = path.join(destinoCarpeta, 'agrupados en zip');
    if (!fs.existsSync(carpetaZip)) fs.mkdirSync(carpetaZip, { recursive: true });

    const subcarpetas = fs.readdirSync(carpetaXml).filter(nombre => {
      const fullPath = path.join(carpetaXml, nombre);
      return fs.statSync(fullPath).isDirectory();
    });

    let grupo = [];
    let grupoIndex = 1;

    for (let i = 0; i < subcarpetas.length; i++) {
      grupo.push(subcarpetas[i]);

      if (grupo.length === cantidad || i === subcarpetas.length - 1) {
        const zip = new AdmZip();
        grupo.forEach(nombre => {
          const carpetaCompleta = path.join(carpetaXml, nombre);
          zip.addLocalFolder(carpetaCompleta, nombre);
        });

        const nombreZip = `grupo_${grupoIndex}.zip`;
        const rutaZip = path.join(carpetaZip, nombreZip);
        zip.writeZip(rutaZip);

        grupo = [];
        grupoIndex++;
      }
    }

    // Guardar histórico
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-');
    const carpetaHistorico = path.join(destinoCarpeta, 'historico');
    if (!fs.existsSync(carpetaHistorico)) fs.mkdirSync(carpetaHistorico, { recursive: true });

    const rutaJson = path.join(carpetaHistorico, `${timestamp}.json`);
    fs.writeFileSync(rutaJson, JSON.stringify({
      fecha: now.toISOString(),
      archivos: procesoActual
    }, null, 2));

    // También generar Excel
    const rutaExcel = rutaJson.replace('.json', '.xlsx');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Histórico');

    ws.addRow(['Archivo', 'Estatus']);
    procesoActual.forEach(p => {
      ws.addRow([p.archivo, p.exito ? 'Procesado' : 'Error']);
    });

    wb.xlsx.writeFile(rutaExcel);

    procesoActual = []; // limpiar después de guardar
  } catch (err) {
    console.error('Error al agrupar en ZIP y generar histórico:', err);
  }
});

// Enviar lista de históricos
ipcMain.on('listar-historicos', (event) => {
  try {
    const carpetaHistorico = path.join(destinoCarpeta, 'historico');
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

// Descargar Excel de histórico
ipcMain.on('descargar-historico-excel', (event, nombreArchivo) => {
  const ruta = path.join(destinoCarpeta, 'historico', nombreArchivo.replace('.json', '.xlsx'));
  require('electron').shell.openPath(ruta);
});

app.whenReady().then(() => createWindow());

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
