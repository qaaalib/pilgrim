#!/usr/bin/env python3
"""
Backend API Testing for NEW MRZ and Batch Scanning Features
Tests the newly added MRZ parsing and batch scanning endpoints
"""

import requests
import json
import sys
from datetime import datetime

# Base URL from frontend/.env
BASE_URL = "https://hajj-tracker-3.preview.emergentagent.com/api"

# Test credentials
ADMIN_CREDS = {"email": "admin@pilgrim.com", "password": "admin123"}
SCANNER_CREDS = {"email": "scanner@pilgrim.com", "password": "scanner123"}

class NewFeaturesTestRunner:
    def __init__(self):
        self.admin_token = None
        self.scanner_token = None
        self.test_results = []
        self.pilgrim_id = None
        self.checkpoint_id = None
        self.group_id = None
        
    def log_test(self, test_name, success, details=""):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details
        })
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
    
    def authenticate(self):
        """Authenticate both admin and scanner users"""
        print("\n=== AUTHENTICATION ===")
        
        # Admin login
        try:
            response = requests.post(f"{BASE_URL}/auth/login", json=ADMIN_CREDS, timeout=10)
            if response.status_code == 200:
                self.admin_token = response.json()["access_token"]
                self.log_test("Admin Authentication", True, "Admin login successful")
            else:
                self.log_test("Admin Authentication", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Admin Authentication", False, f"Error: {str(e)}")
            return False
        
        # Scanner login
        try:
            response = requests.post(f"{BASE_URL}/auth/login", json=SCANNER_CREDS, timeout=10)
            if response.status_code == 200:
                self.scanner_token = response.json()["access_token"]
                self.log_test("Scanner Authentication", True, "Scanner login successful")
            else:
                self.log_test("Scanner Authentication", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Scanner Authentication", False, f"Error: {str(e)}")
            return False
        
        return True
    
    def get_test_data(self):
        """Get existing pilgrim, checkpoint, and group IDs for testing"""
        print("\n=== GETTING TEST DATA ===")
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Get a pilgrim ID
        try:
            response = requests.get(f"{BASE_URL}/pilgrims", headers=headers, timeout=10)
            if response.status_code == 200:
                pilgrims = response.json()
                if pilgrims:
                    self.pilgrim_id = pilgrims[0]["id"]
                    self.log_test("Get Pilgrim ID", True, f"Pilgrim ID: {self.pilgrim_id}")
                else:
                    self.log_test("Get Pilgrim ID", False, "No pilgrims found")
                    return False
            else:
                self.log_test("Get Pilgrim ID", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Get Pilgrim ID", False, f"Error: {str(e)}")
            return False
        
        # Get a checkpoint ID
        try:
            response = requests.get(f"{BASE_URL}/checkpoints", headers=headers, timeout=10)
            if response.status_code == 200:
                checkpoints = response.json()
                if checkpoints:
                    self.checkpoint_id = checkpoints[0]["id"]
                    self.log_test("Get Checkpoint ID", True, f"Checkpoint ID: {self.checkpoint_id}")
                else:
                    self.log_test("Get Checkpoint ID", False, "No checkpoints found")
                    return False
            else:
                self.log_test("Get Checkpoint ID", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Get Checkpoint ID", False, f"Error: {str(e)}")
            return False
        
        # Get a group ID
        try:
            response = requests.get(f"{BASE_URL}/groups", headers=headers, timeout=10)
            if response.status_code == 200:
                groups = response.json()
                if groups:
                    self.group_id = groups[0]["id"]
                    self.log_test("Get Group ID", True, f"Group ID: {self.group_id}")
                else:
                    self.log_test("Get Group ID", False, "No groups found")
                    return False
            else:
                self.log_test("Get Group ID", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Get Group ID", False, f"Error: {str(e)}")
            return False
        
        return True
    
    def test_mrz_parsing(self):
        """Test MRZ parsing endpoints"""
        print("\n=== MRZ PARSING TESTS ===")
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test 1: MRZ Text Parsing (Valid MRZ)
        mrz_data = {
            "mrz_text": "P<SAUALAHMED<<MOHAMMED<<<<<<<<<<<<<<<<<<<<<<\nA123456789SAU8506151M2501011<<<<<<<<<<<<<<06"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/mrz/parse", json=mrz_data, headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("success") and result.get("data"):
                    data = result["data"]
                    expected_fields = ["full_name", "passport_number", "nationality", "date_of_birth", "gender", "passport_expiry"]
                    missing_fields = [field for field in expected_fields if field not in data]
                    
                    if not missing_fields:
                        self.log_test("MRZ Parse Valid Text", True, f"Parsed: {data['full_name']}, {data['passport_number']}")
                    else:
                        self.log_test("MRZ Parse Valid Text", False, f"Missing fields: {missing_fields}")
                else:
                    self.log_test("MRZ Parse Valid Text", False, f"Response: {result}")
            else:
                self.log_test("MRZ Parse Valid Text", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("MRZ Parse Valid Text", False, f"Error: {str(e)}")
        
        # Test 2: MRZ OCR with invalid image (should return error)
        ocr_data = {"image_base64": "invalid"}
        
        try:
            response = requests.post(f"{BASE_URL}/mrz/ocr", json=ocr_data, headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if not result.get("success") and result.get("error"):
                    self.log_test("MRZ OCR Invalid Image", True, "Correctly returned error for invalid image")
                else:
                    self.log_test("MRZ OCR Invalid Image", False, f"Expected error but got: {result}")
            else:
                self.log_test("MRZ OCR Invalid Image", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("MRZ OCR Invalid Image", False, f"Error: {str(e)}")
        
        # Test 3: MRZ endpoints with scanner role (should fail - admin only)
        scanner_headers = {"Authorization": f"Bearer {self.scanner_token}"}
        
        try:
            response = requests.post(f"{BASE_URL}/mrz/parse", json=mrz_data, headers=scanner_headers, timeout=10)
            if response.status_code == 403:
                self.log_test("MRZ Admin-Only Access", True, "Scanner correctly denied access")
            else:
                self.log_test("MRZ Admin-Only Access", False, f"Scanner should be denied, got status: {response.status_code}")
        except Exception as e:
            self.log_test("MRZ Admin-Only Access", False, f"Error: {str(e)}")
    
    def test_batch_scanning(self):
        """Test batch scanning endpoints"""
        print("\n=== BATCH SCANNING TESTS ===")
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test 1: Batch Summary
        summary_data = {
            "checkpoint_id": self.checkpoint_id,
            "scanned_pilgrim_ids": []
        }
        
        try:
            response = requests.post(f"{BASE_URL}/batch/summary", json=summary_data, headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                expected_fields = ["total_expected", "total_scanned", "missing_count", "missing_pilgrims"]
                missing_fields = [field for field in expected_fields if field not in result]
                
                if not missing_fields:
                    self.log_test("Batch Summary", True, f"Expected: {result['total_expected']}, Missing: {result['missing_count']}")
                else:
                    self.log_test("Batch Summary", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Batch Summary", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Batch Summary", False, f"Error: {str(e)}")
        
        # Test 2: Mark Not Present
        mark_data = {
            "checkpoint_id": self.checkpoint_id,
            "pilgrim_ids": [self.pilgrim_id],
            "batch_label": "Test Batch"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/batch/mark-not-present", json=mark_data, headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if "marked" in result and "total" in result:
                    self.log_test("Batch Mark Not Present", True, f"Marked: {result['marked']}/{result['total']}")
                else:
                    self.log_test("Batch Mark Not Present", False, f"Unexpected response: {result}")
            else:
                self.log_test("Batch Mark Not Present", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Batch Mark Not Present", False, f"Error: {str(e)}")
        
        # Test 3: Get Group Pilgrims for Batch Scanning
        try:
            response = requests.get(f"{BASE_URL}/batch/group-pilgrims/{self.group_id}", headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if "pilgrims" in result and "total" in result:
                    pilgrims = result["pilgrims"]
                    if pilgrims and all("id" in p and "full_name" in p and "qr_code_value" in p for p in pilgrims):
                        self.log_test("Batch Group Pilgrims", True, f"Retrieved {result['total']} pilgrims for batch scanning")
                    else:
                        self.log_test("Batch Group Pilgrims", False, "Pilgrims missing required fields")
                else:
                    self.log_test("Batch Group Pilgrims", False, f"Missing fields in response: {result}")
            else:
                self.log_test("Batch Group Pilgrims", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Batch Group Pilgrims", False, f"Error: {str(e)}")
    
    def test_scan_with_batch_label(self):
        """Test scan creation with batch_label"""
        print("\n=== SCAN WITH BATCH LABEL TEST ===")
        
        headers = {"Authorization": f"Bearer {self.scanner_token}"}
        
        scan_data = {
            "pilgrim_id": self.pilgrim_id,
            "checkpoint_id": self.checkpoint_id,
            "batch_label": "Bus 1"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/scans", json=scan_data, headers=headers, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("batch_label") == "Bus 1":
                    self.log_test("Scan with Batch Label", True, f"Scan created with batch_label: {result['batch_label']}")
                else:
                    self.log_test("Scan with Batch Label", False, f"batch_label not saved correctly: {result.get('batch_label')}")
            else:
                self.log_test("Scan with Batch Label", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Scan with Batch Label", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting NEW API Endpoints Testing for MRZ and Batch Scanning")
        print(f"Base URL: {BASE_URL}")
        print("=" * 60)
        
        # Step 1: Authentication
        if not self.authenticate():
            print("❌ Authentication failed. Cannot proceed with tests.")
            return False
        
        # Step 2: Get test data
        if not self.get_test_data():
            print("❌ Failed to get test data. Cannot proceed with tests.")
            return False
        
        # Step 3: Run new feature tests
        self.test_mrz_parsing()
        self.test_batch_scanning()
        self.test_scan_with_batch_label()
        
        # Summary
        self.print_summary()
        return True
    
    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        print("\n📋 DETAILED RESULTS:")
        for result in self.test_results:
            status = "✅" if result["success"] else "❌"
            print(f"{status} {result['test']}")
            if result["details"]:
                print(f"   {result['details']}")
        
        if passed == total:
            print("\n🎉 ALL NEW API ENDPOINTS WORKING CORRECTLY!")
        else:
            print(f"\n⚠️  {total - passed} tests failed. Check the details above.")

if __name__ == "__main__":
    runner = NewFeaturesTestRunner()
    success = runner.run_all_tests()
    sys.exit(0 if success else 1)