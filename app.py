import os
import json
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

basedir = os.path.abspath(os.path.dirname(__file__))
static_dir = os.path.join(basedir, 'static')

app = Flask(__name__, static_folder=static_dir, static_url_path='/static')
CORS(app)

import logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# Mapping from filename to display name
FACTION_NAME_MAPPING = {
    'grandes_reinos': 'Grandes Reinos',
    'la_horda': 'La Horda',
    'legiones_no_muertas': 'Legiones No Muertas',
    'otros_mundos': 'Otros Mundos',
    'pueblos_subterraneos': 'Pueblos Subterráneos',
    'senores_de_la_naturaleza': 'Señores de la Naturaleza',
}

# Global variable to store current mapping
master_data = {}

def load_factions():
    global master_data
    master_data = {}
    
    logger.info(f"Starting load_factions()")
    logger.info(f"basedir = {basedir}")
    
    # Try multiple possible locations for data files
    possible_data_dirs = [
        os.path.join(basedir, 'data'),
        os.path.join(os.getcwd(), 'data'),
        './data',
        'data'
    ]
    
    data_dir = None
    for possible_dir in possible_data_dirs:
        logger.info(f"Checking data dir: {possible_dir}")
        if os.path.exists(possible_dir):
            data_dir = possible_dir
            logger.info(f"✓ Found data directory at: {data_dir}")
            break
    
    if not data_dir:
        logger.error("ERROR: Could not find data directory")
        return
    
    common_path = os.path.join(data_dir, 'common.json')
    logger.info(f"Looking for common.json at: {common_path}")
    if not os.path.exists(common_path):
        logger.error(f"ERROR: common.json not found at {common_path}")
        return
    
    logger.info(f"✓ Found common.json")
    with open(common_path, 'r', encoding='utf-8') as f:
        common = json.load(f)
        
    magic_schools = common.get("magic_schools", {})
    common_units = common.get("common_units", {})
    logger.info(f"Loaded {len(common_units)} common units")
    
    factions_dir = os.path.join(data_dir, 'factions')
    logger.info(f"Looking for factions directory at: {factions_dir}")
    if not os.path.exists(factions_dir):
        logger.error(f"ERROR: factions directory not found at {factions_dir}")
        return
    
    logger.info(f"✓ Found factions directory")
    faction_files = [f for f in os.listdir(factions_dir) if f.endswith('.json')]
    logger.info(f"Found {len(faction_files)} faction JSON files: {faction_files}")
        
    for filename in faction_files:
        faction_name = filename[:-5]  # Remove .json
        display_name = FACTION_NAME_MAPPING.get(faction_name, faction_name)
        filepath = os.path.join(factions_dir, filename)
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                faction_data = json.load(f)
                
            # Inject common_units
            if "unit_stats" not in faction_data:
                faction_data["unit_stats"] = {}
            for k, v in common_units.items():
                faction_data["unit_stats"][k] = v
                
            # Inject Sacerdote into rule trees
            if "rule_tree" not in faction_data:
                faction_data["rule_tree"] = {"NA": {}}
            for wb in faction_data["rule_tree"].values():
                wb["Sacerdote"] = ["Montura: Animal"]
                
            # Reconstruct explicit spells array from magic_schools definition
            if "magic_schools" in faction_data:
                spells = []
                for school in faction_data["magic_schools"]:
                    spells.extend(magic_schools.get(school, []))
                if spells:
                    faction_data["spells"] = spells
                    
            master_data[display_name] = faction_data
            logger.info(f"✓ Loaded faction: {display_name} (from {filename})")
        except Exception as e:
            logger.error(f"Error loading {filename}: {e}", exc_info=True)
                
    logger.info(f"Master Data loaded successfully: {len(master_data)} factions.")
    if master_data:
        logger.info(f"Factions available: {list(master_data.keys())}")

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/favicon.ico')
def favicon():
    """Serve a minimal favicon to avoid 404 errors"""
    # Smallest valid PNG: 1x1 transparent pixel
    favicon_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
    return favicon_data, 200, {'Content-Type': 'image/x-icon', 'Cache-Control': 'public, max-age=86400'}

@app.route('/api/factions')
def get_factions():
    if not master_data:
        logger.warning("WARNING: master_data is empty when /api/factions was called")
        return jsonify([])
    factions_list = list(master_data.keys())
    logger.debug(f"Returning {len(factions_list)} factions: {factions_list}")
    return jsonify(factions_list)

@app.route('/api/faction/<name>')
def get_faction_details(name):
    if name in master_data:
        return jsonify(master_data[name])
    return jsonify({"error": "Faction not found"}), 404

@app.route('/api/calculate', methods=['POST'])
def calculate():
    data = request.json
    faction_name = data.get('faction')
    user_inputs = data.get('inputs', {})
    
    if faction_name not in master_data:
        return jsonify({"error": "Invalid faction"}), 400
        
    faction = master_data[faction_name]
    stats = faction.get('unit_stats', {})
    
    total_points = 0.0
    total_dice = 0.0
    
    unit_results = {}
    
    for row_idx in range(1, 40):
        row = str(row_idx)
        count = float(user_inputs.get(f'H{row_idx}', 0))
        unit_type = user_inputs.get(f'D{row_idx}', "")
        equip_type = user_inputs.get(f'F{row_idx}', "_")
        has_estandarte = str(user_inputs.get(f'Estandarte{row_idx}', 'false')).lower() == 'true'
        
        if count and unit_type:
            # Construct key: UnitType + Equipment
            clean_equip = equip_type if equip_type and equip_type != "None" else "_"
            stat_key = f"{unit_type}{clean_equip}"
            
            # 1. Direct match (e.g., "Señor_")
            stat = stats.get(stat_key)
            
            # 2. Fallback to Category_ (e.g., "Monstruo_")
            if not stat and not unit_type.endswith("_"):
                 stat = stats.get(f"{unit_type}_")

            if stat:
                cost_per = float(stat.get('cost', 0))
                dice_per = float(stat.get('dice', 0))
                
                points = count * cost_per
                unit_dice = dice_per
                
                total_points += points
                total_dice += unit_dice
                
                agg_val = stat.get('agg', '-')
                if has_estandarte and unit_type.replace('_', ' ') == "Señor" and not equip_type.replace('_', ' ').startswith("Montura: Bestia"):
                    agg_val = "5 (1)"

                unit_results[row] = {
                    "armor": stat.get('armor', '-'),
                    "agg": agg_val,
                    "cost": round(points, 3),
                    "dice": round(unit_dice, 2),
                    "rules": stat.get('rules', '')
                }
            
    return jsonify({
        "results": {
            "puntos totales": float(round(total_points, 3)),
            "dados saga": int(round(total_dice)),
            "unit_results": unit_results
        }
    })

@app.route('/api/debug')
def debug():
    """Debug endpoint to check server state"""
    data_dir = None
    possible_data_dirs = [
        os.path.join(basedir, 'data'),
        os.path.join(os.getcwd(), 'data'),
        './data',
        'data'
    ]
    
    for possible_dir in possible_data_dirs:
        if os.path.exists(possible_dir):
            data_dir = possible_dir
            break
    
    return jsonify({
        "basedir": basedir,
        "cwd": os.getcwd(),
        "data_dir_found": data_dir,
        "master_data_keys": list(master_data.keys()) if master_data else [],
        "master_data_count": len(master_data) if master_data else 0,
        "faction_name_mapping": FACTION_NAME_MAPPING
    })

# Load factions on module import (needed for gunicorn)
load_factions()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)))
