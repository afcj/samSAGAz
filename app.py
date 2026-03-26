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

# Global variable to store current mapping
master_data = None

def load_excel_engine():
    global master_data
    master_data = {}
    
    common_path = os.path.join(basedir, 'data', 'common.json')
    if not os.path.exists(common_path):
        print("ERROR: data/common.json not found!")
        return
        
    with open(common_path, 'r', encoding='utf-8') as f:
        common = json.load(f)
        
    magic_schools = common.get("magic_schools", {})
    common_units = common.get("common_units", {})
    
    factions_dir = os.path.join(basedir, 'data', 'factions')
    if not os.path.exists(factions_dir):
        print("ERROR: data/factions directory not found!")
        return
        
    for filename in os.listdir(factions_dir):
        if filename.endswith('.json'):
            faction_name = filename[:-5]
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
                        
                master_data[faction_name] = faction_data
            except Exception as e:
                print(f"Error loading {filename}: {e}")
                
    print(f"Master Data loaded successfully: {len(master_data)} factions.")

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/api/factions')
def get_factions():
    return jsonify(list(master_data.keys()))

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

if __name__ == '__main__':
    load_excel_engine()
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)))
