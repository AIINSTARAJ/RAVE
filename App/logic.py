import requests
import json

url = "http://192.168.43.98:5005/data"

payload = {
    "id": "Ivy",
    "Temp": 28,
    "Humid": 65,
    "Proxy": 112
}

headers = {
    "Content-Type": "application/json"
}

try:
    response = requests.post(url, data= json.dumps(payload), headers=headers)
    print(f"Status Code: {response.status_code}")
    print(f"Response Text: {response.text}")
except Exception as e:
    print("Error:", e)
