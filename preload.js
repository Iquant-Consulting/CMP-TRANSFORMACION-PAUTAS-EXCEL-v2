const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Enviar eventos al proceso principal
  seleccionarCarpeta: () => ipcRenderer.send('seleccionar-carpeta'),
  seleccionarDestino: () => ipcRenderer.send('seleccionar-destino'),
  bajarArchivo: (nombre) => ipcRenderer.send('bajar-archivo', nombre),
  procesarArchivo: (nombre) => ipcRenderer.send('procesar-archivo', nombre),
  eliminarArchivo: (nombre) => ipcRenderer.send('eliminar-archivo', nombre),
  agruparEnZip: (cantidad) => ipcRenderer.send('agrupar-en-zip', cantidad),
  listarHistoricos: () => ipcRenderer.send('listar-historicos'),
  descargarHistoricoExcel: (nombre) => ipcRenderer.send('descargar-historico-excel', nombre),
  procesarMultiplesArchivos: (nombres) => ipcRenderer.send('procesar-multiples-archivos', nombres),
  
  // Recibir eventos del proceso principal
  onRutaDestino: (callback) => ipcRenderer.on('ruta-destino', (event, ruta) => callback(ruta)),
  recibirArchivos: (callback) => ipcRenderer.on('archivos-encontrados', (event, archivos) => callback(archivos)),
  onProcesado: (callback) => ipcRenderer.on('archivo-procesado', (event, resultado) => callback(resultado)),
  onEliminado: (callback) => ipcRenderer.on('archivo-eliminado', (event, nombre) => callback(nombre)),
  onHistoricosDisponibles: (callback) => ipcRenderer.on('historicos-disponibles', (event, historiales) => callback(historiales))
});