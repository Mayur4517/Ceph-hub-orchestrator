# Troubleshooting

## 🔴 Ceph Dashboard Login Issue 

### User Gets Disabled / Can't Login

**Quick Fix:**

1. **Change password from Ceph Dashboard UI:**
   - Login to Ceph Dashboard: `https://ceph-mgr-ip:8443`
   - Go to: **Cluster** → **Manager Modules** → **Dashboard**
   - Click **Users** → Find `admin` → **Edit**
   - Set new password → **Save**

2. **Update Ceph Hub credentials:**
   ```bash
   # Edit credentials file
   nano /root/.ceph-hub-credentials
   
   # Update with new password:
   cluster-name:admin:YourNewPassword
   
   # Restart backend
   sudo systemctl restart ceph-hub.service
   ```

3. **Verify cluster shows online in Ceph Hub UI**

---

## 🔧 Import Cluster Issues

### Cluster Shows Offline After Import

**Fix:**
```bash
# 1. Check credentials file
cat /root/.ceph-hub-credentials

# 2. Test authentication
curl -k -X POST "https://ceph-mgr-ip:8443/api/auth" \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "your-password"}'

# 3. Update if wrong
nano /root/.ceph-hub-credentials

# 4. Restart
sudo systemctl restart ceph-hub.service
```

---

## 📝 Cache Timer Issues

### Disable Cache Updates

If experiencing authentication issues:

```bash
# Stop cache timer
sudo systemctl stop ceph-hub-cache.timer
sudo systemctl disable ceph-hub-cache.timer

# Restart backend
sudo systemctl restart ceph-hub.service
```

---

## 🔍 Quick Diagnostics

```bash
# Check backend logs
tail -f /var/log/ceph-hub/backend.log

# Check cache logs
journalctl -u ceph-hub-cache -n 50

# Verify services running
systemctl status ceph-hub.service
systemctl status ceph-hub-cache.timer

# Test Ceph dashboard login
ssh root@ceph-mgr "cephadm shell -- ceph dashboard ac-user-show admin"
```

---

## 💡 Common Solutions

| Issue | Solution |
|-------|----------|
| Can't login to dashboard | Change password from UI |
| Cluster shows offline | Update credentials file |
| User gets disabled | Stop cache timer, change password |
| Backend errors | Check `/var/log/ceph-hub/backend.log` |
| Wrong cluster data | Restart: `systemctl restart ceph-hub.service` |

---

## 📞 Still Having Issues?

1. **Stop all services:**
   ```bash
   sudo systemctl stop ceph-hub-cache.timer
   sudo systemctl stop ceph-hub.service
   ```

2. **Change dashboard password from UI**

3. **Update credentials file with new password**

4. **Restart services:**
   ```bash
   sudo systemctl start ceph-hub.service
   ```
