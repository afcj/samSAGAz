let currentFaction = '';
let currentWarband = '';
let factionData = {};
let activeSlots = [];
let unitStates = {}; // Persistence: { slotIdx: { cat, equip, count } }

const factionSelect = document.getElementById('faction-select');
const warbandSelect = document.getElementById('warband-select');
const warbandContainer = document.getElementById('warband-selector-container');
const unitsContainer = document.getElementById('units-container');
const armyBuilder = document.getElementById('army-builder');
const welcomeMessage = document.getElementById('welcome-message');
const kpiPanel = document.getElementById('kpi-panel');
const totalPointsEl = document.getElementById('total-points');
const sagaDiceEl = document.getElementById('saga-dice');
const magicPoolEl = document.getElementById('magic-pool');
const addUnitBtn = document.getElementById('add-unit-button');
const pendingInfoEl = document.getElementById('pending-selection-info');

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatFraction(val) {
    if (typeof val === 'string') {
        return val
            .replace(/\b1\/2\b/g, '½')
            .replace(/\b1\/3\b/g, '⅓')
            .replace(/\b2\/3\b/g, '⅔');
    }
    if (val === 0.5) return '½';
    if (val !== null && Math.abs(val - 1 / 3) < 0.001) return '⅓';
    if (val !== null && Math.abs(val - 2 / 3) < 0.001) return '⅔';
    return val;
}

// ── Configuration & Constraints ──────────────────────────────────────────────

const spellEmojis = {
    // Luz ☀️
    "Cegado": "☀️", "Quemadura": "☀️", "Desterrado": "☀️", "Escudo de Luz": "☀️", "Lanza de Luz": "☀️", "Imposición de manos": "☀️",
    // Tierra 🌿
    "Crisálida": "🌿", "Transformación": "🌿", "Proeza animal": "🌿", "Muro de espinas": "🌿", "Maleza asfixiante": "🌿", "Despertar frondoso": "🌿",
    // Metal ⚔️
    "Hojas cortantes": "⚔️", "Avivar la furia": "⚔️", "Violencia": "⚔️", "Fortalecer": "⚔️", "Corrosión": "⚔️", "Ritos de batalla": "⚔️",
    // Tiempo ⌛
    "Decadencia": "⌛", "Ralentizar el tiempo": "⌛", "Envejecimiento": "⌛", "Erosión": "⌛", "Precognición": "⌛", "Ráfaga": "⌛",
    // Muerte 💀
    "Drenar vida": "💀", "Sombras": "💀", "Ritual": "💀", "Erupciones": "💀", "Plaga": "💀", "Pesadillas": "💀",
    // Energía ⚡
    "Rayo": "⚡", "Barrera Elemental": "⚡", "Aliento": "⚡", "Transmutación": "⚡", "Tempestad": "⚡", "Niebla": "⚡"
};

function formatSpell(spellName) {
    if (!spellName) return '';
    const emoji = spellEmojis[spellName];
    return emoji ? `${emoji} ${spellName}` : spellName;
}

const categoryDefaults = {
    'Guerreros': { min: 4, max: 12, default: 8, locked: false },
    'Levas': { min: 4, max: 12, default: 12, locked: false },
    'Descerebrados': { min: 12, max: 24, default: 20, locked: false },
    'Criaturas': { min: 2, max: 6, default: 2, locked: false },
    'Equipo de Destrucción': { min: 1, max: 1, default: 1, locked: true },
    'Guardias': { min: 4, max: 12, default: 4, locked: false },
    'Señor': { min: 1, max: 1, default: 1, locked: true },
    'Nigromante': { min: 1, max: 1, default: 1, locked: true },
    'Monstruo': { min: 1, max: 1, default: 1, locked: true },
    'Lugarteniente': { min: 1, max: 1, default: 1, locked: true },
    'Capitán': { min: 1, max: 1, default: 1, locked: true },
    'Hechicero': { min: 1, max: 1, default: 1, locked: true },
    'Conjurador': { min: 1, max: 1, default: 1, locked: true },
    'Alquimista': { min: 1, max: 1, default: 1, locked: true },
    'Campeón': { min: 1, max: 1, default: 1, locked: true },
    'Paladín': { min: 1, max: 1, default: 1, locked: true },
    'Carro de Guerra': { min: 1, max: 1, default: 1, locked: true },
    'Máquina de Guerra': { min: 1, max: 1, default: 1, locked: true },
    'Sacerdote': { min: 1, max: 1, default: 1, locked: true }
};

const legendaryMap = {
    'El Cónclave': 'El Cónclave',
    'La Increíble y Extraordinaria Máquina': 'La Increíble y Extraordinaria Máquina',
    'El Cazador': 'El Cazador y la Gran Caza',
    'Cambiapieles': 'Los Cambiapieles',
    'Espectros': 'Espectros',
    'Los Cuatro Jinetes': 'Los Cuatro Jinetes del Apocalipsis',
    'Monstruo de Guerra': 'Monstruo de Guerra',
    'Berserkers': 'Los Berserkers',
    'El Archidemonio': 'El Archidemonio',
    'El Avatar': 'El Avatar',
    'La Excavadora': 'La Excavadora',
    'Aberración Mutante': 'La Aberración Mutante'
};

function isLegendary(catClean, equipClean) {
    if (legendaryMap[catClean]) return legendaryMap[catClean];
    if (equipClean && legendaryMap[equipClean]) return legendaryMap[equipClean];
    return null;
}

function isMercenario(catClean) {
    return catClean === 'Sacerdote';
}

function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `⚠️ ${message}`;
    container.appendChild(toast);

    // Trigger layout before adding class for animation
    void toast.offsetWidth;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4500);
}

function checkFactionConstraints(proposedSlotIdx, proposedCat, proposedEquip, proposedCount) {
    if (!proposedCat) return null;

    // build a mock full army state
    const army = [];
    Object.keys(unitStates).forEach(idx => {
        if (Number(idx) === proposedSlotIdx) {
            army.push({ cat: proposedCat.replace(/_/g, ' '), equip: proposedEquip, count: proposedCount });
        } else {
            const s = unitStates[idx];
            if (s.cat) army.push({ cat: s.cat.replace(/_/g, ' '), equip: s.equip, count: s.count });
        }
    });

    const countCat = (catRaw) => army.filter(u => u.cat === catRaw).length;

    // Global Constraints
    if (countCat('Lugarteniente') > 1) return `Máximo 1 Lugarteniente por banda.`;

    // Mercenaries point constraint
    let totalArmyPoints = 0;
    let mercArmyPoints = 0;
    army.forEach(u => {
        const uClean = u.cat.replace(/_/g, ' ');
        let lookupKey = u.cat + (u.equip === '_' || !u.equip ? '_' : u.equip);
        let stats = (factionData.unit_stats || {})[lookupKey] || (factionData.unit_stats || {})[u.cat + '_'];
        if (stats) {
            let pts = u.count * parseFloat(stats.cost || 0);
            totalArmyPoints += pts;
            if (isMercenario(uClean)) mercArmyPoints += pts;
        }
    });
    if (totalArmyPoints > 0 && mercArmyPoints > totalArmyPoints / 2) {
        return "Nunca puedes gastar más de la mitad de tus puntos de Banda en unidades mercenarias.";
    }

    // Sacerdote Mount Constraint
    const hasWarlordMount = army.some(u => 
        (u.cat === 'Señor' || u.cat === 'Nigromante') && 
        u.equip && u.equip.includes('Montura')
    );
    const sacerdotWithMount = army.find(u => u.cat === 'Sacerdote' && u.equip && u.equip.includes('Montura'));
    if (sacerdotWithMount && !hasWarlordMount) {
        return "El Sacerdote solo puede equipar Montura si el Señor de la banda también lleva una Montura activa.";
    }

    const legendaryCounts = {};
    army.forEach(u => {
        const eqClean = u.equip ? u.equip.replace(/_/g, ' ') : '';
        const legName = isLegendary(u.cat, eqClean);
        if (legName) {
            legendaryCounts[legName] = (legendaryCounts[legName] || 0) + 1;
        }
    });

    for (const [name, count] of Object.entries(legendaryCounts)) {
        if (count > 1) return `La unidad Legendaria "${name}" es única y solo puede llevarse una vez por banda.`;
    }

    // Faction rules
    if (currentFaction === 'Pueblos Subterráneos') {
        if (countCat('Equipo de Destrucción') > 2) return "Máximo 2 Equipos de Destrucción permitidos.";
        if (countCat('Monstruo') > 1) return "Máximo 1 Monstruo permitido.";
        if (countCat('Criaturas') > 1) return "Máximo 1 unidad de Criaturas permitida.";
        if (countCat('Máquina de Guerra') > 2) return "Máximo 2 Máquinas de Guerra permitidas.";
    }

    if (currentFaction === 'Otros Mundos') {
        if (countCat('Monstruo') > 3) return "Máximo 3 Monstruos permitidos.";
        if (countCat('Criaturas') > 2) return "Máximo 2 unidades de Criaturas permitidas.";

        const totalGuerreros = countCat('Guerreros');
        const cazadoresGuerreros = army.filter(u => u.cat === 'Guerreros' && u.equip === 'Cazadores').length;
        if (totalGuerreros > 0 && cazadoresGuerreros > Math.floor(totalGuerreros / 2)) {
            return `Solo puedes equipar con Cazadores a la mitad de tus unidades de Guerreros.`;
        }
    }

    if (currentFaction === 'La Horda') {
        if (countCat('Monstruo') > 1) return "Máximo 1 Monstruo permitido.";
        if (countCat('Máquina de Guerra') > 1) return "Máximo 1 Máquina de Guerra permitida.";
        if (countCat('Carro de Guerra') > 2) return "Máximo 2 Carros de Guerra permitidos.";
    }

    if (currentFaction === 'Legiones de No Muertos' || currentFaction === 'Legiones No Muertas') {
        if (countCat('Monstruo') > 1) return "Máximo 1 Monstruo permitido.";
        if (countCat('Máquina de Guerra') > 1) return "Máximo 1 Máquina de Guerra permitida.";
        if (countCat('Criaturas') > 1) return "Máximo 1 unidad de Criaturas permitida.";

        let descPuntos = 0;
        let restPuntos = 0;
        army.forEach(u => {
            let div = 1;
            switch (u.cat) {
                case 'Guerreros': div = 8; break;
                case 'Levas': div = 12; break;
                case 'Descerebrados': div = 20; break;
                case 'Guardias': div = 4; break;
                case 'Criaturas': div = 2; break;
            }
            const pts = Math.ceil(u.count / div);
            if (u.cat === 'Descerebrados') descPuntos += pts;
            else restPuntos += pts;
        });
        if (descPuntos > 0 && descPuntos > restPuntos) {
            return `Los puntos gastados en Descerebrados (${descPuntos}) no pueden superar a los del resto de la banda (${restPuntos}).`;
        }
    }

    if (currentFaction === 'Señores de la Naturaleza') {
        if (countCat('Monstruo') > 2) return "Máximo 2 Monstruos permitidos.";
        const levasEnjambre = army.filter(u => u.cat === 'Levas' && u.equip === 'Enjambre').length;
        if (levasEnjambre > 1) return "Máximo 1 unidad de Levas con Enjambre permitida.";
    }

    if (currentFaction === 'Grandes Reinos') {
        if (countCat('Monstruo') > 1) return "Máximo 1 Monstruo permitido.";
        if (countCat('Criaturas') > 1) return "Máximo 1 unidad de Criaturas permitida.";
        if (countCat('Máquina de Guerra') > 1) return "Máximo 1 Máquina de Guerra permitida.";
        if (countCat('Paladín') > 2) return "Máximo 2 Paladines permitidos.";
    }

    return null; // Passes validation
}

// ── Custom Confirm Modals ────────────────────────────────────────────────────

const confirmModal = document.getElementById('confirm-modal');
const confirmOkBtn = document.getElementById('confirm-ok');
const confirmCancelBtn = document.getElementById('confirm-cancel');

function showConfirm() {
    return new Promise((resolve) => {
        confirmModal.classList.add('active');

        function onOk() { close(); resolve(true); }
        function onCancel() { close(); resolve(false); }
        function close() {
            confirmModal.classList.remove('active');
            confirmOkBtn.removeEventListener('click', onOk);
            confirmCancelBtn.removeEventListener('click', onCancel);
        }

        confirmOkBtn.addEventListener('click', onOk);
        confirmCancelBtn.addEventListener('click', onCancel);
    });
}

function showWarlordModal(options) {
    return new Promise(resolve => {
        const modal = document.getElementById('warlord-modal');
        const optionsContainer = document.getElementById('warlord-options');
        optionsContainer.innerHTML = '';

        optionsContainer.style.display = 'flex';
        optionsContainer.style.gap = '1rem';
        optionsContainer.style.justifyContent = 'center';
        optionsContainer.style.marginTop = '2rem';

        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'btn-primary';
            btn.textContent = opt;
            if (opt === 'Nigromante') {
                btn.style.background = 'var(--accent)';
                btn.style.color = 'white';
                btn.style.border = 'none';
            }
            btn.onclick = () => {
                modal.classList.remove('active');
                resolve(opt);
            };
            optionsContainer.appendChild(btn);
        });

        modal.classList.add('active');

        const closeBtn = document.querySelector('#warlord-modal .btn-close');
        if (closeBtn) {
            closeBtn.onclick = () => {
                modal.classList.remove('active');
                resolve(null);
            };
        }
    });
}

// ── Guard helpers ────────────────────────────────────────────────────────────

function hasUnits() { return activeSlots.length > 0; }

function updateAddButtonVisibility() {
    const ready = currentFaction && currentWarband;
    addUnitBtn.classList.toggle('hidden', !ready);
    if (pendingInfoEl) pendingInfoEl.classList.toggle('hidden', !!ready);
}

function clearUnits() {
    activeSlots = [];
    unitStates = {};
    renderUnits();
    calculate();
}

function addUnitSlot(preselectedCat = null) {
    if (!currentFaction || !currentWarband) return;
    let nextSlot = -1;
    for (let i = 4; i <= 30; i++) {
        if (!activeSlots.includes(i)) { nextSlot = i; activeSlots.push(i); break; }
    }
    if (nextSlot !== -1) {
        let count = 0;
        if (preselectedCat) {
            const cleanCat = preselectedCat.replace(/_/g, ' ');
            const defs = categoryDefaults[cleanCat] || { default: 0 };
            count = defs.default;
        }

        const error = checkFactionConstraints(nextSlot, preselectedCat, '', count);
        if (error) {
            showToast(error);
            return;
        }

        unitStates[nextSlot] = {
            cat: preselectedCat || '',
            equip: '',
            count: count,
            spells: ['', '', '']
        };
        renderUnits();
        calculate();
    }
}

async function autoAddWarlord() {
    clearUnits(); // ensure empty list
    let warlordType = 'Señor';

    if (currentFaction === 'Legiones de No Muertos' || currentFaction === 'Legiones No Muertas') {
        warlordType = await showWarlordModal(['Señor', 'Nigromante']);
        if (!warlordType) {
            // User cancelled Modal
            warbandSelect.value = '';
            currentWarband = '';
            updateAddButtonVisibility();
            return;
        }
    }

    addUnitSlot(warlordType);
    updateAddButtonVisibility();
}

// ── Initialization ───────────────────────────────────────────────────────────

async function init() {
    console.log('App Initializing (v1.1.0)...');
    try {
        const res = await fetch('/api/factions');
        const factions = await res.json();
        factions.forEach(f => {
            if (f.includes('(2)') || f === '_metadata') return;
            const option = document.createElement('option');
            option.value = f;
            option.textContent = f;
            factionSelect.appendChild(option);
        });
    } catch (err) {
        console.error('Error in init Fetch:', err);
    }

    addUnitBtn.onclick = () => addUnitSlot();

    updateAddButtonVisibility();
}

// ── Faction selector ─────────────────────────────────────────────────────────

let prevFaction = '';

factionSelect.addEventListener('change', async (e) => {
    const newFaction = e.target.value;
    if (!newFaction) return;

    if (hasUnits()) {
        const ok = await showConfirm();
        if (!ok) { factionSelect.value = prevFaction; return; }
    }

    prevFaction = newFaction;
    currentFaction = newFaction;
    currentWarband = '';

    welcomeMessage.classList.add('hidden');
    armyBuilder.classList.remove('hidden');
    kpiPanel.classList.remove('hidden');

    try {
        const res = await fetch(`/api/faction/${encodeURIComponent(currentFaction)}`);
        factionData = await res.json();

        const warbands = (factionData.warbands || ['NA']).filter(w => w && w.trim());

        warbandSelect.innerHTML = '<option value="" disabled selected>Selecciona...</option>';
        warbands.forEach(lw => {
            const opt = document.createElement('option');
            opt.value = lw;
            opt.textContent = lw.replace(/_/g, ' ');
            warbandSelect.appendChild(opt);
        });

        warbandContainer.classList.toggle('hidden', warbands.length <= 1);

        if (warbands.length === 1) {
            warbandSelect.value = warbands[0];
            currentWarband = warbands[0];
            await autoAddWarlord();
        } else {
            clearUnits();
            updateAddButtonVisibility();
        }
    } catch (err) {
        console.error('Error loading faction details:', err);
    }
});

// ── Warband selector ─────────────────────────────────────────────────────────

let prevWarband = '';

warbandSelect.addEventListener('change', async (e) => {
    const newWarband = e.target.value;
    if (!newWarband) return;

    if (hasUnits()) {
        const ok = await showConfirm();
        if (!ok) { warbandSelect.value = prevWarband; return; }
    }

    prevWarband = newWarband;
    currentWarband = newWarband;
    await autoAddWarlord();
});

// ── Render ───────────────────────────────────────────────────────────────────

function renderUnits() {
    if (!unitsContainer) return;
    unitsContainer.innerHTML = '';

    // Find if a warlord was already chosen somewhere.
    const usedWarlords = Object.values(unitStates)
        .filter(s => s.cat)
        .map(s => s.cat.replace(/_/g, ' '))
        .filter(c => c === 'Señor' || c === 'Nigromante');

    activeSlots.forEach((slotIdx, i) => {
        const state = unitStates[slotIdx] || { cat: '', equip: '', count: 0 };
        const currentlySelectedCatClean = state.cat ? state.cat.replace(/_/g, ' ') : '';

        const card = document.createElement('div');
        card.className = 'unit-card';
        card.style.setProperty('--i', i);

        const info = document.createElement('div');
        info.className = 'unit-info';

        // Disable delete for Warlord
        const isWarlordUnitInitial = (currentlySelectedCatClean === 'Señor' || currentlySelectedCatClean === 'Nigromante');

        info.innerHTML = `
            <span class="label">
                <span class="unit-number">${slotIdx - 3}</span>
                <span class="unit-icons" id="icons-${slotIdx}">${isWarlordUnitInitial ? '👑' : ''}</span>
            </span>
            <div class="unit-stats-summary" id="stats-${slotIdx}"></div>
        `;
        card.appendChild(info);

        const inputsDiv = document.createElement('div');
        inputsDiv.className = 'input-group';

        const unitSelect = document.createElement('select');
        unitSelect.className = 'category-select';
        unitSelect.dataset.cell = `D${slotIdx}`;
        unitSelect.innerHTML = '<option value="">- Categoría -</option>';

        const tree = factionData.rule_tree || {};
        const warbandTree = tree[currentWarband] || tree['NA'] || {};
        const availableCategories = Object.keys(warbandTree).filter(cat => cat && cat.trim());

        availableCategories.forEach(cat => {
            const catClean = cat.replace(/_/g, ' ');

            // Warlord uniqueness rule
            if (catClean === 'Señor' || catClean === 'Nigromante') {
                if (usedWarlords.length > 0 && catClean !== currentlySelectedCatClean && !isWarlordUnitInitial) return;
                if (isWarlordUnitInitial && catClean !== currentlySelectedCatClean) return;
            }

            const displayCat = legendaryMap[catClean] || catClean;

            const o = document.createElement('option');
            o.value = cat;
            o.textContent = displayCat;
            if (cat === state.cat) o.selected = true;
            unitSelect.appendChild(o);
        });

        if (isWarlordUnitInitial) {
            unitSelect.disabled = true;
            unitSelect.style.cursor = 'not-allowed';
            unitSelect.title = "El Señor de la Guerra es obligatorio y no puede cambiarse.";
        }

        const equipSelect = document.createElement('select');
        equipSelect.className = 'equip-select';
        equipSelect.dataset.cell = `F${slotIdx}`;
        equipSelect.innerHTML = '<option value="">- Opciones -</option>'; // Re-labeled

        const populateEquip = (cat, selectedEquip) => {
            equipSelect.innerHTML = '<option value="">- Opciones -</option>';
            const equips = (warbandTree[cat] || []).filter(eq => eq && eq.trim() && eq !== '_');

            if (equips.length === 0) {
                equipSelect.style.display = 'none';
                return;
            } else {
                equipSelect.style.display = 'block';
            }

            equips.forEach(eq => {
                const cleanEq = eq.replace(/_/g, ' ');
                const displayEq = legendaryMap[cleanEq] || cleanEq;

                const o = document.createElement('option');
                o.value = eq;
                o.textContent = displayEq;
                if (eq === selectedEquip) o.selected = true;
                equipSelect.appendChild(o);
            });
        };

        const estandarteLabel = document.createElement('label');
        estandarteLabel.className = 'estandarte-label';
        estandarteLabel.style.display = 'none';
        estandarteLabel.style.marginLeft = '0.5rem';
        estandarteLabel.style.fontSize = '0.9rem';
        estandarteLabel.style.alignItems = 'center';
        estandarteLabel.style.gap = '0.3rem';
        estandarteLabel.style.cursor = 'pointer';
        estandarteLabel.innerHTML = `<input type="checkbox" class="estandarte-cb"> 🚩 Estandarte de Batalla`;
        const estandarteCb = estandarteLabel.querySelector('input');

        estandarteCb.onchange = (e) => {
            if (e.target.checked) {
                let isTaken = false;
                Object.keys(unitStates).forEach(idx => {
                    if (idx !== slotIdx.toString() && unitStates[idx].estandarte) isTaken = true;
                });
                if (isTaken) {
                    showToast("Solo puede llevarse un Estandarte de Batalla por banda.");
                    e.target.checked = false;
                    return;
                }
            }
            state.estandarte = e.target.checked;
            updateDetails();
            calculate();
        };

        const updateDetails = () => {
            const cat = unitSelect.value;
            const equip = equipSelect.value;
            const statsContainer = document.getElementById(`stats-${slotIdx}`);

            if (!cat) { statsContainer.innerHTML = ''; return; }

            let lookupKey = cat + (equip === '_' || !equip ? '_' : equip);
            let stats = (factionData.unit_stats || {})[lookupKey];
            if (!stats) stats = (factionData.unit_stats || {})[cat + '_'];

            const catClean = cat.replace(/_/g, ' ');
            const equipClean = equip ? equip.replace(/_/g, ' ') : '';
            const legName = isLegendary(catClean, equipClean);
            const isMerc = isMercenario(catClean);

            if (legName || isMerc) {
                card.classList.add('legendary-card');
                let badge = card.querySelector('.legendary-badge');
                if (!badge) {
                    badge = document.createElement('div');
                    badge.className = 'legendary-badge';
                    card.appendChild(badge);
                }
                badge.innerHTML = isMerc ? '💎 Mercenario' : '⭐ Legendaria';
            } else {
                card.classList.remove('legendary-card');
                const badge = card.querySelector('.legendary-badge');
                if (badge) badge.remove();
            }

            let canHaveEstandarte = false;
            if (!legName && !isMerc) {
                if (catClean === 'Señor' && !equipClean.startsWith('Montura: Bestia')) canHaveEstandarte = true;
                if (catClean === 'Guardias' || catClean === 'Guerreros') canHaveEstandarte = true;
            }

            if (canHaveEstandarte) {
                estandarteLabel.style.display = 'inline-flex';
                estandarteCb.checked = !!state.estandarte;
            } else {
                estandarteLabel.style.display = 'none';
                state.estandarte = false;
                estandarteCb.checked = false;
            }

            const iconsEl = document.getElementById(`icons-${slotIdx}`);
            if (iconsEl) {
                const isWarlord = (catClean === 'Señor' || catClean === 'Nigromante');
                iconsEl.innerHTML = (isWarlord ? '👑 ' : '') + (state.estandarte ? '🚩' : '');
            }

            if (stats) {
                let displayAgg = stats.agg;
                if (state.estandarte && catClean === 'Señor') {
                    displayAgg = "5 (1)";
                }
                
                statsContainer.innerHTML = `
                    <div class="stat-pill" title="Armadura">🛡️ <span>${formatFraction(stats.armor)}</span></div>
                    <div class="stat-pill" title="Agresividad">⚔️ <span>${formatFraction(displayAgg)}</span></div>
                    <div class="stat-rules">${formatFraction(stats.rules)}</div>
                `;

                // --- Magic System injection ---
                if (stats.rules.includes('Magia')) {
                    const magicDiv = document.createElement('div');
                    magicDiv.className = 'magic-selectors';
                    magicDiv.innerHTML = '<div class="magic-header" style="grid-column: 1 / -1">✨ Hechizos</div>';

                    const factionSpells = factionData.spells || [];

                    for (let sIdx = 0; sIdx < 3; sIdx++) {
                        const sSelect = document.createElement('select');
                        sSelect.className = 'magic-select';
                        sSelect.innerHTML = `<option value="">- Hechizo ${sIdx + 1} -</option>`;

                        factionSpells.forEach(spell => {
                            const opt = document.createElement('option');
                            opt.value = spell;
                            opt.textContent = formatSpell(spell);
                            if (state.spells && state.spells[sIdx] === spell) opt.selected = true;
                            sSelect.appendChild(opt);
                        });

                        sSelect.onchange = (e) => {
                            const val = e.target.value;
                            if (val) {
                                // Check uniqueness across army
                                let isTaken = false;
                                Object.keys(unitStates).forEach(idx => {
                                    const otherState = unitStates[idx];
                                    if (otherState.spells) {
                                        otherState.spells.forEach((otherSpell, otherSIdx) => {
                                            if (otherSpell === val && (idx !== slotIdx.toString() || otherSIdx !== sIdx)) {
                                                isTaken = true;
                                            }
                                        });
                                    }
                                });

                                if (isTaken) {
                                    showToast(`El hechizo "${val}" ya ha sido seleccionado en esta banda.`);
                                    e.target.value = state.spells[sIdx] || '';
                                    return;
                                }
                            }
                            if (!state.spells) state.spells = ['', '', ''];
                            state.spells[sIdx] = val;
                            calculate();
                        };
                        magicDiv.appendChild(sSelect);
                    }
                    statsContainer.appendChild(magicDiv);
                }
            } else {
                statsContainer.innerHTML = '';
            }
        };

        const counterDiv = document.createElement('div');
        counterDiv.className = 'counter';
        const btnMinus = document.createElement('button');
        btnMinus.innerHTML = '&minus;';
        const countInput = document.createElement('input');
        countInput.type = 'number';
        countInput.value = state.count;
        countInput.dataset.cell = `H${slotIdx}`;
        const btnPlus = document.createElement('button');
        btnPlus.innerHTML = '&plus;';

        const applyDefaultLocksAndLimits = (catClean, currentCount) => {
            const defs = categoryDefaults[catClean] || { min: 0, max: 99, default: 0, locked: false };

            // Legendary forces size 1 and locked
            const equipClean = state.equip ? state.equip.replace(/_/g, ' ') : '';
            const isLeg = isLegendary(catClean, equipClean);
            const isMerc = isMercenario(catClean);

            if (isLeg || isMerc) {
                defs.min = 1;
                defs.max = 1;
                defs.locked = true;
                if (state.count !== 1) {
                    state.count = 1;
                    countInput.value = 1;
                }
            }

            countInput.min = defs.min;
            countInput.max = defs.max;

            const isAtMin = currentCount <= defs.min;
            const isAtMax = currentCount >= defs.max;

            countInput.disabled = defs.locked;
            btnMinus.disabled = defs.locked || isAtMin;
            btnPlus.disabled = defs.locked || isAtMax;

            if (defs.locked) {
                countInput.style.opacity = '0.5';
                btnMinus.style.opacity = '0.5';
                btnPlus.style.opacity = '0.5';
                btnMinus.style.cursor = 'not-allowed';
                btnPlus.style.cursor = 'not-allowed';
            } else {
                countInput.style.opacity = '1';
                btnMinus.style.opacity = isAtMin ? '0.2' : '1';
                btnPlus.style.opacity = isAtMax ? '0.2' : '1';
                btnMinus.style.cursor = isAtMin ? 'not-allowed' : 'pointer';
                btnPlus.style.cursor = isAtMax ? 'not-allowed' : 'pointer';
            }
        };

        // --- Category Change Logic ---
        unitSelect.onchange = (e) => {
            const newCat = e.target.value;
            const catClean = newCat.replace(/_/g, ' ');
            const defs = categoryDefaults[catClean] || { default: 0, locked: false };

            const error = checkFactionConstraints(slotIdx, newCat, '', defs.default);
            if (error) {
                showToast(error);
                e.target.value = state.cat;
                return;
            }

            state.cat = newCat;
            state.equip = '';
            state.count = defs.default;
            countInput.value = state.count;

            populateEquip(state.cat, '');
            applyDefaultLocksAndLimits(catClean, state.count);
            updateDetails();
            calculate();
        };

        // --- Equipment Change Logic ---
        equipSelect.onchange = (e) => {
            const newEquip = e.target.value;
            const error = checkFactionConstraints(slotIdx, state.cat, newEquip, state.count);
            if (error) {
                showToast(error);
                e.target.value = state.equip; // Revert
                return;
            }

            state.equip = newEquip;
            updateDetails();
            calculate();
        };

        // --- Counter Plus/Minus Logic ---
        btnMinus.onclick = () => {
            if (countInput.disabled || btnMinus.disabled) return;
            const newCount = parseInt(countInput.value) - 1;
            const error = checkFactionConstraints(slotIdx, state.cat, state.equip, newCount);
            if (error) { showToast(error); return; }
            countInput.value = newCount;
            state.count = newCount;
            applyDefaultLocksAndLimits(currentlySelectedCatClean, state.count);
            calculate();
        };

        btnPlus.onclick = () => {
            if (countInput.disabled || btnPlus.disabled) return;
            const newCount = parseInt(countInput.value) + 1;
            const error = checkFactionConstraints(slotIdx, state.cat, state.equip, newCount);
            if (error) { showToast(error); return; }
            countInput.value = newCount;
            state.count = newCount;
            applyDefaultLocksAndLimits(currentlySelectedCatClean, state.count);
            calculate();
        };

        countInput.onchange = () => {
            if (countInput.disabled) return;
            let newCount = parseInt(countInput.value) || 0;
            const catClean = currentlySelectedCatClean;
            const defs = categoryDefaults[catClean] || { min: 0, max: 99 };

            if (newCount < defs.min) newCount = defs.min;
            if (newCount > defs.max) newCount = defs.max;

            const error = checkFactionConstraints(slotIdx, state.cat, state.equip, newCount);
            if (error) {
                showToast(error);
                countInput.value = state.count;
                return;
            }

            countInput.value = newCount;
            state.count = newCount;
            applyDefaultLocksAndLimits(catClean, state.count);
            calculate();
        };

        // Initialize locks correctly on render
        if (currentlySelectedCatClean) applyDefaultLocksAndLimits(currentlySelectedCatClean, state.count);

        counterDiv.appendChild(btnMinus);
        counterDiv.appendChild(countInput);
        counterDiv.appendChild(btnPlus);

        const delBtn = document.createElement('button');
        delBtn.className = 'btn-delete';
        delBtn.innerHTML = '✕';
        if (isWarlordUnitInitial) {
            delBtn.style.visibility = 'hidden';
        } else {
            delBtn.onclick = () => {
                activeSlots = activeSlots.filter(s => s !== slotIdx);
                delete unitStates[slotIdx];
                renderUnits();
                calculate();
            };
        }

        inputsDiv.appendChild(unitSelect);
        inputsDiv.appendChild(equipSelect);
        inputsDiv.appendChild(estandarteLabel);
        card.appendChild(inputsDiv);
        card.appendChild(counterDiv);
        card.appendChild(delBtn);
        // Add before card content if possible, or wait till end because badge uses it
        unitsContainer.appendChild(card);

        if (state.cat) { populateEquip(state.cat, state.equip); updateDetails(); }
    });
}

// ── Calculate ────────────────────────────────────────────────────────────────

async function calculate() {
    const inputs = {};
    document.querySelectorAll('[data-cell]').forEach(el => {
        if (el.value !== '' && el.value !== null)
            inputs[el.dataset.cell] = el.type === 'number' ? parseInt(el.value) : el.value;
    });

    Object.keys(unitStates).forEach(idx => {
        inputs[`Estandarte${idx}`] = !!unitStates[idx].estandarte;
    });
    for (let i = 4; i <= 30; i++) {
        if (!inputs[`H${i}`]) inputs[`H${i}`] = 0;
    }

    try {
        const res = await fetch('/api/calculate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ faction: currentFaction, inputs })
        });
        const data = await res.json();
        if (data.results) {
            totalPointsEl.textContent = formatFraction(data.results['puntos totales']);
            sagaDiceEl.textContent = data.results['dados saga'];

            // Calculate Magic Pool
            let mages = 0;
            Object.values(unitStates).forEach(s => {
                if (s.cat) {
                    const catKey = s.cat + (s.equip === '_' || !s.equip ? '_' : s.equip);
                    const stats = (factionData.unit_stats || {})[catKey] || (factionData.unit_stats || {})[s.cat + '_'];
                    if (stats && stats.rules.includes('Magia')) mages++;
                }
            });
            const magicPool = Math.min(6, 1 + mages);
            magicPoolEl.textContent = magicPool;
        }
    } catch (err) {
        console.error('Calculation Failed:', err);
    }
}

// ── Export (Modal) ───────────────────────────────────────────────────────────

document.getElementById('export-button').onclick = () => {
    const modal = document.getElementById('export-modal');
    const exportList = document.getElementById('export-list');
    const exportFaction = document.getElementById('export-faction-name');
    const exportPoints = document.getElementById('export-total-points');
    const exportDice = document.getElementById('export-total-dice');

    const warbandLabel = currentWarband && currentWarband !== 'NA'
        ? ` — ${currentWarband.replace(/_/g, ' ')}` : '';
    exportFaction.textContent = `Banda: ${currentFaction}${warbandLabel}`;
    exportPoints.textContent = totalPointsEl.textContent;
    exportDice.textContent = sagaDiceEl.textContent;

    // Total Magic Pool
    const exportMagic = document.getElementById('export-total-magic')
        || document.createElement('p');
    if (!document.getElementById('export-total-magic')) {
        exportMagic.id = 'export-total-magic';
        document.querySelector('.export-total').appendChild(exportMagic);
    }
    exportMagic.innerHTML = `Reserva de Magia: <span>${magicPoolEl.textContent}</span>`;

    exportList.innerHTML = '';
    Object.keys(unitStates).forEach(slotIdx => {
        const state = unitStates[slotIdx];
        if (state.count > 0 && state.cat) {
            const catClean = state.cat.replace(/_/g, ' ');
            const eqClean = state.equip === '_' || !state.equip ? '' : state.equip.replace(/_/g, ' ');
            const isWarlordCat = (catClean === 'Señor' || catClean === 'Nigromante');
            const legName = isLegendary(catClean, eqClean);
            const isMerc = isMercenario(catClean);
            const displayCat = legName || catClean;
            const displayEq = eqClean || '-';

            const spellsList = (state.spells || []).filter(s => s).map(formatSpell).join(', ');
            const magicHtml = spellsList ? `<div class="export-spells">✨ ${spellsList}</div>` : '';

            let prefixStr = '';
            if (isWarlordCat) prefixStr += '👑 ';
            if (state.estandarte) prefixStr += '🚩 ';
            if (legName) prefixStr += '⭐ ';
            if (isMerc) prefixStr += '💎 ';

            const item = document.createElement('div');
            item.className = 'export-item';
            item.innerHTML = `
                <div>
                    <span class="qty">${state.count}x</span> 
                    ${prefixStr}${displayCat}
                </div>
                <div class="opt-line">${displayEq}</div>
                ${magicHtml}
            `;
            exportList.appendChild(item);
        }
    });

    modal.classList.add('active');
};

document.querySelector('.btn-close').onclick = () =>
    document.getElementById('export-modal').classList.remove('active');

// ── PDF Print (Separate Window) ──────────────────────────────────────────────

document.getElementById('btn-print').onclick = () => {
    const warbandLabel = currentWarband && currentWarband !== 'NA'
        ? ` — ${currentWarband.replace(/_/g, ' ')}` : '';
    const bandaTitle = `${currentFaction}${warbandLabel}`;
    const totalPoints = totalPointsEl.textContent;
    const totalDice = sagaDiceEl.textContent;

    let rows = '';
    Object.keys(unitStates).forEach(slotIdx => {
        const state = unitStates[slotIdx];
        if (!state.cat) return;

        const catClean = state.cat.replace(/_/g, ' ');
        const isWarlordCat = (catClean === 'Señor' || catClean === 'Nigromante');
        const eqClean = state.equip === '_' || !state.equip ? '' : state.equip.replace(/_/g, ' ');
        const legName = isLegendary(catClean, eqClean);
        const isMerc = isMercenario(catClean);
        const displayCat = legName || legendaryMap[catClean] || catClean;
        const displayEq = eqClean ? (legendaryMap[eqClean] || eqClean) : '-';

        let prefixStr = '';
        if (isWarlordCat) prefixStr += '👑 ';
        if (state.estandarte) prefixStr += '🚩 ';
        if (legName) prefixStr += '⭐ ';
        if (isMerc) prefixStr += '💎 ';

        let lookupKey = state.cat + (state.equip === '_' || !state.equip ? '_' : state.equip);
        let stats = (factionData.unit_stats || {})[lookupKey]
            || (factionData.unit_stats || {})[state.cat + '_'];

        const armor = stats ? formatFraction(stats.armor) : '-';
        let agg = stats ? formatFraction(stats.agg) : '-';
        if (state.estandarte && catClean === 'Señor') {
            agg = "5 (1)";
        }
        const rules = stats ? stats.rules : '-';

        const spells = (state.spells || []).filter(s => s).map(formatSpell);
        const spellsHtml = spells.length
            ? `<tr><td></td><td colspan="5" style="font-size:0.85rem;color:#6d28d9;font-style:italic;padding:0.1rem 0.5rem 0.5rem 0.5rem;border-top:none;">✨ Hechizos: ${spells.join(', ')}</td></tr>`
            : '';

        rows += `
            <tr>
                <td class="qty">${state.count}</td>
                <td>${prefixStr}${displayCat}</td>
                <td>${displayEq}</td>
                <td>${armor}</td>
                <td>${agg}</td>
                <td class="rules">${rules || '-'}</td>
            </tr>${spellsHtml}`;
    });

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>SAGA — ${bandaTitle}</title>
    <style> /* (omitted long string for space, but valid) */ </style>
</head>
<body>
    <h1>SAGA <span style="font-size:1rem;font-weight:400;color:#8b5cf6;">Edad de la Magia</span></h1>
    <p class="subtitle">${bandaTitle}</p>

    <table>
        <thead>
            <tr>
                <th style="width:5%">#</th>
                <th style="width:25%">Unidad</th>
                <th style="width:25%">Opciones</th>
                <th style="width:8%">Armadura</th>
                <th style="width:8%">Agresividad</th>
                <th>Reglas Especiales</th>
            </tr>
        </thead>
        <tbody>
            ${rows}
        </tbody>
    </table>

    <div class="totals" style="margin-top:2.5rem;padding-top:1.5rem;border-top:2px solid #8b5cf6;">
        <div class="total-block">
            <span class="label">Puntos Totales</span>
            <span class="value">${totalPoints}</span>
        </div>
        <div class="total-block">
            <span class="label">Dados SAGA</span>
            <span class="value">${totalDice}</span>
        </div>
        <div class="total-block">
            <span class="label">Reserva de Magia</span>
            <span class="value">${magicPoolEl.textContent}</span>
        </div>
    </div>
    <script>window.onload = () => window.print();<\/script>
</body>
</html>`;

    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

init();
