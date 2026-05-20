import requests
import pandas as pd
import json
import sys

# Pastikan output terminal mendukung UTF-8 (untuk emoji/karakter khusus dari data API)
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# =====================================================================
# 1. PASTE KODE DARI CURLCONVERTER DI BAWAH INI
# (Timpa bagian cookies, headers, dan json_data ini dengan kodemu yang utuh)
# =====================================================================
import requests

cookies = {
    'csrftoken': '4WyypRV62zMCbhPCuCiFfQNEiHQUHeKo',
    'sessionid': 'ctvpp2cea4b4cqstm5gmsnq8xaqx17hb',
}

headers = {
    'accept': 'application/json',
    'accept-language': 'en-US,en;q=0.9,id;q=0.8',
    'content-type': 'application/json',
    'origin': 'https://neobdm.tech',
    'priority': 'u=1, i',
    'referer': 'https://neobdm.tech/market_summary/',
    'sec-ch-ua': '"Chromium";v="148", "Google Chrome";v="148", "Not/A)Brand";v="99"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
    'x-csrftoken': 'undefined',
    # 'cookie': 'csrftoken=4WyypRV62zMCbhPCuCiFfQNEiHQUHeKo; sessionid=ctvpp2cea4b4cqstm5gmsnq8xaqx17hb',
}

json_data = {
    'output': 'market-summary.children',
    'outputs': {
        'id': 'market-summary',
        'property': 'children',
    },
    'inputs': [
        {
            'id': 'method',
            'property': 'value',
            'value': 'm',
        },
        {
            'id': 'index',
            'property': 'value',
            'value': 'All',
        },
        {
            'id': 'summary-mode',
            'property': 'value',
            'value': 'd',
        },
        {
            'id': 'summary-options',
            'property': 'value',
            'value': [
                'normalize',
                'detail',
            ],
        },
        {
            'id': 'user_id',
            'property': 'value',
            'value': '96820',
        },
    ],
    'changedPropIds': [
        'user_id.value',
    ],
    'parsedChangedPropsIds': [
        'user_id.value',
    ],
}
# (Request pemanggil langsung di sini dikosongkan agar tidak bentrok)
# =====================================================================


# =====================================================================
# 2. LOGIKA PENARIKAN & SCREENING (Tidak perlu diubah)
# =====================================================================
def cari_data_saham(obj):
    """Fungsi rekursif untuk menggali ke dalam JSON Dash yang rumit mencari array tabel saham"""
    if isinstance(obj, list):
        if len(obj) > 0 and isinstance(obj[0], dict) and 'symbol' in obj[0]:
            return obj
        for item in obj:
            hasil = cari_data_saham(item)
            if hasil is not None:
                return hasil
    elif isinstance(obj, dict):
        if 'data' in obj and isinstance(obj['data'], list) and len(obj['data']) > 0 and isinstance(obj['data'][0], dict) and 'symbol' in obj['data'][0]:
            return obj['data']
        for key, value in obj.items():
            hasil = cari_data_saham(value)
            if hasil is not None:
                return hasil
    return None

def dapatkan_data_screening(mode_akumulasi='2day', hanya_likuid=True):
    url = 'https://neobdm.tech/django_plotly_dash/app/ms_app/_dash-update-component'
    try:
        response = requests.post(url, cookies=cookies, headers=headers, json=json_data)
        if response.status_code != 200:
            return {"success": False, "error": f"Failed with status code {response.status_code}"}
        
        data_json = response.json()
        raw_data = cari_data_saham(data_json)
        if not raw_data:
            return {"success": False, "error": "Gagal menemukan struktur data saham di dalam response API."}
            
        df = pd.DataFrame(raw_data)
        
        # Convert all numeric columns (dn, wn, price, %1d) to numeric and fill NaN with 0
        for col in df.columns:
            if col.startswith('dn-') or col.startswith('wn-') or col in ['price', '%1d']:
                df[col] = pd.to_numeric(df[col], errors='coerce').fillna(0)
                
        # Filter Likuiditas
        if hanya_likuid and 'likuid' in df.columns:
            df = df[df['likuid'].str.lower() == 'v']
            
        # Filter Akumulasi
        if mode_akumulasi == '4day':
            # Akumulasi Ideal 4 Hari (dn-0 s/d dn-3 semuanya > 0)
            kondisi_akumulasi = True
            for col in ['dn-0', 'dn-1', 'dn-2', 'dn-3']:
                if col in df.columns:
                    kondisi_akumulasi = kondisi_akumulasi & (df[col] > 0)
            df = df[kondisi_akumulasi]
        else:
            # Akumulasi Minimal 2 Hari (dn-0 dan dn-1 > 0)
            kondisi_akumulasi = True
            for col in ['dn-0', 'dn-1']:
                if col in df.columns:
                    kondisi_akumulasi = kondisi_akumulasi & (df[col] > 0)
            df = df[kondisi_akumulasi]
            
        # Urutkan berdasarkan dn-0 paling besar
        if 'dn-0' in df.columns:
            df = df.sort_values(by='dn-0', ascending=False)
            
        # Convert to list of dict for JSON output
        df = df.where(pd.notnull(df), None)
        result_data = df.to_dict(orient='records')
        return {
            "success": True,
            "total_scanned": len(raw_data),
            "data": result_data
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

def jalankan_screener():
    print("Menarik data dari NeoBDM...")
    hasil = dapatkan_data_screening(mode_akumulasi='2day', hanya_likuid=True)
    
    if hasil['success']:
        data = hasil['data']
        print(f"Berhasil menemukan data {hasil['total_scanned']} saham. Mulai screening...\n")
        print("-" * 50)
        print("DAFTAR SAHAM LOLOS SCREENING (SIAP CEK BROKER SUMMARY)")
        print("-" * 50)
        
        if data:
            for row in data:
                print(f"[+] {row['symbol']:<6} | Likuid: {row.get('likuid', '-')} | dn-1: {row.get('dn-1', 0):>5} | dn-0: {row.get('dn-0', 0):>5} | Harga: {row.get('price', '-')}")
        else:
            print("Tidak ada saham yang memenuhi kriteria screening hari ini.")
        print("-" * 50)
    else:
        print(f"Terjadi kesalahan: {hasil['error']}")

if __name__ == "__main__":
    jalankan_screener()
