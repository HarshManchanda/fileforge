from flask import Flask, render_template, request, send_file, jsonify, flash
import pandas as pd
import json
import xml.etree.ElementTree as ET
from io import BytesIO, StringIO
import os
from werkzeug.utils import secure_filename

app = Flask(__name__)
app.secret_key = 'your-secret-key-change-this-in-production'

# Configuration
UPLOAD_FOLDER = 'temp_uploads'
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB limit for Phase 1
ALLOWED_EXTENSIONS = {'csv', 'json', 'xml', 'xlsx', 'xls'}

# Create upload folder if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def csv_to_json(file_stream):
    """Convert CSV to JSON"""
    try:
        df = pd.read_csv(file_stream)
        return df.to_json(orient='records', indent=2), None
    except Exception as e:
        return None, str(e)

def json_to_csv(file_stream):
    """Convert JSON to CSV"""
    try:
        json_data = json.load(file_stream)
        df = pd.DataFrame(json_data)
        return df.to_csv(index=False), None
    except Exception as e:
        return None, str(e)

def excel_to_json(file_stream):
    """Convert Excel to JSON"""
    try:
        df = pd.read_excel(file_stream)
        return df.to_json(orient='records', indent=2), None
    except Exception as e:
        return None, str(e)

def xml_to_json(file_stream):
    """Convert XML to JSON"""
    try:
        tree = ET.parse(file_stream)
        root = tree.getroot()
        
        def element_to_dict(element):
            result = {}
            if element.attrib:
                result['@attributes'] = element.attrib
            if element.text and element.text.strip():
                if len(element) == 0:
                    return element.text.strip()
                else:
                    result['#text'] = element.text.strip()
            children = {}
            for child in element:
                child_data = element_to_dict(child)
                if child.tag in children:
                    if not isinstance(children[child.tag], list):
                        children[child.tag] = [children[child.tag]]
                    children[child.tag].append(child_data)
                else:
                    children[child.tag] = child_data
            result.update(children)
            return result if result else None
        
        data = {root.tag: element_to_dict(root)}
        return json.dumps(data, indent=2), None
    except Exception as e:
        return None, str(e)

def csv_to_sql(file_stream, table_name="data_table"):
    """Convert CSV to SQL INSERT statements"""
    try:
        df = pd.read_csv(file_stream)
        
        # Generate CREATE TABLE
        columns = []
        for col, dtype in df.dtypes.items():
            if dtype == 'int64':
                col_type = 'INTEGER'
            elif dtype == 'float64':
                col_type = 'DECIMAL(10,2)'
            else:
                col_type = 'VARCHAR(255)'
            columns.append(f"    {col} {col_type}")
        
        create_table = f"CREATE TABLE {table_name} (\n" + ",\n".join(columns) + "\n);\n\n"
        
        # Generate INSERT statements
        inserts = []
        for _, row in df.iterrows():
            values = []
            for val in row:
                if pd.isna(val):
                    values.append('NULL')
                elif isinstance(val, str):
                    escaped_val = str(val).replace("'", "''")
                    values.append(f"'{escaped_val}'")
                else:
                    values.append(str(val))
            inserts.append(f"INSERT INTO {table_name} ({', '.join(df.columns)}) VALUES ({', '.join(values)});")
        
        return create_table + '\n'.join(inserts), None
    except Exception as e:
        return None, str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/convert', methods=['POST'])
def convert():
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400
    
    file = request.files['file']
    conversion_type = request.form.get('conversion_type')
    
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not allowed_file(file.filename):
        return jsonify({'error': 'Invalid file type'}), 400
    
    # Check file size
    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)
    
    if file_size > MAX_FILE_SIZE:
        return jsonify({'error': f'File too large. Maximum size is {MAX_FILE_SIZE // (1024*1024)}MB'}), 400
    
    # Perform conversion
    result = None
    error = None
    output_filename = file.filename.rsplit('.', 1)[0]
    
    if conversion_type == 'csv_to_json':
        result, error = csv_to_json(file)
        output_filename += '.json'
        mimetype = 'application/json'
    
    elif conversion_type == 'json_to_csv':
        result, error = json_to_csv(file)
        output_filename += '.csv'
        mimetype = 'text/csv'
    
    elif conversion_type == 'excel_to_json':
        result, error = excel_to_json(file)
        output_filename += '.json'
        mimetype = 'application/json'
    
    elif conversion_type == 'xml_to_json':
        result, error = xml_to_json(file)
        output_filename += '.json'
        mimetype = 'application/json'
    
    elif conversion_type == 'csv_to_sql':
        table_name = request.form.get('table_name', 'data_table')
        result, error = csv_to_sql(file, table_name)
        output_filename += '.sql'
        mimetype = 'text/plain'
    
    else:
        return jsonify({'error': 'Invalid conversion type'}), 400
    
    if error:
        return jsonify({'error': error}), 500
    
    # Return the file
    return send_file(
        BytesIO(result.encode('utf-8')),
        as_attachment=True,
        download_name=output_filename,
        mimetype=mimetype
    )

@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/privacy')
def privacy():
    return render_template('privacy.html')

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
