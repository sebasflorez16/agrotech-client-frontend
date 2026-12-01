/**
 * crop.js — Módulo de gestión de Cultivos
 * Fixes:
 *  - API_BASE sin puerto hardcoded
 *  - Funciones showCropDetail/deleteCrop/editCrop fuera del scope de loadCropTable
 *  - Endpoint variedades → /api/crop/varieties/
 *  - Encadenamiento tipo → variedad
 *  - Mini-modales inline (tipo, variedad, empleado, proveedor)
 *  - Banner cuando no hay parcelas
 *  - Empty-state en tabla
 */

const _hostname = window.location.hostname;
const _isLocal  = _hostname === 'localhost' || _hostname === '127.0.0.1';
const BACKEND   = (window.AGROTECH_CONFIG && window.AGROTECH_CONFIG.API_BASE)
    ? window.AGROTECH_CONFIG.API_BASE
    : (_isLocal ? `http://${_hostname}:8000` : 'https://agrotech-digital-production.up.railway.app');
const API_BASE  = `${BACKEND}/api/crop/`;
const API_VARIETY   = `${BACKEND}/api/crop/varieties/`;
const API_PARCELS   = `${BACKEND}/api/parcels/parcel/`;
const API_EMPLOYEES = `${BACKEND}/api/RRHH/empleados/`;
const API_SUPPLIERS = `${BACKEND}/api/inventario/suppliers/`;
const API_INPUTS    = `${BACKEND}/api/crop/inputs/`;
const API_LABORS    = `${BACKEND}/api/labores/labores/`;
const API_SUPPLIES  = `${BACKEND}/api/inventario/supplies/`;
const API_WAREHOUSES = `${BACKEND}/api/inventario/warehouses/`;

function authHeaders() {
    const token = localStorage.getItem('accessToken');
    return { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function apiFetch(url, options = {}) {
    const defaults = { headers: authHeaders() };
    const config   = { ...defaults, ...options, headers: { ...defaults.headers, ...(options.headers || {}) } };
    let res = await fetch(url, config);
    if (res.status === 401) {
        const refresh = localStorage.getItem('refreshToken');
        if (refresh) {
            const rr = await fetch(`${BACKEND}/api/token/refresh/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh })
            });
            if (rr.ok) {
                const data = await rr.json();
                localStorage.setItem('accessToken', data.access);
                config.headers['Authorization'] = `Bearer ${data.access}`;
                res = await fetch(url, config);
            } else { handleAuthFailure(); throw new Error('session_expired'); }
        } else { handleAuthFailure(); throw new Error('session_expired'); }
    }
    return res;
}

function handleAuthFailure() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    window.location.href = '/templates/authentication/login.html';
}

let _cropModal, _cropDetailModal, _addTypeModal, _addVarietyModal, _addEmployeeModal, _addSupplierModal;
function getCropModal()        { return _cropModal        = _cropModal        || new bootstrap.Modal(document.getElementById('cropModal')); }
function getDetailModal()      { return _cropDetailModal  = _cropDetailModal  || new bootstrap.Modal(document.getElementById('cropDetailModal')); }
function getAddTypeModal()     { return _addTypeModal     = _addTypeModal     || new bootstrap.Modal(document.getElementById('modalAddType')); }
function getAddVarietyModal()  { return _addVarietyModal  = _addVarietyModal  || new bootstrap.Modal(document.getElementById('modalAddVariety')); }
function getAddEmployeeModal() { return _addEmployeeModal = _addEmployeeModal || new bootstrap.Modal(document.getElementById('modalAddEmployee')); }
function getAddSupplierModal() { return _addSupplierModal = _addSupplierModal || new bootstrap.Modal(document.getElementById('modalAddSupplier')); }

let editingCropId = null;

function cropStatus(c) {
    const start = c.sowing_date ? new Date(c.sowing_date) : null;
    const end = c.harvest_date ? new Date(c.harvest_date) : null;
    const today = new Date();
    if (!start || isNaN(start)) return '<span class="badge bg-secondary">Sin fecha</span>';
    if (end && !isNaN(end) && today >= end) return '<span class="badge bg-success">Cosechado</span>';
    let progress = null;
    if (end && !isNaN(end) && end > start) {
        progress = Math.max(0, Math.min(100, Math.round(((today - start) / (end - start)) * 100)));
    }
    const days = Math.max(0, Math.floor((today - start) / 86400000));
    const label = progress != null ? `En curso · ${progress}%` : `Activo · ${days} d`;
    return `<span class="badge bg-success">${label}</span>`;
}

async function loadCropTable() {
    try {
        const res   = await apiFetch(`${API_BASE}crops/`);
        const data  = await res.json();
        const crops = Array.isArray(data) ? data : (data.results || []);
        const tbody = document.querySelector('#crop-summary-table tbody');
        tbody.innerHTML = '';
        if (!crops.length) {
            document.getElementById('crop-empty-state').style.display = 'block';
            document.getElementById('crop-table-card').style.display  = 'none';
            return;
        }
        document.getElementById('crop-empty-state').style.display = 'none';
        document.getElementById('crop-table-card').style.display   = '';
        crops.forEach(c => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${c.name||'—'}</td><td>${c.crop_type_name||c.crop_type||'—'}</td><td>${c.variety_name||'—'}</td><td>${c.parcel_name||'—'}</td><td>${c.area||'—'}</td><td>${c.sowing_date||'—'}</td><td>${c.harvest_date||'—'}</td><td>${cropStatus(c)}</td><td>${c.manager_name||'—'}</td><td><div class="d-flex gap-1 flex-nowrap" style="white-space:nowrap;"><button class="btn btn-sm btn-info" onclick="showCropDetail(${c.id})" title="Ver detalle">Ver</button><button class="btn btn-sm btn-warning" onclick="editCrop(${c.id})" title="Editar">Editar</button><button class="btn btn-sm btn-danger" onclick="deleteCrop(${c.id})" title="Eliminar">Eliminar</button></div></td>`;
            tbody.appendChild(tr);
        });
    } catch (e) { if (e.message !== 'session_expired') console.error('Error al cargar cultivos:', e); }
}

async function showCropDetail(id) {
    try {
        const res  = await apiFetch(`${API_BASE}crops/${id}/`);
        const c    = await res.json();
        document.getElementById('crop-detail-body').innerHTML = `<div class="row g-3"><div class="col-6"><strong>Nombre:</strong> ${c.name||'—'}</div><div class="col-6"><strong>Tipo:</strong> ${c.crop_type_name||c.crop_type||'—'}</div><div class="col-6"><strong>Variedad:</strong> ${c.variety_name||'—'}</div><div class="col-6"><strong>Parcela:</strong> ${c.parcel_name||'—'}</div><div class="col-6"><strong>Área:</strong> ${c.area||'—'} ha</div><div class="col-6"><strong>Siembra:</strong> ${c.sowing_date||'—'}</div><div class="col-6"><strong>Cosecha:</strong> ${c.harvest_date||'—'}</div><div class="col-6"><strong>R.esperado:</strong> ${c.expected_yield||'—'} t/ha</div><div class="col-6"><strong>R.real:</strong> ${c.actual_yield||'—'} t/ha</div><div class="col-6"><strong>Riego:</strong> ${c.irrigation_type||'—'}</div><div class="col-6"><strong>Responsable:</strong> ${c.manager_name||'—'}</div><div class="col-6"><strong>Proveedor:</strong> ${c.seed_supplier_name||'—'}</div><div class="col-12"><strong>Notas:</strong> ${c.notes||'—'}</div>${c.image?`<div class="col-12"><img src="${c.image}" class="img-fluid rounded" style="max-height:200px;"></div>`:''}</div>`;
        // Seguimiento fenológico (conocimiento agronómico del ciclo)
        const parcelId = (c.parcel && typeof c.parcel === 'object') ? c.parcel.id : c.parcel;
        if (parcelId) {
            try {
                const cyRes = await apiFetch(`${API_BASE}cycles/active/?parcel_id=${parcelId}`);
                const cycles = extractList(await cyRes.json().catch(() => []));
                const cycle = cycles[0];
                const bodyEl = document.getElementById('crop-detail-body');
                if (cycle) {
                    const stage = cycle.current_stage || {};
                    const progress = Math.round(cycle.progress_percent || 0);
                    const water = stage.water_need != null ? `${stage.water_need}/5` : '—';
                    const stageDays = (stage.day_start != null) ? ` (día ${stage.day_start}–${stage.day_end})` : '';
                    const critical = stage.is_critical
                        ? `<div class="alert alert-warning mt-2 mb-0 py-2"><strong>Etapa crítica:</strong> ${stage.critical_alert || 'Requiere seguimiento cercano.'}</div>`
                        : '';
                    bodyEl.insertAdjacentHTML('beforeend', `
                        <hr>
                        <h6 style="color:#145A32;font-weight:700;">Seguimiento fenológico</h6>
                        <div class="row g-3">
                            <div class="col-12 col-md-6"><strong>Etapa actual:</strong> ${stage.name || '—'}${stageDays}</div>
                            <div class="col-12 col-md-6"><strong>Días desde siembra:</strong> ${cycle.days_since_planting ?? '—'}</div>
                            <div class="col-12 col-md-6"><strong>Necesidad hídrica:</strong> ${water}</div>
                            <div class="col-12 col-md-6"><strong>Catálogo:</strong> ${cycle.crop_catalog_name || '—'}</div>
                            <div class="col-12">
                                <div class="d-flex justify-content-between" style="font-size:.8rem;color:#6b7280;"><span>Progreso del ciclo</span><span>${progress}%</span></div>
                                <div class="progress" style="height:8px;"><div class="progress-bar" style="width:${progress}%;background:#2E8B57;"></div></div>
                            </div>
                        </div>
                        ${critical}
                    `);
                } else {
                    bodyEl.insertAdjacentHTML('beforeend', `
                        <hr>
                        <h6 style="color:#145A32;font-weight:700;">Seguimiento fenológico</h6>
                        <p class="text-muted mb-0">Sin ciclo fenológico activo. Asígnalo desde la parcela en el dashboard satelital.</p>
                    `);
                }
            } catch (e) { /* silencioso */ }
        }
        getDetailModal().show();
        loadCropActivity(id, document.getElementById('crop-detail-body'));
    } catch (e) { if (e.message !== 'session_expired') console.error('Error detalle:', e); }
}

function todayIso() {
    const d = new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
}

async function loadCropActivity(cropId, bodyEl) {
    if (!bodyEl) return;
    let inputs = [], labors = [], supplies = [], employees = [];
    try {
        const [iRes, lRes, sRes, eRes] = await Promise.all([
            apiFetch(`${API_INPUTS}?crop=${cropId}`).catch(() => null),
            apiFetch(`${API_LABORS}?cultivo=${cropId}`).catch(() => null),
            apiFetch(API_SUPPLIES).catch(() => null),
            apiFetch(API_EMPLOYEES).catch(() => null),
        ]);
        inputs = iRes ? extractList(await iRes.json().catch(() => [])) : [];
        labors = lRes ? extractList(await lRes.json().catch(() => [])) : [];
        supplies = sRes ? extractList(await sRes.json().catch(() => [])) : [];
        employees = eRes ? extractList(await eRes.json().catch(() => [])) : [];
    } catch (e) { /* silencioso */ }

    const inputRows = inputs.length
        ? inputs.map((x) => `<tr><td>${x.application_date || '—'}</td><td>${x.supply_name || x.input_type || '—'}</td><td>${x.quantity} ${x.unit || ''}</td><td>${x.notes || '—'}</td><td><div class="d-flex gap-1 flex-nowrap"><button class="btn btn-sm btn-outline-secondary" onclick="editCropInput(${cropId}, ${x.id})">Editar</button><button class="btn btn-sm btn-outline-danger" onclick="deleteCropInput(${cropId}, ${x.id})">Eliminar</button></div></td></tr>`).join('')
        : '<tr><td colspan="5" class="text-muted">Sin insumos registrados.</td></tr>';
    const laborRows = labors.length
        ? labors.map((l) => `<tr><td>${l.fecha_programada || '—'}</td><td>${l.nombre || '—'}</td><td>${l.estado || '—'}</td><td>${(l.responsables_nombres || []).join(', ') || '—'}</td><td>${l.observaciones || '—'}</td></tr>`).join('')
        : '<tr><td colspan="5" class="text-muted">Sin labores registradas.</td></tr>';
    const supplyOptions = supplies.map((s) => {
        const name = String(s.name || '').replace(/"/g, '&quot;');
        const unit = String(s.unit || 'unidades').replace(/"/g, '&quot;');
        return `<option value="${s.id}" data-name="${name}" data-unit="${unit}">${s.name} (${s.quantity ?? '—'} ${s.unit || ''})</option>`;
    }).join('');
    const employeeOptions = employees.map((e) => {
        const label = e.full_name || `${e.first_name || ''} ${e.last_name || ''}`.trim() || `Empleado ${e.id}`;
        return `<option value="${e.id}">${label}</option>`;
    }).join('');

    bodyEl.insertAdjacentHTML('beforeend', `
        <hr>
        <h6 style="color:#145A32;font-weight:700;">Insumos aplicados</h6>
        <div class="table-responsive">
            <table class="table table-sm align-middle mb-2">
                <thead><tr><th>Fecha</th><th>Insumo</th><th>Cantidad</th><th>Notas</th><th>Acciones</th></tr></thead>
                <tbody>${inputRows}</tbody>
            </table>
        </div>
        <details class="mb-3">
            <summary style="cursor:pointer;color:#2E8B57;font-weight:600;">+ Registrar insumo</summary>
            <form data-crop-input-form="1" onsubmit="return saveCropInput(event, ${cropId});" class="row g-2 mt-2">
                <div class="col-6 col-md-3"><label class="form-label small">Fecha</label><input type="date" name="application_date" class="form-control form-control-sm" required value="${todayIso()}"></div>
                <div class="col-12 col-md-5"><label class="form-label small">Insumo del inventario (opcional)</label><div class="d-flex gap-1"><select name="supply" class="form-select form-select-sm" style="flex:1;" onchange="onCropInputSupplyChange(this)"><option value="">— Sin inventario —</option>${supplyOptions}</select><button type="button" class="btn btn-sm btn-outline-secondary" onclick="openNewSupplyModal(${cropId})" title="Crear insumo nuevo">+ Nuevo</button></div></div>
                <div class="col-6 col-md-4"><label class="form-label small">Tipo / nombre</label><input type="text" name="input_type" class="form-control form-control-sm" placeholder="Ej. Fertilizante" required></div>
                <div class="col-4 col-md-2"><label class="form-label small">Cantidad</label><input type="number" step="0.01" min="0.01" name="quantity" class="form-control form-control-sm" required></div>
                <div class="col-4 col-md-2"><label class="form-label small">Unidad</label><input type="text" name="unit" class="form-control form-control-sm" value="unidades" required></div>
                <div class="col-12 col-md-8"><label class="form-label small">Notas</label><input type="text" name="notes" class="form-control form-control-sm"></div>
                <div class="col-12"><button class="btn btn-sm btn-success" type="submit">Guardar insumo</button></div>
            </form>
        </details>

        <hr>
        <h6 style="color:#145A32;font-weight:700;">Labores</h6>
        <div class="table-responsive">
            <table class="table table-sm align-middle mb-2">
                <thead><tr><th>Fecha</th><th>Labor</th><th>Estado</th><th>Responsable</th><th>Notas</th></tr></thead>
                <tbody>${laborRows}</tbody>
            </table>
        </div>
        <details class="mb-2">
            <summary style="cursor:pointer;color:#2E8B57;font-weight:600;">+ Registrar labor</summary>
            <form onsubmit="return saveCropLabor(event, ${cropId});" class="row g-2 mt-2">
                <div class="col-6 col-md-3"><label class="form-label small">Fecha</label><input type="date" name="fecha_programada" class="form-control form-control-sm" required value="${todayIso()}"></div>
                <div class="col-12 col-md-5"><label class="form-label small">Labor</label><input type="text" name="nombre" class="form-control form-control-sm" placeholder="Ej. Fertilización" required></div>
                <div class="col-6 col-md-4"><label class="form-label small">Tipo</label><input type="text" name="tipo" class="form-control form-control-sm" placeholder="Ej. Fertilización"></div>
                <div class="col-6 col-md-3"><label class="form-label small">Estado</label><select name="estado" class="form-select form-select-sm"><option value="pendiente">Pendiente</option><option value="en_progreso">En progreso</option><option value="completada">Completada</option><option value="cancelada">Cancelada</option></select></div>
                <div class="col-12 col-md-5"><label class="form-label small">Responsable (opcional)</label><select name="responsable" class="form-select form-select-sm"><option value="">—</option>${employeeOptions}</select></div>
                <div class="col-12 col-md-4"><label class="form-label small">Notas</label><input type="text" name="observaciones" class="form-control form-control-sm"></div>
                <div class="col-12"><button class="btn btn-sm btn-success" type="submit">Guardar labor</button></div>
            </form>
        </details>
    `);
}

function onCropInputSupplyChange(sel) {
    const form = sel.closest('form');
    if (!form) return;
    const opt = sel.options[sel.selectedIndex];
    if (!opt || !opt.value) return;
    const typeInput = form.querySelector('[name="input_type"]');
    const unitInput = form.querySelector('[name="unit"]');
    if (typeInput && opt.dataset.name) typeInput.value = opt.dataset.name;
    if (unitInput && opt.dataset.unit) unitInput.value = opt.dataset.unit;
}

async function saveCropInput(event, cropId) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const body = {
        crop: cropId,
        supply: data.supply ? Number(data.supply) : null,
        input_type: (data.input_type || '').trim(),
        quantity: Number(data.quantity),
        unit: (data.unit || '').trim(),
        application_date: data.application_date,
        notes: data.notes || '',
    };
    if (!body.input_type || !body.application_date || !(body.quantity > 0) || !body.unit) {
        alert('Completa fecha, tipo, cantidad y unidad.');
        return false;
    }
    const editId = form.dataset.editId;
    try {
        const url = editId ? `${API_INPUTS}${editId}/` : API_INPUTS;
        const method = editId ? 'PUT' : 'POST';
        const res = await apiFetch(url, { method, body: JSON.stringify(body) });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            alert('No se pudo guardar el insumo: ' + JSON.stringify(err));
            return false;
        }
        form.dataset.editId = '';
        showCropDetail(cropId);
    } catch (e) {
        if (e.message !== 'session_expired') alert('Error de red al guardar el insumo.');
    }
    return false;
}

async function editCropInput(cropId, inputId) {
    try {
        const res = await apiFetch(`${API_INPUTS}${inputId}/`);
        const x = await res.json();
        const form = document.querySelector('#crop-detail-body form[data-crop-input-form]');
        if (!form) return;
        form.dataset.editId = String(inputId);
        form.querySelector('[name="application_date"]').value = x.application_date || todayIso();
        form.querySelector('[name="supply"]').value = x.supply ? String(x.supply) : '';
        form.querySelector('[name="input_type"]').value = x.input_type || '';
        form.querySelector('[name="quantity"]').value = x.quantity ?? '';
        form.querySelector('[name="unit"]').value = x.unit || '';
        form.querySelector('[name="notes"]').value = x.notes || '';
        const details = form.closest('details');
        if (details) details.open = true;
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.textContent = 'Actualizar insumo';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
        if (e.message !== 'session_expired') alert('No se pudo cargar el insumo.');
    }
}

async function deleteCropInput(cropId, inputId) {
    if (!confirm('¿Eliminar este insumo? El stock se devolverá al inventario.')) return;
    try {
        const res = await apiFetch(`${API_INPUTS}${inputId}/`, { method: 'DELETE' });
        if (!res.ok) {
            alert('No se pudo eliminar el insumo.');
            return;
        }
        showCropDetail(cropId);
    } catch (e) {
        if (e.message !== 'session_expired') alert('Error de red al eliminar el insumo.');
    }
}

async function saveCropLabor(event, cropId) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const body = {
        nombre: (data.nombre || '').trim(),
        tipo: (data.tipo || '').trim() || null,
        cultivo_principal: cropId,
        cultivos: [cropId],
        fecha_programada: data.fecha_programada,
        estado: data.estado || 'pendiente',
        observaciones: data.observaciones || '',
    };
    if (data.responsable) body.responsables = [Number(data.responsable)];
    if (!body.nombre || !body.fecha_programada) {
        alert('Completa la labor y la fecha.');
        return false;
    }
    try {
        const res = await apiFetch(API_LABORS, { method: 'POST', body: JSON.stringify(body) });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            alert('No se pudo guardar la labor: ' + JSON.stringify(err));
            return false;
        }
        showCropDetail(cropId);
    } catch (e) {
        if (e.message !== 'session_expired') alert('Error de red al guardar la labor.');
    }
    return false;
}

let _newSupplyModal = null;
let _warehousesCache = null;

function getNewSupplyModal() {
    return _newSupplyModal = _newSupplyModal || new bootstrap.Modal(document.getElementById('newSupplyModal'));
}

async function loadWarehouses() {
    if (_warehousesCache) return _warehousesCache;
    try {
        const res = await apiFetch(API_WAREHOUSES);
        _warehousesCache = extractList(await res.json().catch(() => []));
        return _warehousesCache;
    } catch (e) {
        return [];
    }
}

async function openNewSupplyModal(cropId) {
    const modalEl = document.getElementById('newSupplyModal');
    if (!modalEl) return;
    const form = document.getElementById('new-supply-form');
    form.reset();
    form.querySelector('[name="quantity"]').value = '0';
    const select = form.querySelector('[name="warehouse_id"]');
    select.innerHTML = '<option value="">Cargando almacenes…</option>';
    const warehouses = await loadWarehouses();
    select.innerHTML = warehouses.length
        ? warehouses.map((w) => `<option value="${w.id}">${w.name}</option>`).join('')
        : '<option value="">Sin almacenes: crea uno en Inventario</option>';
    modalEl.dataset.cropId = String(cropId);
    getNewSupplyModal().show();
}

async function saveNewSupply(event) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    if (!data.name || !data.warehouse_id) {
        alert('Completa nombre y almacén.');
        return false;
    }
    const body = {
        name: (data.name || '').trim(),
        unit: data.unit || 'unidades',
        quantity: Number(data.quantity || 0),
        unit_value: data.unit_value ? Number(data.unit_value) : null,
        warehouse_id: Number(data.warehouse_id),
    };
    try {
        const res = await apiFetch(API_SUPPLIES, { method: 'POST', body: JSON.stringify(body) });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
            alert('No se pudo crear el insumo: ' + JSON.stringify(payload));
            return false;
        }
        getNewSupplyModal().hide();
        const cropId = document.getElementById('newSupplyModal').dataset.cropId;
        if (cropId) showCropDetail(Number(cropId));
    } catch (e) {
        if (e.message !== 'session_expired') alert('Error de red al crear el insumo.');
    }
    return false;
}

async function editCrop(id) {
    editingCropId = id;
    await showCropModal();
    try {
        const res = await apiFetch(`${API_BASE}crops/${id}/`);
        const c   = await res.json();
        document.getElementById('cropModalLabel').textContent     = 'Editar Cultivo';
        document.getElementById('crop-name').value                = c.name || '';
        document.getElementById('crop-area').value                = c.area || '';
        document.getElementById('crop-sowing-date').value         = c.sowing_date || '';
        document.getElementById('crop-harvest-date').value        = c.harvest_date || '';
        document.getElementById('crop-expected-yield').value      = c.expected_yield || '';
        document.getElementById('crop-actual-yield').value        = c.actual_yield || '';
        document.getElementById('crop-irrigation-type').value     = c.irrigation_type || '';
        document.getElementById('crop-notes').value               = c.notes || '';
        setSelectValue('crop-type',          c.crop_type);
        setSelectValue('crop-parcel',        c.parcel);
        setSelectValue('crop-manager',       c.manager);
        setSelectValue('crop-seed-supplier', c.seed_supplier);
        if (c.crop_type) { await loadVarieties(c.crop_type); setSelectValue('crop-variety', c.variety); }
        getCropModal().show();
    } catch (e) { if (e.message !== 'session_expired') console.error('Error editar:', e); }
}

function setSelectValue(selectId, value) {
    const sel = document.getElementById(selectId);
    if (!sel || value == null) return;
    for (const opt of sel.options) { if (String(opt.value) === String(value)) { opt.selected = true; break; } }
}

async function deleteCrop(id) {
    if (!confirm('¿Eliminar este cultivo?')) return;
    try {
        await apiFetch(`${API_BASE}crops/${id}/`, { method: 'DELETE' });
        loadCropTable();
    } catch (e) { if (e.message !== 'session_expired') alert('Error al eliminar.'); }
}

async function showCropModal() {
    document.getElementById('crop-form').reset();
    document.getElementById('cropModalLabel').textContent = 'Nuevo Cultivo';
    document.getElementById('crop-no-parcel-banner').classList.add('d-none');
    document.getElementById('crop-variety-hint').classList.add('d-none');
    const otherTypeInput = document.getElementById('crop-type-other');
    if (otherTypeInput) { otherTypeInput.value = ''; otherTypeInput.classList.add('d-none'); }
    try {
        const [typesRes, parcelsRes, employeesRes, suppliersRes, cyclesRes] = await Promise.all([
            apiFetch(`${API_BASE}types/`),
            apiFetch(API_PARCELS),
            apiFetch(API_EMPLOYEES).catch(() => null),
            apiFetch(API_SUPPLIERS).catch(() => null),
            apiFetch(`${API_BASE}cycles/`).catch(() => null),
        ]);
        const [types, parcels, employees, suppliers, cycles] = await Promise.all([
            typesRes.json(),
            parcelsRes.json(),
            employeesRes  ? employeesRes.json().catch(() => []) : Promise.resolve([]),
            suppliersRes  ? suppliersRes.json().catch(() => []) : Promise.resolve([]),
            cyclesRes     ? cyclesRes.json().catch(() => []) : Promise.resolve([]),
        ]);

        // Parcelas: primero la API directa; si viene vacía (p. ej. por tenant),
        // usar las parcelas referenciadas por los ciclos de cultivo.
        let parcelItems = extractList(parcels);
        if (!parcelItems.length) {
            const seen = new Set();
            extractList(cycles).forEach((cy) => {
                const pid = (cy.parcel && typeof cy.parcel === 'object') ? cy.parcel.id : cy.parcel;
                const pname = cy.parcel_name
                    || (cy.parcel && typeof cy.parcel === 'object' ? cy.parcel.name : '')
                    || (pid ? `Parcela ${pid}` : '');
                if (pid && !seen.has(pid)) {
                    seen.add(pid);
                    parcelItems.push({ id: pid, name: pname });
                }
            });
        }

        populateSelect('crop-type',         extractList(types),     'id', 'name',      'crop-type-hint',     '⚠ Sin tipos. Usa + para agregar.');
        addOtherOption('crop-type', '➕ Otro tipo (escribir)');
        if (otherTypeInput) otherTypeInput.classList.toggle('d-none', extractList(types).length > 0);
        populateSelect('crop-variety',       [],                     'id', 'name',      'crop-variety-hint',  'Selecciona primero el tipo para ver variedades.', null, false);
        populateSelect('crop-parcel',        parcelItems,            'id', 'name',      'crop-parcel-hint',   '⚠ Sin parcelas.', '/templates/parcels/parcels-dashboard.html');
        populateSelect('crop-manager',       extractList(employees), 'id', 'full_name', 'crop-manager-hint',  '⚠ Sin empleados. Usa + para agregar.');
        populateSelect('crop-seed-supplier', extractList(suppliers), 'id', 'name',      'crop-supplier-hint', '⚠ Sin proveedores. Usa + para agregar.');
        if (!parcelItems.length) {
            document.getElementById('crop-no-parcel-banner').classList.remove('d-none');
        }
        document.getElementById('crop-variety-hint').classList.remove('d-none');
    } catch (e) { if (e.message !== 'session_expired') console.error('Error opciones modal:', e); }
    if (!editingCropId) getCropModal().show();
}

function extractList(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.results)) return data.results;
    return [];
}

function populateSelect(selectId, items, valueKey, labelKey, hintId, emptyHint, linkHref, showHintOnEmpty = true) {
    const sel  = document.getElementById(selectId);
    const hint = hintId ? document.getElementById(hintId) : null;
    if (!sel) return;
    sel.innerHTML = '';
    if (!items.length) {
        const opt = document.createElement('option');
        opt.value = ''; opt.textContent = '— Sin opciones —'; sel.appendChild(opt);
        if (hint && emptyHint && showHintOnEmpty) {
            hint.innerHTML = linkHref ? `${emptyHint} <a href="${linkHref}">Ir →</a>` : emptyHint;
            hint.classList.remove('d-none');
        }
        return;
    }
    if (hint) hint.classList.add('d-none');
    const blankOpt = document.createElement('option');
    blankOpt.value = ''; blankOpt.textContent = '— Seleccionar —'; sel.appendChild(blankOpt);
    items.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item[valueKey];
        opt.textContent = item[labelKey] || `${item.first_name||''} ${item.last_name||''}`.trim() || String(item.id);
        sel.appendChild(opt);
    });
}

function addOtherOption(selectId, label) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    if (Array.from(sel.options).some(o => o.value === '__other__')) return;
    const opt = document.createElement('option');
    opt.value = '__other__';
    opt.textContent = label;
    sel.appendChild(opt);
}

async function loadVarieties(cropTypeId) {
    const sel  = document.getElementById('crop-variety');
    const hint = document.getElementById('crop-variety-hint');
    if (!sel) return;
    sel.innerHTML = '<option value="">Cargando...</option>';
    try {
        const res      = await apiFetch(`${API_VARIETY}?crop_type=${cropTypeId}`);
        const data     = await res.json();
        const varieties = extractList(data);
        populateSelect('crop-variety', varieties, 'id', 'name', 'crop-variety-hint', '⚠ Sin variedades. Usa + para agregar.');
        if (hint) hint.classList.toggle('d-none', varieties.length > 0);
    } catch (e) {
        if (e.message !== 'session_expired') { if (sel) sel.innerHTML = '<option value="">Error al cargar</option>'; }
    }
}

async function saveCrop(e) {
    e.preventDefault();
    const formData = new FormData(document.getElementById('crop-form'));
    const body = {};
    for (const [key, val] of formData.entries()) { if (key !== 'image' && val !== '') body[key] = val; }

    // Tipo de cultivo escrito por el usuario ("Otro"): crearlo y usarlo.
    const otherInput = document.getElementById('crop-type-other');
    const otherType = otherInput ? otherInput.value.trim() : '';
    if (otherType) {
        try {
            const tr = await apiFetch(`${API_BASE}types/`, {
                method: 'POST',
                body: JSON.stringify({ name: otherType })
            });
            if (tr.ok) {
                const t = await tr.json();
                body.crop_type = t.id;
            } else {
                // Puede existir ya: buscarlo por nombre y reutilizarlo.
                const listRes = await apiFetch(`${API_BASE}types/`);
                const list = extractList(await listRes.json().catch(() => []));
                const existing = list.find(t => (t.name || '').toLowerCase() === otherType.toLowerCase());
                if (existing) {
                    body.crop_type = existing.id;
                } else {
                    const err = await tr.json().catch(() => ({}));
                    alert('No se pudo crear el tipo de cultivo: ' + JSON.stringify(err));
                    return;
                }
            }
        } catch (err) {
            if (err.message !== 'session_expired') alert('Error creando el tipo de cultivo.');
            return;
        }
    } else if (body.crop_type === '__other__') {
        alert('Escribe el tipo de cultivo o selecciónalo de la lista.');
        return;
    }

    const url    = editingCropId ? `${API_BASE}crops/${editingCropId}/` : `${API_BASE}crops/`;
    const method = editingCropId ? 'PUT' : 'POST';
    try {
        const res = await apiFetch(url, { method, body: JSON.stringify(body) });
        if (res.ok) { getCropModal().hide(); editingCropId = null; loadCropTable(); }
        else { const err = await res.json().catch(() => ({})); alert('Error al guardar: ' + JSON.stringify(err)); }
    } catch (e) { if (e.message !== 'session_expired') alert('Error de red al guardar.'); }
}

// ─── Mini-modal: Tipo ────────────────────────────────────────────────────────
function openAddTypeModal() {
    document.getElementById('new-type-name').value = '';
    document.getElementById('new-type-desc').value  = '';
    getAddTypeModal().show();
}
async function saveNewType() {
    const name = document.getElementById('new-type-name').value.trim();
    if (!name) { alert('Nombre obligatorio.'); return; }
    try {
        const res = await apiFetch(`${API_BASE}types/`, {
            method: 'POST',
            body: JSON.stringify({ name, description: document.getElementById('new-type-desc').value.trim() })
        });
        if (res.ok) {
            const tipo = await res.json();
            getAddTypeModal().hide();
            const sel = document.getElementById('crop-type');
            const opt = document.createElement('option'); opt.value = tipo.id; opt.textContent = tipo.name;
            sel.appendChild(opt); sel.value = tipo.id;
            sel.dispatchEvent(new Event('change'));
        } else { const err = await res.json().catch(() => ({})); alert('Error: ' + JSON.stringify(err)); }
    } catch (e) { if (e.message !== 'session_expired') alert('Error de red.'); }
}

// ─── Mini-modal: Variedad ────────────────────────────────────────────────────
function openAddVarietyModal() {
    const typeId = document.getElementById('crop-type').value;
    if (!typeId) { alert('Selecciona primero el tipo de cultivo.'); return; }
    document.getElementById('add-variety-type-label').textContent = 'Para: ' + (document.getElementById('crop-type').selectedOptions[0]?.text || '');
    document.getElementById('new-variety-name').value = '';
    document.getElementById('new-variety-days').value  = '';
    getAddVarietyModal().show();
}
async function saveNewVariety() {
    const typeId = document.getElementById('crop-type').value;
    const name   = document.getElementById('new-variety-name').value.trim();
    const days   = document.getElementById('new-variety-days').value;
    if (!name) { alert('Nombre obligatorio.'); return; }
    try {
        const res = await apiFetch(API_VARIETY, {
            method: 'POST',
            body: JSON.stringify({ name, crop_type: parseInt(typeId), cycle_days: days || null })
        });
        if (res.ok) {
            const v = await res.json();
            getAddVarietyModal().hide();
            const sel = document.getElementById('crop-variety');
            const opt = document.createElement('option'); opt.value = v.id; opt.textContent = v.name;
            sel.appendChild(opt); sel.value = v.id;
        } else { const err = await res.json().catch(() => ({})); alert('Error: ' + JSON.stringify(err)); }
    } catch (e) { if (e.message !== 'session_expired') alert('Error de red.'); }
}

// ─── Mini-modal: Empleado ────────────────────────────────────────────────────
function openAddEmployeeModal() {
    ['new-emp-id','new-emp-fname','new-emp-lname','new-emp-addr','new-emp-phone','new-emp-hire'].forEach(id => { document.getElementById(id).value = ''; });
    getAddEmployeeModal().show();
}
async function saveNewEmployee() {
    const body = {
        identification_number: document.getElementById('new-emp-id').value.trim(),
        first_name: document.getElementById('new-emp-fname').value.trim(),
        last_name: document.getElementById('new-emp-lname').value.trim(),
        address: document.getElementById('new-emp-addr').value.trim(),
        phone: document.getElementById('new-emp-phone').value.trim(),
        date_of_hire: document.getElementById('new-emp-hire').value,
    };
    if (!body.identification_number || !body.first_name || !body.last_name) { alert('Cédula, nombre y apellido obligatorios.'); return; }
    try {
        const res = await apiFetch(API_EMPLOYEES, { method: 'POST', body: JSON.stringify(body) });
        if (res.ok) {
            const emp = await res.json();
            getAddEmployeeModal().hide();
            const sel = document.getElementById('crop-manager');
            const opt = document.createElement('option'); opt.value = emp.id; opt.textContent = `${emp.first_name} ${emp.last_name}`;
            sel.appendChild(opt); sel.value = emp.id;
        } else { const err = await res.json().catch(() => ({})); alert('Error: ' + JSON.stringify(err)); }
    } catch (e) { if (e.message !== 'session_expired') alert('Error de red.'); }
}

// ─── Mini-modal: Proveedor ───────────────────────────────────────────────────
function openAddSupplierModal() {
    ['new-supplier-name','new-supplier-phone','new-supplier-email'].forEach(id => { document.getElementById(id).value = ''; });
    getAddSupplierModal().show();
}
async function saveNewSupplier() {
    const body = {
        name: document.getElementById('new-supplier-name').value.trim(),
        phone: document.getElementById('new-supplier-phone').value.trim(),
        email: document.getElementById('new-supplier-email').value.trim(),
    };
    if (!body.name) { alert('Nombre obligatorio.'); return; }
    try {
        const res = await apiFetch(API_SUPPLIERS, { method: 'POST', body: JSON.stringify(body) });
        if (res.ok) {
            const s = await res.json();
            getAddSupplierModal().hide();
            const sel = document.getElementById('crop-seed-supplier');
            const opt = document.createElement('option'); opt.value = s.id; opt.textContent = s.name;
            sel.appendChild(opt); sel.value = s.id;
        } else { const err = await res.json().catch(() => ({})); alert('Error: ' + JSON.stringify(err)); }
    } catch (e) { if (e.message !== 'session_expired') alert('Error de red.'); }
}

// ─── Init ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadCropTable();
    document.getElementById('btn-new-crop')?.addEventListener('click', () => { editingCropId = null; showCropModal(); });
    document.getElementById('btn-new-crop-empty')?.addEventListener('click', () => { editingCropId = null; showCropModal(); });
    document.getElementById('crop-form')?.addEventListener('submit', saveCrop);
    document.getElementById('crop-type')?.addEventListener('change', (e) => {
        const other = document.getElementById('crop-type-other');
        if (other) other.classList.toggle('d-none', e.target.value !== '__other__');
        if (e.target.value && e.target.value !== '__other__') {
            loadVarieties(e.target.value);
        } else {
            populateSelect('crop-variety', [], 'id', 'name', 'crop-variety-hint', 'Selecciona primero el tipo.', null, true);
            document.getElementById('crop-variety-hint').classList.remove('d-none');
        }
    });
    document.getElementById('crop-type-other')?.addEventListener('input', (e) => {
        const sel = document.getElementById('crop-type');
        if (sel && e.target.value.trim()) sel.value = '__other__';
    });
    document.getElementById('btn-add-type')?.addEventListener('click', openAddTypeModal);
    document.getElementById('btn-add-variety')?.addEventListener('click', openAddVarietyModal);
    document.getElementById('btn-add-employee')?.addEventListener('click', openAddEmployeeModal);
    document.getElementById('btn-add-supplier')?.addEventListener('click', openAddSupplierModal);
    document.getElementById('btn-save-type')?.addEventListener('click', saveNewType);
    document.getElementById('btn-save-variety')?.addEventListener('click', saveNewVariety);
    document.getElementById('btn-save-employee')?.addEventListener('click', saveNewEmployee);
    document.getElementById('btn-save-supplier')?.addEventListener('click', saveNewSupplier);
});

window.showCropDetail = showCropDetail;
window.editCrop       = editCrop;
window.deleteCrop     = deleteCrop;
