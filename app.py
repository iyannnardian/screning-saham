import sys
import os
from flask import Flask, render_template, jsonify, request

# Menambahkan direktori aktif ke path sistem agar modul screener bisa di-import
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from screener import dapatkan_data_screening

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/screen', methods=['POST'])
def api_screen():
    req_data = request.get_json() or {}
    
    # Ambil filter dari request
    mode_akumulasi = req_data.get('mode_akumulasi', '2day')  # '2day' atau '4day'
    hanya_likuid = req_data.get('hanya_likuid', True)        # True atau False
    
    # Jalankan screening
    hasil = dapatkan_data_screening(mode_akumulasi=mode_akumulasi, hanya_likuid=hanya_likuid)
    
    return jsonify(hasil)

if __name__ == '__main__':
    print("Membuka server Flask Stock Screener...")
    print("Akses halaman web di: http://127.0.0.1:5000")
    app.run(debug=True, port=5000)
