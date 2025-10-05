import os
import hashlib
import time

from flask import *
from werkzeug.utils import secure_filename
from datetime import datetime

from App.agent import *

app = Flask(__name__, static_folder='UI', template_folder='UI')


Base = os.path.abspath(os.path.dirname(__file__))
InputDir = os.path.join(Base, "Data", "Input")
OutputDir = os.path.join(Base, "Data", "Output")


@app.route('/', methods=['GET','POST'])
def index():
    return render_template('index.html')


@app.route('/favicon.ico', methods=['GET','POST'])
def favicon():
    return send_from_directory("UI", path="Img/Icon.jpg")

@app.route('/detect', methods=['POST'])
def detect():
    body = request.get_json(force=True, silent=True)
    text = body["text"]

    if not text:
        return jsonify({
            "language": "auto", 
            "confidence": 0.0
        }), 200
    
    try:
        lang, conf = detect_lang(text)

        return jsonify({
            "language": lang, 
            "confidence": conf
        }), 200

    except Exception as e:
        return jsonify({
            "language": "auto", 
            "confidence": 0.0, 
            "error": str(e)
        }), 200

@app.route('/translate', methods=['POST'])
def Translate():
    if 'file' not in request.files:
        return jsonify({
            "error":"!File Not Found"
        }), 400

    file = request.files['file']
    src = request.form['src']
    dst = request.form['dst']

    if not dst:
        return jsonify({
            "error":"No Destination Language Detected"
        }), 400

    safe_name = secure_filename(file.filename)

    uid = str(int(os.times()[4]*1000))

    data = str(int(time.time()))

    uid = hashlib.sha256(data.encode()).hexdigest()[:4]

    Input_name = f"{uid}_{safe_name}"
    In_path = os.path.join(InputDir, Input_name)

    file.save(In_path)

    try:
        Output_name = translate(In_path, src, dst, OutputDir)

        return jsonify({
            "status":"ok", 
            "output": Output_name
        }), 200
    
    except Exception as e:
        return jsonify({
            "status":"error", 
            "error": str(e)
        }), 500

@app.route('/download/<path:filename>', methods=['GET'])
def download(filename): 
    safe = os.path.basename(filename)
    path = os.path.join(OutputDir, safe)
    if not os.path.exists(path):
        return "Not found", 404
    return send_from_directory(OutputDir, safe, as_attachment=True)

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5125))
    app.run(debug=True, host='0.0.0.0', port=port)
