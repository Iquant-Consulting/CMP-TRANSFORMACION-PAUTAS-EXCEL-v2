// renderer.js
let rutaDestino = null;
let listaArchivos = [];
let filtroActivo = false; // 🆕 Estado del filtro
let contadores = { total: 0, procesados: 0, errores: 0 }; // 🆕 Contadores

const btnProcesarTodos = document.getElementById('procesar-todos');

// === EVENTOS PRINCIPALES ===
document.getElementById('seleccionar-carpeta').addEventListener('click', () => {
  window.electronAPI.seleccionarCarpeta();
});

document.getElementById('seleccionar-destino').addEventListener('click', () => {
  window.electronAPI.seleccionarDestino();
});

document.getElementById('seleccionar-todos').addEventListener('change', (e) => {
  document.querySelectorAll('.seleccionado').forEach(chk => chk.checked = e.target.checked);
});

// 🆕 Botón para filtrar solo errores
document.getElementById('filtrar-errores').addEventListener('click', () => {
  filtroActivo = !filtroActivo;
  aplicarFiltro();
  
  const btn = document.getElementById('filtrar-errores');
  btn.textContent = filtroActivo ? '✓ Mostrar Todos' : '🔍 Filtrar Errores';
  btn.classList.toggle('activo', filtroActivo);
});

// 🆕 Función para aplicar filtro
function aplicarFiltro() {
  const filas = document.querySelectorAll('#tabla-archivos tbody tr');
  filas.forEach(fila => {
    const status = fila.querySelector('td:nth-child(3)').textContent;
    if (filtroActivo) {
      fila.style.display = status === 'error' ? '' : 'none';
    } else {
      fila.style.display = '';
    }
  });
}

// 🆕 Función para actualizar contadores
function actualizarContadores() {
  document.getElementById('contador-total').textContent = contadores.total;
  document.getElementById('contador-procesados').textContent = contadores.procesados;
  document.getElementById('contador-errores').textContent = contadores.errores;
}

btnProcesarTodos.addEventListener('click', () => {
  if (!rutaDestino) return alert('Selecciona carpeta destino');
  
  const archivosSeleccionados = [];
  document.querySelectorAll('.seleccionado').forEach(chk => {
    if (chk.checked) {
      const archivo = chk.closest('tr').dataset.archivo;
      archivosSeleccionados.push(archivo);
      document.getElementById(`status-${archivo}`).innerText = 'procesando...';
    }
  });
  
  if (archivosSeleccionados.length > 0) {
    // Reiniciar contadores al comenzar nuevo procesamiento
    contadores.procesados = 0;
    contadores.errores = 0;
    actualizarContadores();
    
    window.electronAPI.procesarMultiplesArchivos(archivosSeleccionados);
  }
});

// === ACTUALIZAR INTERFAZ ===
window.electronAPI.onRutaDestino(ruta => {
  rutaDestino = ruta;
  document.getElementById('ruta-destino').innerText = ruta;
});

window.electronAPI.recibirArchivos(archivos => {
  listaArchivos = archivos;
  contadores.total = archivos.length; // 🆕 Actualizar contador total
  contadores.procesados = 0;
  contadores.errores = 0;
  actualizarContadores(); // 🆕
  
  const tbody = document.querySelector('#tabla-archivos tbody');
  tbody.innerHTML = '';
  archivos.forEach(nombre => {
    const fila = document.createElement('tr');
    fila.id = `fila-${nombre}`;
    fila.dataset.archivo = nombre;
    fila.innerHTML = `
      <td><input type="checkbox" class="seleccionado"></td>
      <td>${nombre}</td>
      <td id="status-${nombre}">pendiente</td>
      <td id="error-${nombre}" class="columna-error" style="max-width: 300px; font-size: 0.9em; color: #dc3545;"></td>
      <td><button class="icon-btn" onclick="procesar('${nombre}')">⚙️</button></td>
      <td><button class="icon-btn" onclick="eliminar('${nombre}')">🗑️</button></td>
    `;
    tbody.appendChild(fila);
  });
});

function procesar(nombre) {
  window.electronAPI.procesarArchivo(nombre);
  document.getElementById(`status-${nombre}`).innerText = 'procesando...';
}

function eliminar(nombre) {
  window.electronAPI.eliminarArchivo(nombre);
}

window.electronAPI.onProcesado(({ archivo, exito, error }) => {
  console.log('📨 Resultado recibido:', { archivo, exito, error }); // 🔍 DEBUG
  
  const statusElement = document.getElementById(`status-${archivo}`);
  const errorElement = document.getElementById(`error-${archivo}`);
  
  if (!statusElement) {
    console.error('❌ No se encontró elemento status para:', archivo);
    return;
  }
  
  statusElement.innerText = exito ? 'procesado' : 'error';
  
  // 🆕 Mostrar mensaje de error si existe
  if (!exito && error) {
    console.log('📝 Mostrando error:', error); // 🔍 DEBUG
    if (errorElement) {
      errorElement.innerText = error;
      errorElement.title = error; // Tooltip al pasar el mouse
    } else {
      console.error('❌ No se encontró elemento error-' + archivo);
    }
  } else {
    if (errorElement) {
      errorElement.innerText = '';
    }
  }
  
  // 🆕 Actualizar contadores
  if (exito) {
    contadores.procesados++;
  } else {
    contadores.errores++;
    // Marcar fila con clase de error para el filtro
    const fila = document.getElementById(`fila-${archivo}`);
    if (fila) fila.classList.add('fila-error');
  }
  actualizarContadores();
  
  // Reaplicar filtro si está activo
  if (filtroActivo) {
    aplicarFiltro();
  }
});

window.electronAPI.onEliminado(nombre => {
  const fila = document.getElementById(`fila-${nombre}`);
  if (fila) fila.remove();
});

// 🆕 Manejar notificación de CSV generado
window.electronAPI.onCsvGenerado(({ archivo, totalFilas }) => {
  console.log(`✅ CSV generado: ${archivo} con ${totalFilas} filas`);
  alert(`✅ Procesamiento completo!\n\nArchivo CSV generado: ${archivo}\nTotal de filas: ${totalFilas}\n\nProcesados: ${contadores.procesados}\nErrores: ${contadores.errores}`);
});

// Mostrar históricos disponibles (modal comentado - puedes descomentarlo si lo necesitas)
/*
document.body.insertAdjacentHTML('beforeend', `
<div id="historico-modal" style="display:none; position:fixed; top:10%; left:10%; width:80%; height:80%; background:#fff; border:2px solid #003366; box-shadow:0 0 10px #999; padding:20px; overflow:auto;">
  <h3>Procesos Históricos</h3>
  <ul id="lista-historico"></ul>
  <button onclick="document.getElementById('historico-modal').style.display='none'">Cerrar</button>
</div>`);

window.electronAPI.onHistoricosDisponibles(historiales => {
  const lista = document.getElementById('lista-historico');
  lista.innerHTML = '';
  historiales.forEach(({ nombre }) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.textContent = `📥 Descargar Excel - ${nombre}`;
    btn.onclick = () => window.electronAPI.descargarHistoricoExcel(nombre);
    li.appendChild(btn);
    lista.appendChild(li);
  });
  document.getElementById('historico-modal').style.display = 'block';
});
*/