#!/usr/bin/env python3
"""
Quick Backend API Test - Core Functionality Check
"""

import requests
import json

BASE_URL = "https://hajj-tracker-3.preview.emergentagent.com/api"
ADMIN_CREDS = {"email": "admin@pilgrim.com", "password": "admin123"}
SCANNER_CREDS = {"email": "scanner@pilgrim.com", "password": "scanner123"}

def test_core_functionality():
    print("🔍 Testing Core Backend Functionality")
    print(f"📍 Base URL: {BASE_URL}")
    print("=" * 50)
    
    # Test 1: Admin Login
    try:
        response = requests.post(f"{BASE_URL}/auth/login", json=ADMIN_CREDS, timeout=10)
        if response.status_code == 200:
            admin_token = response.json()["access_token"]
            print("✅ Admin login successful")
        else:
            print(f"❌ Admin login failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Admin login error: {e}")
        return False
    
    # Test 2: Scanner Login
    try:
        response = requests.post(f"{BASE_URL}/auth/login", json=SCANNER_CREDS, timeout=10)
        if response.status_code == 200:
            scanner_token = response.json()["access_token"]
            print("✅ Scanner login successful")
        else:
            print(f"❌ Scanner login failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Scanner login error: {e}")
        return False
    
    # Test 3: Get Dashboard (Admin)
    try:
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = requests.get(f"{BASE_URL}/dashboard", headers=headers, timeout=10)
        if response.status_code == 200:
            stats = response.json()
            print(f"✅ Dashboard: {stats['total_pilgrims']} pilgrims, {stats['total_checkpoints']} checkpoints")
        else:
            print(f"❌ Dashboard failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Dashboard error: {e}")
        return False
    
    # Test 4: List Pilgrims (Scanner can read)
    try:
        headers = {"Authorization": f"Bearer {scanner_token}"}
        response = requests.get(f"{BASE_URL}/pilgrims", headers=headers, timeout=10)
        if response.status_code == 200:
            pilgrims = response.json()
            print(f"✅ Scanner can read {len(pilgrims)} pilgrims")
        else:
            print(f"❌ Scanner read pilgrims failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Scanner read pilgrims error: {e}")
        return False
    
    # Test 5: QR Code Lookup (Critical for scanning)
    try:
        headers = {"Authorization": f"Bearer {scanner_token}"}
        response = requests.get(f"{BASE_URL}/pilgrims", headers=headers, timeout=10)
        if response.status_code == 200:
            pilgrims = response.json()
            if pilgrims:
                # Get first pilgrim's QR code
                first_pilgrim = pilgrims[0]
                qr_code = first_pilgrim.get("qr_code_value")
                
                # Test QR lookup
                response = requests.get(f"{BASE_URL}/pilgrims/qr/{qr_code}", headers=headers, timeout=10)
                if response.status_code == 200:
                    pilgrim = response.json()
                    print(f"✅ QR lookup successful: {pilgrim['full_name']}")
                else:
                    print(f"❌ QR lookup failed: {response.status_code}")
                    return False
            else:
                print("⚠️  No pilgrims found for QR test")
    except Exception as e:
        print(f"❌ QR lookup error: {e}")
        return False
    
    # Test 6: Role-based Access (Scanner cannot create pilgrim)
    try:
        headers = {"Authorization": f"Bearer {scanner_token}"}
        pilgrim_data = {
            "full_name": "Test Pilgrim",
            "passport_number": "TEST123",
            "nationality": "Test Country",
            "date_of_birth": "1990-01-01",
            "gender": "male"
        }
        response = requests.post(f"{BASE_URL}/pilgrims", headers=headers, json=pilgrim_data, timeout=10)
        if response.status_code == 403:
            print("✅ Role-based access working: Scanner forbidden from creating pilgrims")
        else:
            print(f"❌ Role-based access failed: Expected 403, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Role-based access test error: {e}")
        return False
    
    # Test 7: Create Scan Event (Core scanning functionality)
    try:
        headers = {"Authorization": f"Bearer {scanner_token}"}
        
        # Get a pilgrim and checkpoint for scanning
        pilgrims_response = requests.get(f"{BASE_URL}/pilgrims", headers=headers, timeout=10)
        checkpoints_response = requests.get(f"{BASE_URL}/checkpoints", headers=headers, timeout=10)
        
        if pilgrims_response.status_code == 200 and checkpoints_response.status_code == 200:
            pilgrims = pilgrims_response.json()
            checkpoints = checkpoints_response.json()
            
            if pilgrims and checkpoints:
                scan_data = {
                    "pilgrim_id": pilgrims[0]["id"],
                    "checkpoint_id": checkpoints[0]["id"],
                    "status": "scanned"
                }
                
                response = requests.post(f"{BASE_URL}/scans", headers=headers, json=scan_data, timeout=10)
                if response.status_code == 200:
                    print("✅ Scan event creation successful")
                else:
                    print(f"❌ Scan event creation failed: {response.status_code}")
                    return False
            else:
                print("⚠️  No pilgrims or checkpoints for scan test")
        else:
            print("❌ Could not get pilgrims/checkpoints for scan test")
            return False
    except Exception as e:
        print(f"❌ Scan event test error: {e}")
        return False
    
    print("\n🎉 All core functionality tests passed!")
    return True

if __name__ == "__main__":
    success = test_core_functionality()
    if not success:
        exit(1)