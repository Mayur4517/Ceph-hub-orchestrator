# User Registration & Login Guide

## 🔐 Creating Your Account

### Signup Process

1. **Access the Signup Page**
   - Navigate to: `http://your-server-ip:4000/signup`
   - Or click "Sign Up" link on the login page

2. **Fill in Your Details**
   - **Username**: Choose a unique username (min 3 characters)
   - **Full Name**: Enter your full name
   - **Email**: Provide a valid email address
   - **Role**: Select your account type:
     - **Normal User**: Access to assigned cluster only
     - **Super User (Admin)**: Full system access and management

3. **Create a Strong Password**
   - Minimum 8 characters required
   - Include uppercase and lowercase letters
   - Add numbers and special characters
   - Password strength indicator helps you create a secure password

4. **Submit**
   - Click "Create Account"
   - You'll be automatically logged in after successful registration

---

## 🎯 Account Types

Ceph Hub supports two types of user accounts:

### Normal User (Client)
- Access to single assigned cluster
- View cluster health and metrics
- Manage RBD images and pools
- Monitor performance
- Limited to assigned resources

### Super User (Admin)
- Full system access
- Manage all clusters
- Create and assign users
- Configure system settings
- Access all monitoring dashboards

> [!IMPORTANT]
> **Admin Account Limitation**: Only **one** administrator account with super user privileges is supported. The primary admin account (`admin`) is created during initial setup. Additional users should be registered as "Normal User" for client-level access.

---

## 🔑 Logging In

### Web Access

**URL**: `http://your-server-ip:4000`

**Default Credentials** (if created during setup):
```
Username: admin
Password: admin123
```

### Login Process

1. Visit `http://your-server-ip:4000`
2. Enter your username and password
3. Click "Sign In"
4. You'll be redirected based on your role:
   - **Admin** → `/admin` dashboard
   - **Client** → `/client` console

---

## 💻 Client Side Access

### For Normal Users

After logging in as a client, you have access to:

#### **Dashboard View**
- Cluster health status
- Capacity utilization
- Performance metrics (IOPS, throughput, latency)
- Real-time monitoring

#### **RBD Images**
- Create new RBD images
- List  existing images
- Configure image properties
- Map/unmap images
- Delete images

#### **Pools**
- View pool information
- Monitor pool usage
- Check pool performance

#### **OSD Management**
- View OSD status
- Monitor OSD health
- Check OSD performance

#### **Grafana Monitoring**
- Embedded Grafana panels
- Custom dashboards
- Historical data
- Performance graphs

### Accessing Client Portal

**Direct URL**: `http://your-server-ip:4000/client`

**Navigation**:
1. Log in with your client credentials
2. Auto-redirected to client console
3. Use sidebar to navigate between sections

---

## 🌐 Service Endpoints

| Service | URL | Purpose |
|---------|-----|---------|
| **Main App** | `http://localhost:4000` | Login page |
| **Signup** | `http://localhost:4000/signup` | User registration |
| **Admin Dashboard** | `http://localhost:4000/admin` | Admin interface |
| **Client Console** | `http://localhost:4000/client` | Client interface |
| **Grafana** | `http://localhost:3000` | Direct Grafana access |
| **Prometheus** | `http://localhost:9095` | Metrics endpoint |

---

## 🔧 Password Reset

If you forget your password:

1. Contact your system administrator
2. Admin can reset your password via database
3. Or use the change password feature after logging in

---

## 🚀 Quick Start for New Users

### For Administrators

1. **Access Setup**:
   ```bash
   http://your-server-ip:4000
   ```

2. **Login with default credentials**:
   - Username: `admin`
   - Password: `admin123`

3. **Change default password**:
   - Navigate to Settings
   - Update your password

4. **Create client users**:
   - Go to User Management
   - Click "Add User"
   - Assign clusters

### For Client Users

1. **Get your credentials**:
   - Receive from administrator
   - Or self-register at `/signup`

2. **First login**:
   ```bash
   http://your-server-ip:4000
   ```

3. **Explore your dashboard**:
   - View cluster health
   - Check available resources
   - Access monitoring tools

---

## 📱 Mobile Access

The Ceph Hub interface is responsive and works on mobile devices:

1. Open browser on your mobile device
2. Navigate to `http://your-server-ip:4000`
3. Login with your credentials
4. Full functionality available on mobile

---

## 🔒 Security Best Practices

1. **Change default credentials** immediately after first login
2. **Use strong passwords** (8+ characters, mixed case, numbers, symbols)
3. **Log out** when done using the system
4. **Don't share** your credentials
5. **Report** any suspicious activity to administrators

---

## ⚠️ Troubleshooting

### Can't Access Login Page
```bash
# Check if backend is running
systemctl status ceph-hub

# Check logs
tail -f /var/log/ceph-hub/backend.log
```

### Registration Failed
- Username may already exist
- Email may be already registered
- Password doesn't meet requirements
- Check backend logs for details

### Automatic Logout
- Token expired (8 hours validity)
- Browser cache cleared
- Simply login again

---

## 📞 Support

For additional help:
- Check documentation: `http://your-server-ip:8000`
- View logs: `/var/log/ceph-hub/backend.log`
- Contact system administrator
