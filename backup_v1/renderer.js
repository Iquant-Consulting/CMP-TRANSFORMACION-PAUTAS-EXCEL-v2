// renderer.js
let rutaDestino = null;
let listaArchivos = [];

const btnProcesarTodos = document.getElementById('procesar-todos');
const btnVerHistorico = document.getElementById('ver-historico');
const btnAgruparZip = document.getElementById('agrupar-zip');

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

btnProcesarTodos.addEventListener('click', () => {
  if (!rutaDestino) return alert('Selecciona carpeta destino');
  document.querySelectorAll('.seleccionado').forEach(chk => {
    if (chk.checked) {
      const archivo = chk.closest('tr').dataset.archivo;
      document.getElementById(`status-${archivo}`).innerText = 'procesando...';
      window.electronAPI.procesarArchivo(archivo);
    }
  });
});

btnAgruparZip.addEventListener('click', () => {
  const cantidad = parseInt(document.getElementById('cantidad-por-zip').value);
  if (!cantidad || cantidad < 1 || cantidad > 1000) {
    return alert('Número entre 1 y 1000 requerido');
  }
  window.electronAPI.agruparEnZip(cantidad);
});

btnVerHistorico.addEventListener('click', () => {
  window.electronAPI.listarHistoricos();
});

// === ACTUALIZAR INTERFAZ ===
window.electronAPI.onRutaDestino(ruta => {
  rutaDestino = ruta;
  document.getElementById('ruta-destino').innerText = ruta;
});

window.electronAPI.recibirArchivos(archivos => {
  listaArchivos = archivos;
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
      <td><button class="icon-btn" onclick="bajar('${nombre}')">📥</button></td>
      <td><button class="icon-btn" onclick="procesar('${nombre}')">⚙️</button></td>
      <td><button class="icon-btn" onclick="eliminar('${nombre}')">🗑️</button></td>
    `;
    tbody.appendChild(fila);
  });
});

function bajar(nombre) {
  window.electronAPI.bajarArchivo(nombre);
  document.getElementById(`status-${nombre}`).innerText = 'copiado';
}

function procesar(nombre) {
  window.electronAPI.procesarArchivo(nombre);
  document.getElementById(`status-${nombre}`).innerText = 'procesando...';
}

function eliminar(nombre) {
  window.electronAPI.eliminarArchivo(nombre);
}

window.electronAPI.onProcesado(({ archivo, exito }) => {
  document.getElementById(`status-${archivo}`).innerText = exito ? 'procesado' : 'error';
});

window.electronAPI.onEliminado(nombre => {
  const fila = document.getElementById(`fila-${nombre}`);
  if (fila) fila.remove();
});

// Mostrar históricos disponibles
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
