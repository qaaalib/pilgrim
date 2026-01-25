#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Pilgrim Tracker System
Tests all endpoints with proper authentication and role-based access control
"""

import requests
import json
import sys
from datetime import datetime
import uuid

# Base URL from frontend environment
BASE_URL = "https://hajj-tracker-3.preview.emergentagent.com/api"

# Test credentials
ADMIN_CREDS = {"email": "admin@pilgrim.com", "password": "admin123"}
SCANNER_CREDS = {"email": "scanner@pilgrim.com", "password": "scanner123"}

class PilgrimTrackerTester:
    def __init__(self):
        self.admin_token = None
        self.scanner_token = None
        self.test_results = []
        self.created_resources = {
            'groups': [],
            'checkpoints': [],
            'pilgrims': [],
            'scans': []
        }
        
    def log_result(self, test_name, success, message="", details=None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        result = {
            'test': test_name,
            'status': status,
            'message': message,
            'details': details
        }
        self.test_results.append(result)
        print(f"{status}: {test_name}")
        if message:
            print(f"   {message}")
        if details and not success:
            print(f"   Details: {details}")
        print()

    def make_request(self, method, endpoint, token=None, data=None, params=None):
        """Make HTTP request with proper headers"""
        url = f"{BASE_URL}{endpoint}"
        headers = {"Content-Type": "application/json"}
        
        if token:
            headers["Authorization"] = f"Bearer {token}"
            
        try:
            if method == "GET":
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method == "POST":
                response = requests.post(url, headers=headers, json=data, timeout=30)
            elif method == "PUT":
                response = requests.put(url, headers=headers, json=data, timeout=30)
            elif method == "DELETE":
                response = requests.delete(url, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            return response
        except requests.exceptions.RequestException as e:
            return None

    def test_authentication(self):
        """Test authentication endpoints"""
        print("=== TESTING AUTHENTICATION ===")
        
        # Test admin login
        response = self.make_request("POST", "/auth/login", data=ADMIN_CREDS)
        if response and response.status_code == 200:
            data = response.json()
            self.admin_token = data.get("access_token")
            user = data.get("user", {})
            if user.get("role") == "admin":
                self.log_result("Admin Login", True, f"Logged in as {user.get('name')} ({user.get('email')})")
            else:
                self.log_result("Admin Login", False, f"Expected admin role, got {user.get('role')}")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Admin Login", False, f"Status: {response.status_code if response else 'No response'}", error_msg)
            
        # Test scanner login
        response = self.make_request("POST", "/auth/login", data=SCANNER_CREDS)
        if response and response.status_code == 200:
            data = response.json()
            self.scanner_token = data.get("access_token")
            user = data.get("user", {})
            if user.get("role") == "scanner":
                self.log_result("Scanner Login", True, f"Logged in as {user.get('name')} ({user.get('email')})")
            else:
                self.log_result("Scanner Login", False, f"Expected scanner role, got {user.get('role')}")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Scanner Login", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test /auth/me with admin token
        if self.admin_token:
            response = self.make_request("GET", "/auth/me", token=self.admin_token)
            if response and response.status_code == 200:
                user = response.json()
                self.log_result("Get Current User (Admin)", True, f"Retrieved user: {user.get('name')}")
            else:
                error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                self.log_result("Get Current User (Admin)", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test invalid login
        response = self.make_request("POST", "/auth/login", data={"email": "invalid@test.com", "password": "wrong"})
        if response and response.status_code == 401:
            self.log_result("Invalid Login Rejection", True, "Correctly rejected invalid credentials")
        else:
            self.log_result("Invalid Login Rejection", False, f"Expected 401, got {response.status_code if response else 'No response'}")

    def test_groups_crud(self):
        """Test Groups CRUD operations"""
        print("=== TESTING GROUPS CRUD ===")
        
        if not self.admin_token:
            self.log_result("Groups CRUD", False, "No admin token available")
            return

        # Test create group (admin only)
        group_data = {"name": "Test Group Alpha", "expected_count": 25}
        response = self.make_request("POST", "/groups", token=self.admin_token, data=group_data)
        if response and response.status_code == 200:
            group = response.json()
            group_id = group.get("id")
            self.created_resources['groups'].append(group_id)
            self.log_result("Create Group (Admin)", True, f"Created group: {group.get('name')} (ID: {group_id})")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Create Group (Admin)", False, f"Status: {response.status_code if response else 'No response'}", error_msg)
            return

        # Test scanner cannot create group
        if self.scanner_token:
            response = self.make_request("POST", "/groups", token=self.scanner_token, data=group_data)
            if response and response.status_code == 403:
                self.log_result("Create Group (Scanner Forbidden)", True, "Scanner correctly forbidden from creating groups")
            else:
                self.log_result("Create Group (Scanner Forbidden)", False, f"Expected 403, got {response.status_code if response else 'No response'}")

        # Test list groups
        response = self.make_request("GET", "/groups", token=self.admin_token)
        if response and response.status_code == 200:
            groups = response.json()
            self.log_result("List Groups", True, f"Retrieved {len(groups)} groups")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("List Groups", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test get specific group
        if self.created_resources['groups']:
            group_id = self.created_resources['groups'][0]
            response = self.make_request("GET", f"/groups/{group_id}", token=self.admin_token)
            if response and response.status_code == 200:
                group = response.json()
                self.log_result("Get Group by ID", True, f"Retrieved group: {group.get('name')}")
            else:
                error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                self.log_result("Get Group by ID", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test update group
        if self.created_resources['groups']:
            group_id = self.created_resources['groups'][0]
            update_data = {"name": "Updated Test Group Alpha", "expected_count": 30}
            response = self.make_request("PUT", f"/groups/{group_id}", token=self.admin_token, data=update_data)
            if response and response.status_code == 200:
                group = response.json()
                self.log_result("Update Group", True, f"Updated group: {group.get('name')}")
            else:
                error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                self.log_result("Update Group", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

    def test_checkpoints_crud(self):
        """Test Checkpoints CRUD operations"""
        print("=== TESTING CHECKPOINTS CRUD ===")
        
        if not self.admin_token:
            self.log_result("Checkpoints CRUD", False, "No admin token available")
            return

        # Test create checkpoint
        checkpoint_data = {"name": "Test Checkpoint Alpha", "type": "security"}
        response = self.make_request("POST", "/checkpoints", token=self.admin_token, data=checkpoint_data)
        if response and response.status_code == 200:
            checkpoint = response.json()
            checkpoint_id = checkpoint.get("id")
            self.created_resources['checkpoints'].append(checkpoint_id)
            self.log_result("Create Checkpoint", True, f"Created checkpoint: {checkpoint.get('name')} (ID: {checkpoint_id})")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Create Checkpoint", False, f"Status: {response.status_code if response else 'No response'}", error_msg)
            return

        # Test list checkpoints
        response = self.make_request("GET", "/checkpoints", token=self.admin_token)
        if response and response.status_code == 200:
            checkpoints = response.json()
            self.log_result("List Checkpoints", True, f"Retrieved {len(checkpoints)} checkpoints")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("List Checkpoints", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test scanner can read checkpoints
        if self.scanner_token:
            response = self.make_request("GET", "/checkpoints", token=self.scanner_token)
            if response and response.status_code == 200:
                checkpoints = response.json()
                self.log_result("List Checkpoints (Scanner)", True, f"Scanner can read {len(checkpoints)} checkpoints")
            else:
                error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                self.log_result("List Checkpoints (Scanner)", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

    def test_pilgrims_crud(self):
        """Test Pilgrims CRUD operations with QR generation"""
        print("=== TESTING PILGRIMS CRUD ===")
        
        if not self.admin_token:
            self.log_result("Pilgrims CRUD", False, "No admin token available")
            return

        # Get a group ID for assignment
        group_id = None
        if self.created_resources['groups']:
            group_id = self.created_resources['groups'][0]

        # Test create pilgrim
        pilgrim_data = {
            "full_name": "Ahmed Hassan Al-Rashid",
            "passport_number": "P1234567",
            "nationality": "Saudi Arabia",
            "date_of_birth": "1985-03-15",
            "gender": "male",
            "health_notes": "No medical conditions",
            "assistance_needed": False,
            "group_id": group_id
        }
        response = self.make_request("POST", "/pilgrims", token=self.admin_token, data=pilgrim_data)
        if response and response.status_code == 200:
            pilgrim = response.json()
            pilgrim_id = pilgrim.get("id")
            qr_code = pilgrim.get("qr_code_value")
            self.created_resources['pilgrims'].append(pilgrim_id)
            self.log_result("Create Pilgrim", True, f"Created pilgrim: {pilgrim.get('full_name')} with QR: {qr_code[:8]}...")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Create Pilgrim", False, f"Status: {response.status_code if response else 'No response'}", error_msg)
            return

        # Test scanner cannot create pilgrim
        if self.scanner_token:
            response = self.make_request("POST", "/pilgrims", token=self.scanner_token, data=pilgrim_data)
            if response and response.status_code == 403:
                self.log_result("Create Pilgrim (Scanner Forbidden)", True, "Scanner correctly forbidden from creating pilgrims")
            else:
                self.log_result("Create Pilgrim (Scanner Forbidden)", False, f"Expected 403, got {response.status_code if response else 'No response'}")

        # Test list pilgrims
        response = self.make_request("GET", "/pilgrims", token=self.admin_token)
        if response and response.status_code == 200:
            pilgrims = response.json()
            self.log_result("List Pilgrims", True, f"Retrieved {len(pilgrims)} pilgrims")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("List Pilgrims", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test get pilgrim by ID
        if self.created_resources['pilgrims']:
            pilgrim_id = self.created_resources['pilgrims'][0]
            response = self.make_request("GET", f"/pilgrims/{pilgrim_id}", token=self.admin_token)
            if response and response.status_code == 200:
                pilgrim = response.json()
                self.log_result("Get Pilgrim by ID", True, f"Retrieved pilgrim: {pilgrim.get('full_name')}")
            else:
                error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                self.log_result("Get Pilgrim by ID", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test get pilgrim by QR code (crucial for scanning)
        if self.created_resources['pilgrims']:
            # First get the QR code
            pilgrim_id = self.created_resources['pilgrims'][0]
            response = self.make_request("GET", f"/pilgrims/{pilgrim_id}", token=self.admin_token)
            if response and response.status_code == 200:
                pilgrim = response.json()
                qr_code = pilgrim.get("qr_code_value")
                
                # Now test QR lookup
                response = self.make_request("GET", f"/pilgrims/qr/{qr_code}", token=self.scanner_token)
                if response and response.status_code == 200:
                    pilgrim_by_qr = response.json()
                    self.log_result("Get Pilgrim by QR Code", True, f"QR lookup successful: {pilgrim_by_qr.get('full_name')}")
                else:
                    error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
                    self.log_result("Get Pilgrim by QR Code", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test search pilgrims
        response = self.make_request("GET", "/pilgrims", token=self.admin_token, params={"search": "Ahmed"})
        if response and response.status_code == 200:
            pilgrims = response.json()
            self.log_result("Search Pilgrims", True, f"Search returned {len(pilgrims)} results")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Search Pilgrims", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

    def test_scan_events(self):
        """Test Scan Events creation and bulk sync"""
        print("=== TESTING SCAN EVENTS ===")
        
        if not self.scanner_token or not self.created_resources['pilgrims'] or not self.created_resources['checkpoints']:
            self.log_result("Scan Events", False, "Missing required resources (scanner token, pilgrims, or checkpoints)")
            return

        pilgrim_id = self.created_resources['pilgrims'][0]
        checkpoint_id = self.created_resources['checkpoints'][0]

        # Test create scan event
        scan_data = {
            "pilgrim_id": pilgrim_id,
            "checkpoint_id": checkpoint_id,
            "status": "scanned",
            "exception_type": None,
            "offline_synced": False
        }
        response = self.make_request("POST", "/scans", token=self.scanner_token, data=scan_data)
        if response and response.status_code == 200:
            scan = response.json()
            scan_id = scan.get("id")
            self.created_resources['scans'].append(scan_id)
            self.log_result("Create Scan Event", True, f"Created scan event (ID: {scan_id})")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Create Scan Event", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test duplicate detection
        response = self.make_request("GET", "/scans/check-duplicate", token=self.scanner_token, 
                                   params={"pilgrim_id": pilgrim_id, "checkpoint_id": checkpoint_id})
        if response and response.status_code == 200:
            result = response.json()
            is_duplicate = result.get("is_duplicate", False)
            self.log_result("Duplicate Detection", True, f"Duplicate check returned: {is_duplicate}")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Duplicate Detection", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test bulk sync (offline scans)
        bulk_scans = {
            "scans": [
                {
                    "pilgrim_id": pilgrim_id,
                    "checkpoint_id": checkpoint_id,
                    "status": "exception",
                    "exception_type": "medical_assistance",
                    "offline_synced": True,
                    "offline_id": str(uuid.uuid4()),
                    "timestamp": datetime.utcnow().isoformat()
                }
            ]
        }
        response = self.make_request("POST", "/scans/bulk", token=self.scanner_token, data=bulk_scans)
        if response and response.status_code == 200:
            result = response.json()
            synced_count = result.get("synced", 0)
            self.log_result("Bulk Sync Scans", True, f"Synced {synced_count} offline scans")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Bulk Sync Scans", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test list scans
        response = self.make_request("GET", "/scans", token=self.admin_token, params={"limit": 10})
        if response and response.status_code == 200:
            scans = response.json()
            self.log_result("List Scans", True, f"Retrieved {len(scans)} scan events")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("List Scans", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

    def test_dashboard_and_search(self):
        """Test Dashboard stats and Search functionality"""
        print("=== TESTING DASHBOARD & SEARCH ===")
        
        if not self.admin_token:
            self.log_result("Dashboard & Search", False, "No admin token available")
            return

        # Test dashboard stats
        response = self.make_request("GET", "/dashboard", token=self.admin_token)
        if response and response.status_code == 200:
            stats = response.json()
            total_pilgrims = stats.get("total_pilgrims", 0)
            total_checkpoints = stats.get("total_checkpoints", 0)
            checkpoints_stats = stats.get("checkpoints_stats", [])
            self.log_result("Dashboard Stats", True, 
                          f"Stats: {total_pilgrims} pilgrims, {total_checkpoints} checkpoints, {len(checkpoints_stats)} checkpoint stats")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Dashboard Stats", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test search functionality
        response = self.make_request("GET", "/search", token=self.admin_token, params={"q": "Ahmed"})
        if response and response.status_code == 200:
            result = response.json()
            pilgrim = result.get("pilgrim", {})
            last_scan = result.get("last_scan")
            self.log_result("Search Pilgrim", True, 
                          f"Found: {pilgrim.get('full_name')}, Last scan: {last_scan is not None}")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Search Pilgrim", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test CSV export
        response = self.make_request("GET", "/scans/export", token=self.admin_token)
        if response and response.status_code == 200:
            content_type = response.headers.get("content-type", "")
            if "csv" in content_type.lower():
                self.log_result("CSV Export", True, "CSV export successful")
            else:
                self.log_result("CSV Export", False, f"Expected CSV, got content-type: {content_type}")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("CSV Export", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

    def test_role_based_access(self):
        """Test role-based access control"""
        print("=== TESTING ROLE-BASED ACCESS CONTROL ===")
        
        if not self.scanner_token:
            self.log_result("Role-Based Access", False, "No scanner token available")
            return

        # Test scanner can read but not create pilgrims (already tested above)
        response = self.make_request("GET", "/pilgrims", token=self.scanner_token)
        if response and response.status_code == 200:
            self.log_result("Scanner Read Pilgrims", True, "Scanner can read pilgrims")
        else:
            error_msg = response.json().get("detail", "Unknown error") if response else "Connection failed"
            self.log_result("Scanner Read Pilgrims", False, f"Status: {response.status_code if response else 'No response'}", error_msg)

        # Test scanner cannot delete groups
        if self.created_resources['groups']:
            group_id = self.created_resources['groups'][0]
            response = self.make_request("DELETE", f"/groups/{group_id}", token=self.scanner_token)
            if response and response.status_code == 403:
                self.log_result("Scanner Delete Group (Forbidden)", True, "Scanner correctly forbidden from deleting groups")
            else:
                self.log_result("Scanner Delete Group (Forbidden)", False, f"Expected 403, got {response.status_code if response else 'No response'}")

    def cleanup_test_data(self):
        """Clean up test data created during testing"""
        print("=== CLEANING UP TEST DATA ===")
        
        if not self.admin_token:
            return

        # Delete test pilgrims
        for pilgrim_id in self.created_resources['pilgrims']:
            response = self.make_request("DELETE", f"/pilgrims/{pilgrim_id}", token=self.admin_token)
            if response and response.status_code == 200:
                print(f"✅ Deleted test pilgrim: {pilgrim_id}")

        # Delete test checkpoints
        for checkpoint_id in self.created_resources['checkpoints']:
            response = self.make_request("DELETE", f"/checkpoints/{checkpoint_id}", token=self.admin_token)
            if response and response.status_code == 200:
                print(f"✅ Deleted test checkpoint: {checkpoint_id}")

        # Delete test groups
        for group_id in self.created_resources['groups']:
            response = self.make_request("DELETE", f"/groups/{group_id}", token=self.admin_token)
            if response and response.status_code == 200:
                print(f"✅ Deleted test group: {group_id}")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print(f"🚀 Starting Pilgrim Tracker API Tests")
        print(f"📍 Base URL: {BASE_URL}")
        print("=" * 60)
        
        try:
            self.test_authentication()
            self.test_groups_crud()
            self.test_checkpoints_crud()
            self.test_pilgrims_crud()
            self.test_scan_events()
            self.test_dashboard_and_search()
            self.test_role_based_access()
            
        finally:
            self.cleanup_test_data()
            
        # Print summary
        print("=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for r in self.test_results if "✅ PASS" in r['status'])
        failed = sum(1 for r in self.test_results if "❌ FAIL" in r['status'])
        
        print(f"Total Tests: {len(self.test_results)}")
        print(f"Passed: {passed}")
        print(f"Failed: {failed}")
        print(f"Success Rate: {(passed/len(self.test_results)*100):.1f}%" if self.test_results else "0%")
        
        if failed > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if "❌ FAIL" in result['status']:
                    print(f"  - {result['test']}: {result['message']}")
        
        return failed == 0

if __name__ == "__main__":
    tester = PilgrimTrackerTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)