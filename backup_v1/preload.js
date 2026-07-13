const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  seleccionarCarpeta: () => ipcRenderer.send('seleccionar-carpeta'),
  seleccionarDestino: () => ipcRenderer.send('seleccionar-destino'),
  bajarArchivo: (nombre) => ipcRenderer.send('bajar-archivo', nombre),
  procesarArchivo: (nombre) => ipcRenderer.send('procesar-archivo', nombre),
  eliminarArchivo: (nombre) => ipcRenderer.send('eliminar-archivo', nombre),
  agruparEnZip: (cantidad) => ipcRenderer.send('agrupar-en-zip', cantidad),
  listarHistoricos: () => ipcRenderer.send('listar-historicos'),
  descargarHistoricoExcel: (nombre) => ipcRenderer.send('descargar-historico-excel', nombre),

  recibirArchivos: (callback) => ipcRenderer.on('archivos-encontrados', (_, data) => callback(data)),
  onRutaDestino: (callback) => ipcRenderer.on('ruta-destino', (_, data) => callback(data)),
  onProcesado: (callback) => ipcRenderer.on('archivo-procesado', (_, data) => callback(data)),
  onEliminado: (callback) => ipcRenderer.on('archivo-eliminado', (_, data) => callback(data)),
  onHistoricosDisponibles: (callback) => ipcRenderer.on('historicos-disponibles', (_, data) => callback(data))
});
